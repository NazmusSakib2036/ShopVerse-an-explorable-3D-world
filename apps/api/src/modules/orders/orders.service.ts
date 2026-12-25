import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CheckoutInput, RefundRequestInput } from '@shopverse/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { CouponsService } from '../coupons/coupons.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { ShippingService } from '../shipping/shipping.service';

const RESERVATION_TTL_MS = 15 * 60 * 1000; // 15 minutes

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly coupons: CouponsService,
    private readonly shipping: ShippingService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
  ) {}

  private generateOrderNumber(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `SV-${date}-${suffix}`;
  }

  async checkout(userId: string, input: CheckoutInput) {
    // Idempotency check before touching inventory
    const existingPay = await this.prisma.payment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { order: { include: { items: true } } },
    });
    if (existingPay) {
      return {
        order: existingPay.order,
        payment: {
          paymentId: existingPay.id,
          provider: existingPay.provider,
          status: existingPay.status,
          redirectUrl: null,
        },
        idempotentReplay: true,
      };
    }

    const address = await this.prisma.address.findFirst({
      where: { id: input.addressId, userId },
    });
    if (!address) throw new NotFoundException('Shipping address not found');

    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        coupon: true,
        items: {
          include: {
            product: { include: { seller: true } },
            variant: { include: { inventory: true } },
          },
        },
      },
    });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }

    // Server-side subtotal & weight calculation
    let subtotal = 0;
    let totalWeightGrams = 0;
    for (const item of cart.items) {
      subtotal += Number(item.variant.price) * item.quantity;
      totalWeightGrams += (item.variant.weightGrams ?? 400) * item.quantity;
    }
    subtotal = Math.round(subtotal * 100) / 100;

    // Coupon evaluation (explicit input or attached cart coupon)
    const couponCode = input.couponCode?.trim() || cart.coupon?.code;
    const evaluatedCoupon = couponCode ? await this.coupons.evaluate(couponCode, subtotal, userId) : null;
    const discountTotal = evaluatedCoupon?.discountAmount ?? 0;

    // Shipping quote
    const shippingQuote = await this.shipping.quote(address.division, subtotal, totalWeightGrams);
    const shippingTotal = evaluatedCoupon?.freeShipping ? 0 : shippingQuote.fee;
    const grandTotal = Math.round(Math.max(0, subtotal - discountTotal + shippingTotal) * 100) / 100;

    const isCod = input.paymentProvider === 'COD';
    const orderNumber = this.generateOrderNumber();
    const expiresAt = new Date(Date.now() + RESERVATION_TTL_MS);

    const created = await this.prisma.$transaction(async (tx) => {
      // Atomic stock availability check + reservation per variant
      for (const item of cart.items) {
        const inv = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
        const available = (inv?.quantityOnHand ?? 0) - (inv?.quantityReserved ?? 0);
        if (!inv || available < item.quantity) {
          throw new ConflictException(`Insufficient stock for ${item.product.nameEn} (${item.variant.title})`);
        }
        await tx.inventory.update({
          where: { variantId: item.variantId },
          data: {
            quantityOnHand: isCod ? { decrement: item.quantity } : undefined,
            quantityReserved: isCod ? undefined : { increment: item.quantity },
          },
        });
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          addressId: address.id,
          shippingZoneId: shippingQuote.zoneId,
          couponId: evaluatedCoupon?.couponId ?? null,
          shippingSnap: {
            label: address.label,
            recipientName: address.recipientName,
            phone: address.phone,
            division: address.division,
            district: address.district,
            area: address.area,
            streetAddress: address.streetAddress,
            postalCode: address.postalCode,
          },
          subtotal,
          discountTotal,
          shippingTotal,
          taxTotal: 0,
          grandTotal,
          status: isCod ? 'CONFIRMED' : 'PENDING_PAYMENT',
          paymentStatus: isCod ? 'PENDING' : 'INITIATED',
          notes: input.notes ?? null,
          items: {
            create: cart.items.map((item) => ({
              sellerId: item.product.sellerId,
              productId: item.productId,
              variantId: item.variantId,
              productName: item.product.nameEn,
              variantTitle: item.variant.title,
              sku: item.variant.sku,
              unitPrice: item.variant.price,
              quantity: item.quantity,
              lineTotal: Number(item.variant.price) * item.quantity,
            })),
          },
          statusHistory: {
            create: {
              status: isCod ? 'CONFIRMED' : 'PENDING_PAYMENT',
              note: isCod ? 'Order confirmed with Cash on Delivery' : `Awaiting ${input.paymentProvider} payment`,
              changedBy: userId,
            },
          },
        },
        include: { items: true },
      });

      // Record reservations for online payments (15-min TTL)
      if (!isCod) {
        await tx.stockReservation.createMany({
          data: cart.items.map((item) => ({
            variantId: item.variantId,
            userId,
            orderId: order.id,
            quantity: item.quantity,
            status: 'ACTIVE',
            expiresAt,
          })),
        });
      }

      // Accrue seller commissions per seller
      const sellerTotals = new Map<string, { gross: number; rate: number }>();
      for (const item of cart.items) {
        const cur = sellerTotals.get(item.product.sellerId) ?? {
          gross: 0,
          rate: Number(item.product.seller.commissionRatePct),
        };
        cur.gross += Number(item.variant.price) * item.quantity;
        sellerTotals.set(item.product.sellerId, cur);
      }
      for (const [sellerId, t] of sellerTotals.entries()) {
        const feeAmt = Math.round(((t.gross * t.rate) / 100) * 100) / 100;
        await tx.commission.create({
          data: {
            orderId: order.id,
            sellerId,
            grossAmt: t.gross,
            ratePct: t.rate,
            feeAmt,
            netAmt: Math.round((t.gross - feeAmt) * 100) / 100,
          },
        });
      }

      // Record coupon usage
      if (evaluatedCoupon) {
        await tx.couponUsage.create({
          data: {
            couponId: evaluatedCoupon.couponId,
            userId,
            orderId: order.id,
            discount: discountTotal,
          },
        });
        await tx.coupon.update({
          where: { id: evaluatedCoupon.couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          provider: input.paymentProvider,
          idempotencyKey: input.idempotencyKey,
          amount: grandTotal,
          status: isCod ? 'PENDING' : 'INITIATED',
        },
      });

      // Clear cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { couponId: null } });

      return { order, payment };
    });

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const paymentInit = await this.payments.initiateForPayment(input.paymentProvider, {
      paymentId: created.payment.id,
      orderNumber: created.order.orderNumber,
      amount: grandTotal,
      currency: 'BDT',
      customerName: user.name,
      customerPhone: user.phone,
      customerEmail: user.email,
    });

    await this.notifications.send({
      userId,
      type: 'ORDER_CREATED',
      title: `Order ${created.order.orderNumber} placed`,
      body: isCod
        ? `Confirmed with Cash on Delivery. Total: ৳${grandTotal.toLocaleString()}.`
        : `Complete payment via ${input.paymentProvider}. Total: ৳${grandTotal.toLocaleString()}.`,
      data: { orderNumber: created.order.orderNumber },
    });

    return { order: created.order, payment: paymentInit };
  }

  listMine(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { items: true, payments: true },
    });
  }

  async getByOrderNumber(userId: string, orderNumber: string, role: string) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        payments: true,
        refunds: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order || (order.userId !== userId && role !== 'ADMIN')) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async cancel(userId: string, orderNumber: string) {
    const order = await this.prisma.order.findFirst({
      where: { orderNumber, userId },
      include: { reservations: true, items: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'PENDING_PAYMENT' && order.status !== 'CONFIRMED') {
      throw new BadRequestException('Order can no longer be cancelled');
    }

    return this.prisma.$transaction(async (tx) => {
      for (const r of order.reservations) {
        if (r.status === 'ACTIVE') {
          await tx.inventory.update({
            where: { variantId: r.variantId },
            data: { quantityReserved: { decrement: r.quantity } },
          });
          await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'RELEASED' } });
        }
      }
      if (order.status === 'CONFIRMED' && order.paymentStatus === 'PENDING') {
        for (const item of order.items) {
          await tx.inventory.update({
            where: { variantId: item.variantId },
            data: { quantityOnHand: { increment: item.quantity } },
          });
        }
      }
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status: 'CANCELLED', note: 'Cancelled by customer', changedBy: userId },
      });
      return tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', paymentStatus: 'CANCELLED' },
      });
    });
  }

  async requestRefund(userId: string, orderNumber: string, input: RefundRequestInput) {
    const order = await this.prisma.order.findFirst({
      where: { orderNumber, userId },
      include: { payments: { where: { status: 'SUCCEEDED' }, orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!order) throw new NotFoundException('Order not found');
    const paidPayment = order.payments[0];
    if (!paidPayment) {
      throw new BadRequestException('Only paid orders are eligible for refunds');
    }
    const maxAmt = Number(paidPayment.amount);
    const amount = input.amount ? Math.min(input.amount, maxAmt) : maxAmt;

    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.refund.create({
        data: { orderId: order.id, paymentId: paidPayment.id, amount, reason: input.reason, status: 'REQUESTED' },
      });
      await tx.order.update({ where: { id: order.id }, data: { status: 'RETURN_REQUESTED' } });
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status: 'RETURN_REQUESTED', note: input.reason, changedBy: userId },
      });
      return refund;
    });
  }

  async getInvoiceHtml(userId: string, orderNumber: string, role: string): Promise<string> {
    const order = await this.getByOrderNumber(userId, orderNumber, role);
    const snap = order.shippingSnap as Record<string, string>;
    const rows = order.items
      .map(
        (i) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0">${i.productName} (${i.variantTitle})</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center">${i.quantity}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right">৳${Number(i.lineTotal).toFixed(2)}</td></tr>`,
      )
      .join('');

    return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${order.orderNumber}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;color:#0f172a">
<h1>ShopVerse Invoice</h1>
<p><strong>Order:</strong> ${order.orderNumber} &nbsp;|&nbsp; <strong>Status:</strong> ${order.status} &nbsp;|&nbsp; <strong>Payment:</strong> ${order.paymentStatus}</p>
<p><strong>Ship to:</strong> ${snap.recipientName ?? ''}, ${snap.streetAddress ?? ''}, ${snap.district ?? ''}, ${snap.division ?? ''} (${snap.phone ?? ''})</p>
<table style="width:100%;border-collapse:collapse;margin-top:20px"><thead><tr><th style="text-align:left;padding:8px;border-bottom:2px solid #0f172a">Item</th><th style="padding:8px;border-bottom:2px solid #0f172a">Qty</th><th style="text-align:right;padding:8px;border-bottom:2px solid #0f172a">Total</th></tr></thead><tbody>${rows}</tbody></table>
<div style="margin-top:20px;text-align:right">
<p>Subtotal: ৳${Number(order.subtotal).toFixed(2)}</p>
<p>Discount: -৳${Number(order.discountTotal).toFixed(2)}</p>
<p>Shipping: ৳${Number(order.shippingTotal).toFixed(2)}</p>
<h2>Grand Total: ৳${Number(order.grandTotal).toFixed(2)}</h2>
</div></body></html>`;
  }

  async releaseExpiredReservations(): Promise<number> {
    const expired = await this.prisma.stockReservation.findMany({
      where: { status: 'ACTIVE', expiresAt: { lt: new Date() } },
    });
    for (const r of expired) {
      await this.prisma.$transaction(async (tx) => {
        await tx.inventory.update({
          where: { variantId: r.variantId },
          data: { quantityReserved: { decrement: r.quantity } },
        });
        await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'EXPIRED' } });
      });
    }
    return expired.length;
  }
}
