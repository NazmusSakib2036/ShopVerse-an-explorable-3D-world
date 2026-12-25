import { HmacPaymentGateway } from '../src/modules/payments/hmac-payment-gateway';

describe('HmacPaymentGateway', () => {
  const gw = new HmacPaymentGateway('BKASH', 'super-secret-key', 'http://localhost:3000/en/orders', false);

  it('accepts valid HMAC-SHA256 webhook signature', () => {
    const sig = gw.signPayload({
      eventId: 'evt_1',
      paymentId: 'pay_1',
      outcome: 'SUCCEEDED',
      amount: 3450,
    });
    const res = gw.verifyWebhook(
      { eventId: 'evt_1', paymentId: 'pay_1', outcome: 'SUCCEEDED', amount: 3450 },
      sig,
    );
    expect(res.validSignature).toBe(true);
    expect(res.outcome).toBe('SUCCEEDED');
  });

  it('rejects tampered webhook amount or signature', () => {
    const sig = gw.signPayload({
      eventId: 'evt_1',
      paymentId: 'pay_1',
      outcome: 'SUCCEEDED',
      amount: 3450,
    });
    const res = gw.verifyWebhook(
      { eventId: 'evt_1', paymentId: 'pay_1', outcome: 'SUCCEEDED', amount: 1.0 },
      sig,
    );
    expect(res.validSignature).toBe(false);
  });

  it('returns direct COD instructions with null redirect URL', async () => {
    const cod = new HmacPaymentGateway('COD', 'secret', 'http://localhost:3000/en/orders', false);
    const init = await cod.initiate({
      paymentId: 'pay_cod',
      orderNumber: 'SV-1',
      amount: 500,
      currency: 'BDT',
      customerName: 'Nadia',
    });
    expect(init.provider).toBe('COD');
    expect(init.redirectUrl).toBeNull();
    expect(init.status).toBe('PENDING');
  });
});
