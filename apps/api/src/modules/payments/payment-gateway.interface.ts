import type { PaymentInitResult, PaymentProvider } from '@shopverse/shared-types';

export interface InitiatePaymentContext {
  paymentId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
}

export interface VerifiedWebhookResult {
  validSignature: boolean;
  externalEventId: string;
  paymentId: string;
  providerTxnId: string;
  outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  amount?: number;
}

export interface PaymentGateway {
  readonly provider: PaymentProvider;
  initiate(ctx: InitiatePaymentContext): Promise<PaymentInitResult>;
  verifyWebhook(
    payload: Record<string, unknown>,
    signatureHeader?: string,
  ): VerifiedWebhookResult;
  signPayload(payload: { eventId: string; paymentId: string; outcome: string; amount: number }): string;
}
