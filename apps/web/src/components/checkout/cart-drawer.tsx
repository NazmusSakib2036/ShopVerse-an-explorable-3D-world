'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import type { CartDto } from '@shopverse/shared-types';
import { ApiError, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useCartUiStore } from '@/stores/cart-ui.store';

export function CartDrawer() {
  const locale = useLocale();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { drawerOpen, setDrawerOpen } = useCartUiStore();
  const [couponInput, setCouponInput] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const cartQuery = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiFetch<CartDto>('/cart'),
    enabled: !!user && drawerOpen,
  });

  const updateQty = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) =>
      apiFetch<CartDto>(`/cart/items/${id}`, { method: 'PATCH', body: JSON.stringify({ quantity }) }),
    onSuccess: (data) => qc.setQueryData(['cart'], data),
    onError: (err) => setMsg(err instanceof ApiError ? err.message : 'Update failed'),
  });

  const removeItem = useMutation({
    mutationFn: (id: string) => apiFetch<CartDto>(`/cart/items/${id}`, { method: 'DELETE' }),
    onSuccess: (data) => qc.setQueryData(['cart'], data),
  });

  const applyCoupon = useMutation({
    mutationFn: () =>
      apiFetch<CartDto>('/cart/coupon', { method: 'POST', body: JSON.stringify({ code: couponInput }) }),
    onSuccess: (data) => {
      qc.setQueryData(['cart'], data);
      setCouponInput('');
      setMsg('Coupon applied!');
    },
    onError: (err) => setMsg(err instanceof ApiError ? err.message : 'Invalid coupon'),
  });

  const removeCoupon = useMutation({
    mutationFn: () => apiFetch<CartDto>('/cart/coupon', { method: 'DELETE' }),
    onSuccess: (data) => qc.setQueryData(['cart'], data),
  });

  if (!drawerOpen) return null;

  const cart = cartQuery.data;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col bg-white/95 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ShoppingBag className="h-5 w-5 text-indigo-600" />
            <span>Your Cart ({cart?.itemCount ?? 0})</span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {!user ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
              <p className="text-sm text-slate-600">Sign in to save your cart and check out.</p>
              <Link
                href={`/${locale}/login`}
                onClick={() => setDrawerOpen(false)}
                className="inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
              >
                Sign In
              </Link>
            </div>
          ) : cart && cart.items.length > 0 ? (
            cart.items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200/80 bg-white p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/${locale}/product/${item.productSlug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {locale === 'bn' ? item.productNameBn : item.productNameEn}
                    </Link>
                    <p className="text-xs text-slate-500">{item.variantTitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem.mutate(item.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-2 py-1 text-xs font-bold">
                    <button
                      type="button"
                      disabled={item.quantity <= 1}
                      onClick={() => updateQty.mutate({ id: item.id, quantity: item.quantity - 1 })}
                      className="disabled:opacity-30"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[1.25rem] text-center">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.stockAvailable}
                      onClick={() => updateQty.mutate({ id: item.id, quantity: item.quantity + 1 })}
                      className="disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-sm font-extrabold text-slate-900">
                    ৳{item.lineTotal.toLocaleString()}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">Your cart is currently empty.</p>
          )}

          {msg && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{msg}</p>
          )}
        </div>

        {user && cart && cart.items.length > 0 && (
          <div className="border-t border-slate-200 px-6 py-4 space-y-3 bg-slate-50/70">
            {cart.appliedCouponCode ? (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" /> {cart.appliedCouponCode} applied
                </span>
                <button type="button" onClick={() => removeCoupon.mutate()} className="underline">
                  Remove
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setMsg(null);
                  applyCoupon.mutate();
                }}
                className="flex gap-2"
              >
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (e.g. WELCOME10)"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Apply
                </button>
              </form>
            )}

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>৳{cart.subtotal.toLocaleString()}</span>
              </div>
              {cart.discountTotal > 0 && (
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Discount</span>
                  <span>-৳{cart.discountTotal.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-extrabold text-slate-900">
                <span>Estimated Total</span>
                <span>৳{(cart.subtotal - cart.discountTotal).toLocaleString()}</span>
              </div>
            </div>

            <Link
              href={`/${locale}/checkout`}
              onClick={() => setDrawerOpen(false)}
              className="block w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-3 text-center text-sm font-bold text-white shadow-md hover:opacity-95"
            >
              Proceed to Checkout
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
