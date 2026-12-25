'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import type { CartDto, PaymentInitResult, PaymentProvider } from '@shopverse/shared-types';
import { ApiError, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface AddressRow {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  streetAddress: string;
  isDefault: boolean;
}

interface CheckoutResult {
  order: { orderNumber: string; grandTotal: string | number; status: string; paymentStatus: string };
  payment: PaymentInitResult;
}

const PROVIDERS: { id: PaymentProvider; label: string; desc: string }[] = [
  { id: 'SSLCOMMERZ', label: 'SSLCommerz', desc: 'Cards, MFS & Net Banking' },
  { id: 'BKASH', label: 'bKash', desc: 'Instant mobile wallet' },
  { id: 'NAGAD', label: 'Nagad', desc: 'Fast local wallet' },
  { id: 'CARD', label: 'Visa / Mastercard', desc: 'Debit or credit card' },
  { id: 'COD', label: 'Cash on Delivery', desc: 'Pay when delivered' },
];

export default function CheckoutPage() {
  const locale = useLocale();
  const qc = useQueryClient();
  const { user, hydrated } = useAuthStore();

  const [addressId, setAddressId] = useState('');
  const [provider, setProvider] = useState<PaymentProvider>('COD');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<CheckoutResult | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);

  const cartQuery = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiFetch<CartDto>('/cart'),
    enabled: !!user,
  });

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: () => apiFetch<AddressRow[]>('/users/me/addresses'),
    enabled: !!user,
  });

  const addresses = addressesQuery.data ?? [];
  const selectedAddress = addresses.find((a) => a.id === addressId) ?? addresses[0];
  const cart = cartQuery.data;

  const shippingQuoteQuery = useQuery({
    queryKey: ['shipping-quote', selectedAddress?.division, cart?.subtotal],
    queryFn: () =>
      apiFetch<{ fee: number; zoneName: string; estimatedDays: string }>('/shipping/quote', {
        method: 'POST',
        body: JSON.stringify({
          division: selectedAddress!.division,
          subtotal: cart?.subtotal ?? 0,
        }),
      }),
    enabled: !!selectedAddress && !!cart && cart.subtotal > 0,
  });

  const placeOrder = useMutation({
    mutationFn: () =>
      apiFetch<CheckoutResult>('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          addressId: selectedAddress!.id,
          paymentProvider: provider,
          notes: notes.trim() || undefined,
          idempotencyKey: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        }),
      }),
    onSuccess: (res) => {
      setCompleted(res);
      setError(null);
      qc.invalidateQueries({ queryKey: ['cart'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Checkout failed'),
  });

  const confirmSandboxPayment = useMutation({
    mutationFn: async () => {
      if (!completed?.payment.sandboxSignature) return;
      const amount = Number(completed.order.grandTotal);
      return apiFetch<{ ok: boolean; outcome: string }>(`/webhooks/payments/${completed.payment.provider.toLowerCase()}`, {
        method: 'POST',
        headers: { 'X-Webhook-Signature': completed.payment.sandboxSignature },
        body: JSON.stringify({
          eventId: `evt_${completed.payment.paymentId}`,
          paymentId: completed.payment.paymentId,
          outcome: 'SUCCEEDED',
          amount,
        }),
      });
    },
    onSuccess: () => {
      setWebhookStatus('Payment verified via HMAC-signed webhook! Order confirmed.');
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  if (!hydrated) return <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">Loading...</div>;

  if (!user) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-4">
        <p className="text-sm font-medium text-slate-700">Please sign in to complete checkout.</p>
        <Link href={`/${locale}/login`} className="inline-block rounded-2xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="glass-panel mx-auto max-w-xl rounded-3xl p-8 space-y-5 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
        <h1 className="text-2xl font-extrabold text-slate-900">Order Placed!</h1>
        <p className="text-sm text-slate-600">
          Order <strong className="font-mono text-slate-900">{completed.order.orderNumber}</strong> · Total{' '}
          <strong>৳{Number(completed.order.grandTotal).toLocaleString()}</strong>
        </p>

        {completed.payment.provider !== 'COD' && completed.payment.sandboxSignature && !webhookStatus && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-3">
            <p>
              <strong>Sandbox Gateway Ready ({completed.payment.provider}):</strong> Stock is atomically reserved for 15 minutes. Complete the signed webhook callback below to confirm payment.
            </p>
            <button
              type="button"
              disabled={confirmSandboxPayment.isPending}
              onClick={() => confirmSandboxPayment.mutate()}
              className="rounded-xl bg-emerald-600 px-5 py-2 font-bold text-white hover:bg-emerald-500"
            >
              Simulate Verified {completed.payment.provider} Payment
            </button>
          </div>
        )}

        {webhookStatus && (
          <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">
            {webhookStatus}
          </p>
        )}

        <div className="flex justify-center gap-3 pt-2">
          <Link href={`/${locale}/orders`} className="rounded-2xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white">
            View Orders & Invoice
          </Link>
          <Link href={`/${locale}/district/fashion`} className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800">
            Back to 3D World
          </Link>
        </div>
      </div>
    );
  }

  const shippingFee = shippingQuoteQuery.data?.fee ?? 0;
  const subtotal = cart?.subtotal ?? 0;
  const discount = cart?.discountTotal ?? 0;
  const grandTotal = Math.max(0, subtotal - discount + shippingFee);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">Secure Checkout</h1>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <Lock className="h-3.5 w-3.5" /> Server-verified pricing & stock
        </span>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {!cart || cart.items.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-600">Your cart is empty.</p>
          <Link href={`/${locale}/district/fashion`} className="inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white">
            Explore Fashion District
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.9fr]">
          <div className="space-y-5">
            {/* Shipping Address */}
            <section className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Truck className="h-4 w-4 text-indigo-600" /> Delivery Address
              </h2>
              {addresses.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No saved address yet.{' '}
                  <Link href={`/${locale}/account`} className="font-bold text-indigo-600 underline">
                    Add one in your account
                  </Link>
                  .
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {addresses.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAddressId(a.id)}
                      className={`rounded-2xl border p-3.5 text-left text-xs transition ${
                        selectedAddress?.id === a.id
                          ? 'border-indigo-600 bg-indigo-50/70'
                          : 'border-slate-200 bg-white/80'
                      }`}
                    >
                      <p className="font-bold text-slate-900">{a.label} · {a.recipientName}</p>
                      <p className="mt-0.5 text-slate-600">{a.streetAddress}, {a.district}, {a.division}</p>
                      <p className="text-slate-500">{a.phone}</p>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Payment Method */}
            <section className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CreditCard className="h-4 w-4 text-pink-500" /> Payment Method
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProvider(p.id)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      provider === p.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white/80 text-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold">{p.label}</p>
                    <p className={`text-[11px] ${provider === p.id ? 'text-slate-300' : 'text-slate-500'}`}>
                      {p.desc}
                    </p>
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                placeholder="Delivery notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs outline-none"
              />
            </section>
          </div>

          {/* Summary */}
          <aside className="glass-panel h-fit rounded-3xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Order Summary</h2>
            <div className="space-y-2 text-xs">
              {cart.items.map((i) => (
                <div key={i.id} className="flex justify-between gap-2">
                  <span className="text-slate-700">{i.productNameEn} ({i.variantTitle}) × {i.quantity}</span>
                  <span className="font-semibold text-slate-900">৳{i.lineTotal.toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200/80 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>৳{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon ({cart.appliedCouponCode})</span>
                  <span>-৳{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Shipping ({shippingQuoteQuery.data?.zoneName || 'Calculating...'})</span>
                <span>{shippingFee === 0 ? 'FREE' : `৳${shippingFee.toLocaleString()}`}</span>
              </div>
              <div className="flex justify-between pt-2 text-base font-extrabold text-slate-900">
                <span>Grand Total</span>
                <span>৳{grandTotal.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedAddress || placeOrder.isPending}
              onClick={() => placeOrder.mutate()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-3.5 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {placeOrder.isPending ? 'Reserving stock...' : `Place Order (৳${grandTotal.toLocaleString()})`}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
