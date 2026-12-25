'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Package, RotateCcw, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import { API_URL, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  grandTotal: string | number;
  createdAt: string;
  items: { id: string; productName: string; variantTitle: string; quantity: number; lineTotal: string | number }[];
}

export default function OrdersPage() {
  const locale = useLocale();
  const qc = useQueryClient();
  const { user, accessToken, hydrated } = useAuthStore();
  const [msg, setMsg] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiFetch<OrderSummary[]>('/orders'),
    enabled: !!user,
  });

  const cancelOrder = useMutation({
    mutationFn: (orderNumber: string) => apiFetch(`/orders/${orderNumber}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      setMsg('Order cancelled and reserved stock released.');
    },
  });

  const requestRefund = useMutation({
    mutationFn: (orderNumber: string) =>
      apiFetch(`/orders/${orderNumber}/refunds`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Customer requested return/refund from orders page' }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      setMsg('Return/refund request submitted.');
    },
  });

  async function openInvoice(orderNumber: string) {
    const res = await fetch(`${API_URL}/orders/${orderNumber}/invoice`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    const html = await res.text();
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
    }
  }

  if (!hydrated) return <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-3">
        <p className="text-sm text-slate-600">Sign in to track your orders and invoices.</p>
        <Link href={`/${locale}/login`} className="inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
        <Package className="h-6 w-6 text-indigo-600" /> My Orders
      </h1>

      {msg && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {msg}
        </p>
      )}

      <div className="space-y-4">
        {(ordersQuery.data ?? []).map((o) => (
          <div key={o.id} className="glass-panel rounded-3xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-sm font-extrabold text-slate-900">{o.orderNumber}</p>
                <p className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleString()}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700">{o.status}</span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">Pay: {o.paymentStatus}</span>
              </div>
            </div>

            <div className="space-y-1 text-xs text-slate-700 border-t border-slate-200/70 pt-3">
              {o.items.map((i) => (
                <div key={i.id} className="flex justify-between">
                  <span>{i.productName} ({i.variantTitle}) × {i.quantity}</span>
                  <span className="font-semibold">৳{Number(i.lineTotal).toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
              <span className="text-base font-extrabold text-slate-900">
                Total: ৳{Number(o.grandTotal).toLocaleString()}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openInvoice(o.orderNumber)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5" /> Invoice
                </button>
                {(o.status === 'PENDING_PAYMENT' || o.status === 'CONFIRMED') && (
                  <button
                    type="button"
                    onClick={() => cancelOrder.mutate(o.orderNumber)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
                {o.paymentStatus === 'SUCCEEDED' && o.status !== 'RETURN_REQUESTED' && (
                  <button
                    type="button"
                    onClick={() => requestRefund.mutate(o.orderNumber)}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Request Refund
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {(ordersQuery.data ?? []).length === 0 && (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">
            No orders yet. Visit a shop in the 3D world to place your first order!
          </div>
        )}
      </div>
    </div>
  );
}
