import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaymentProvider } from '@shopverse/shared-types';
import type { AppEnv } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { HmacPaymentGateway } from './hmac-payment-gateway';
import type { InitiatePaymentContext, PaymentGateway } from './payment-gateway.interface';

@Injectable()
export class PaymentsService {
  private readonly gateways: Record<PaymentProvider, PaymentGateway>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppEnv, true>,
    private readonly notifications: NotificationsService,
  ) {
    const isProd = this.config.get('NODE_ENV', { infer: true }) === 'production';
    const baseSecret = this.config.get('JWT_ACCESS_SECRET', { infer: true });
    const webOrigin = this.config.get('WEB_ORIGIN', { infer: true });
    const redirectBase = `${webOrigin}/en/orders`;

    this.gateways = {
      SSLCOMMERZ: new HmacPaymentGateway('SSLCOMMERZ', process.env.SSLCOMMERZ_WEBHOOK_SECRET || `${baseSecret}:ssl`, redirectBase, isProd),
      BKASH: new HmacPaymentGateway('BKASH', process.env.BKASH_WEBHOOK_SECRET || `${baseSecret}:bkash`, redirectBase, isProd),
      NAGAD: new HmacPaymentGateway('NAGAD', process.env.NAGAD_WEBHOOK_SECRET || `${baseSecret}:nagad`, redirectBase, isProd),
      CARD: new HmacPaymentGateway('CARD', process.env.CARD_WEBHOOK_SECRET || `${baseSecret}:card`, redirectBase, isProd),
      COD: new HmacPaymentGateway('COD', `${baseSecret}:cod`, redirectBase, isProd),
    };
  }

  getGateway(provider: PaymentProvider): PaymentGateway {
    const gw = this.gateways[provider];
    if (!gw) throw new BadRequestException(`Unsupported payment provider: ${provider}`);
    return gw;
  }

  async initiateForPayment(provider: PaymentProvider, ctx: InitiatePaymentContext) {
    const gw = this.getGateway(provider);
    const result = await gw.initiate(ctx);
    await this.prisma.payment.update({
      where: { id: ctx.paymentId },
      data: {
        providerTxnId: result.externalTxnId,
        rawResponse: result as never,
      },
    });
    return result;
  }

  async processWebhook(
    provider: PaymentProvider,
    payload: Record<string, unknown>,
    signatureHeader?: string,
  ) {
    const gw = this.getGateway(provider);
    const verified = gw.verifyWebhook(payload, signatureHeader);

    if (!verified.validSignature) {
      // Never occupy the real externalEventId on an unauthenticated request (prevents webhook DoS)
      await this.prisma.auditLog.create({
        data: {
          action: 'PAYMENT_WEBHOOK_INVALID_SIGNATURE',
          entityType: 'payment_webhook',
          entityId: verified.paymentId || null,
          afterJson: { provider, externalEventId: verified.externalEventId } as never,
        },
      }).catch(() => undefined);
      throw new UnauthorizedException('Invalid webhook signature');
    }

    // Idempotency guard: check if this exact provider event was already processed
    const duplicate = await this.prisma.paymentWebhookEvent.findUnique({
      where: {
        provider_externalEventId: {
          provider,
          externalEventId: verified.externalEventId,
        },
      },
    });
    if (duplicate) {
      return { ok: true, idempotentDuplicate: true };
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: verified.paymentId },
        include: { order: { include: { reservations: true } } },
      });
      if (!payment || payment.provider !== provider) {
        throw new BadRequestException('Payment not found for provider');
      }

      if (verified.amount && Math.abs(verified.amount - Number(payment.amount)) > 0.01) {
        throw new BadRequestException('Webhook amount mismatch');
      }

      await tx.paymentWebhookEvent.create({
        data: {
          paymentId: payment.id,
          provider,
          externalEventId: verified.externalEventId,
          signatureValid: true,
          payload: payload as never,
        },
      });

      if (verified.outcome === 'SUCCEEDED' && payment.status !== 'SUCCEEDED') {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'SUCCEEDED', providerTxnId: verified.providerTxnId, paidAt: new Date() },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: 'CONFIRMED', paymentStatus: 'SUCCEEDED' },
        });
        await tx.orderStatusHistory.create({
          data: { orderId: payment.orderId, status: 'CONFIRMED', note: `Paid via ${provider}` },
        });

        // Consume active reservations (decrement both onHand & reserved atomically)
        for (const r of payment.order.reservations) {
          if (r.status === 'ACTIVE') {
            await tx.inventory.update({
              where: { variantId: r.variantId },
              data: {
                quantityOnHand: { decrement: r.quantity },
                quantityReserved: { decrement: r.quantity },
              },
            });
            await tx.stockReservation.update({
              where: { id: r.id },
              data: { status: 'CONSUMED' },
            });
          }
        }
      } else if (verified.outcome !== 'SUCCEEDED' && payment.status !== 'SUCCEEDED') {
        const nextPayStatus = verified.outcome === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: nextPayStatus },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: 'CANCELLED', paymentStatus: nextPayStatus },
        });
        await tx.orderStatusHistory.create({
          data: { orderId: payment.orderId, status: 'CANCELLED', note: `Payment ${nextPayStatus.toLowerCase()}` },
        });

        for (const r of payment.order.reservations) {
          if (r.status === 'ACTIVE') {
            await tx.inventory.update({
              where: { variantId: r.variantId },
              data: { quantityReserved: { decrement: r.quantity } },
            });
            await tx.stockReservation.update({
              where: { id: r.id },
              data: { status: 'RELEASED' },
            });
          }
        }
      }

      return { userId: payment.order.userId, orderNumber: payment.order.orderNumber, outcome: verified.outcome };
    });

    await this.notifications.send({
      userId: result.userId,
      type: result.outcome === 'SUCCEEDED' ? 'ORDER_PAID' : 'PAYMENT_FAILED',
      title: result.outcome === 'SUCCEEDED' ? `Payment confirmed (${result.orderNumber})` : `Payment not completed (${result.orderNumber})`,
      body:
        result.outcome === 'SUCCEEDED'
          ? `Your order ${result.orderNumber} was confirmed via ${provider}.`
          : `Payment via ${provider} was ${result.outcome.toLowerCase()}. Your reserved stock has been released.`,
      data: { orderNumber: result.orderNumber },
    });

    return { ok: true, outcome: result.outcome, orderNumber: result.orderNumber };
  }
}
