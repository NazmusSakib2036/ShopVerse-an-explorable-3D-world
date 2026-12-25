import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentInitResult, PaymentProvider } from '@shopverse/shared-types';
import type {
  InitiatePaymentContext,
  PaymentGateway,
  VerifiedWebhookResult,
} from './payment-gateway.interface';

export class HmacPaymentGateway implements PaymentGateway {
  constructor(
    public readonly provider: PaymentProvider,
    private readonly secret: string,
    private readonly redirectBaseUrl: string,
    private readonly isProd: boolean,
  ) {}

  signPayload(payload: { eventId: string; paymentId: string; outcome: string; amount: number }): string {
    const body = `${this.provider}:${payload.eventId}:${payload.paymentId}:${payload.outcome}:${payload.amount.toFixed(2)}`;
    return createHmac('sha256', this.secret).update(body).digest('hex');
  }

  async initiate(ctx: InitiatePaymentContext): Promise<PaymentInitResult> {
    const externalTxnId = `${this.provider}-${ctx.orderNumber}-${Date.now()}`;
    if (this.provider === 'COD') {
      return {
        paymentId: ctx.paymentId,
        provider: 'COD',
        status: 'PENDING',
        redirectUrl: null,
        externalTxnId,
        instructions: 'Pay in cash when your order arrives.',
      };
    }

    const previewEventId = `evt_${ctx.paymentId}`;
    const sandboxSignature = this.signPayload({
      eventId: previewEventId,
      paymentId: ctx.paymentId,
      outcome: 'SUCCEEDED',
      amount: ctx.amount,
    });

    return {
      paymentId: ctx.paymentId,
      provider: this.provider,
      status: 'INITIATED',
      redirectUrl: `${this.redirectBaseUrl}?provider=${this.provider}&paymentId=${ctx.paymentId}&order=${ctx.orderNumber}`,
      externalTxnId,
      ...(this.isProd ? {} : { sandboxSignature }),
      instructions: `Complete ${this.provider} payment authorization.`,
    };
  }

  verifyWebhook(
    payload: Record<string, unknown>,
    signatureHeader?: string,
  ): VerifiedWebhookResult {
    const eventId = String(payload.eventId ?? '');
    const paymentId = String(payload.paymentId ?? '');
    const providerTxnId = String(payload.providerTxnId ?? `${this.provider}-${paymentId}`);
    const rawOutcome = String(payload.outcome ?? 'FAILED').toUpperCase();
    const outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED' =
      rawOutcome === 'SUCCEEDED' || rawOutcome === 'CANCELLED' ? rawOutcome : 'FAILED';
    const amount = Number(payload.amount ?? 0);

    if (!eventId || !paymentId || !signatureHeader) {
      return { validSignature: false, externalEventId: eventId, paymentId, providerTxnId, outcome, amount };
    }

    const expected = this.signPayload({ eventId, paymentId, outcome, amount });
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signatureHeader.replace(/^sha256=/, ''), 'hex');
    const validSignature = a.length === b.length && timingSafeEqual(a, b);

    return { validSignature, externalEventId: eventId, paymentId, providerTxnId, outcome, amount };
  }
}
