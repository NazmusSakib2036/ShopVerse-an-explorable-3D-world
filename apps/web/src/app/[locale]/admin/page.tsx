'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Box, ShieldCheck, Sparkles, Tag, Users } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface AnalyticsData {
  kpis: { totalRevenue: number; totalOrders: number; paidOrders: number; totalUsers: number; totalSellers: number; totalProducts: number };
  conversionFunnel: { stage: string; count: number }[];
  topAreas: { districtId: string; nameEn: string; accentColor: string; visits: number }[];
  recentOrders: { id: string; orderNumber: string; customerName: string; status: string; paymentStatus: string; grandTotal: number }[];
}

export default function AdminDashboardPage() {
  const locale = useLocale();
  const qc = useQueryClient();
  const { user, hydrated } = useAuthStore();
  const [tab, setTab] = useState<'analytics' | 'sellers' | 'orders' | 'coupons' | 'world' | 'audit'>('analytics');
  const [toast, setToast] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponVal, setCouponVal] = useState(15);

  const isAdmin = user?.role === 'ADMIN';

  const analyticsQuery = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => apiFetch<AnalyticsData>('/admin/analytics/overview'),
    enabled: isAdmin && tab === 'analytics',
  });

  const sellersQuery = useQuery({
    queryKey: ['admin-sellers'],
    queryFn: () => apiFetch<{ id: string; businessName: string; status: string; commissionRatePct: string | number; user: { email: string } }[]>('/admin/sellers'),
    enabled: isAdmin && tab === 'sellers',
  });

  const ordersQuery = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => apiFetch<{ id: string; orderNumber: string; status: string; paymentStatus: string; grandTotal: string | number; user: { name: string } }[]>('/admin/orders'),
    enabled: isAdmin && tab === 'orders',
  });

  const couponsQuery = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => apiFetch<{ id: string; code: string; type: string; value: string | number; usedCount: number }[]>('/admin/coupons'),
    enabled: isAdmin && tab === 'coupons',
  });

  const worldSettingsQuery = useQuery({
    queryKey: ['admin-world-settings'],
    queryFn: () => apiFetch<{ seasonalTheme: string; weatherMode: string; autoDayNight: boolean }>('/admin/world/settings'),
    enabled: isAdmin && tab === 'world',
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => apiFetch<{ id: string; action: string; entityType: string; createdAt: string; actor: { name: string } | null }[]>('/admin/audit-logs'),
    enabled: isAdmin && tab === 'audit',
  });

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2500);
  };

  const updateSeller = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/admin/sellers/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-sellers'] });
      notify('Seller updated');
    },
  });

  const updateOrder = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      notify('Order status updated & customer notified');
    },
  });

  const createCoupon = useMutation({
    mutationFn: () =>
      apiFetch('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode,
          type: 'PERCENTAGE',
          value: Number(couponVal),
          minOrderAmount: 500,
          perUserLimit: 1,
          startsAt: new Date().toISOString(),
          endsAt: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
        }),
      }),
    onSuccess: () => {
      setCouponCode('');
      qc.invalidateQueries({ queryKey: ['admin-coupons'] });
      notify('Coupon created');
    },
  });

  const updateSettings = useMutation({
    mutationFn: (patch: { seasonalTheme?: string; weatherMode?: string; autoDayNight?: boolean }) =>
      apiFetch('/admin/world/settings', { method: 'PATCH', body: JSON.stringify(patch) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-world-settings'] });
      notify('Global world settings saved!');
    },
  });

  if (!hydrated) return <div className="glass-panel rounded-3xl p-8 text-center text-sm">Loading...</div>;
  if (!isAdmin) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-700">Admin access required.</p>
        <Link href={`/${locale}/login`} className="inline-block rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: 'analytics', label: 'Analytics' },
    { id: 'sellers', label: 'Sellers' },
    { id: 'orders', label: 'Orders' },
    { id: 'coupons', label: 'Coupons' },
    { id: 'world', label: 'Themes & Weather' },
    { id: 'audit', label: 'Audit Logs' },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Admin Command Center</p>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <ShieldCheck className="h-6 w-6 text-indigo-600" /> ShopVerse Admin
          </h1>
        </div>
        <Link
          href={`/${locale}/admin/world-editor`}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95"
        >
          <Box className="h-4 w-4" /> Open Visual 3D World Editor
        </Link>
      </div>

      {toast && <div className="rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">{toast}</div>}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === t.id ? 'bg-slate-900 text-white' : 'bg-white/75 text-slate-600 hover:bg-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && analyticsQuery.data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Revenue', val: `৳${analyticsQuery.data.kpis.totalRevenue.toLocaleString()}`, icon: <BarChart3 className="h-4 w-4 text-emerald-600" /> },
              { label: 'Orders (Paid)', val: `${analyticsQuery.data.kpis.totalOrders} (${analyticsQuery.data.kpis.paidOrders})`, icon: <Tag className="h-4 w-4 text-indigo-600" /> },
              { label: 'Users', val: String(analyticsQuery.data.kpis.totalUsers), icon: <Users className="h-4 w-4 text-pink-600" /> },
              { label: 'Sellers / Products', val: `${analyticsQuery.data.kpis.totalSellers} / ${analyticsQuery.data.kpis.totalProducts}`, icon: <Sparkles className="h-4 w-4 text-amber-500" /> },
            ].map((k) => (
              <div key={k.label} className="glass-panel rounded-2xl p-5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>{k.label}</span>
                  {k.icon}
                </div>
                <p className="text-2xl font-extrabold text-slate-900">{k.val}</p>
              </div>
            ))}
          </div>

          <section className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Conversion Funnel</h2>
            <div className="space-y-2.5">
              {analyticsQuery.data.conversionFunnel.map((f) => {
                const max = Math.max(1, analyticsQuery.data.conversionFunnel[0]?.count ?? 1);
                const pct = Math.max(6, Math.round((f.count / max) * 100));
                return (
                  <div key={f.stage} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>{f.stage}</span>
                      <span>{f.count}</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {tab === 'sellers' && (
        <section className="glass-panel rounded-3xl p-6 space-y-2.5">
          {(sellersQuery.data ?? []).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{s.businessName}</p>
                <p className="text-slate-500">{s.user.email} · Commission: {Number(s.commissionRatePct)}%</p>
              </div>
              <select
                value={s.status}
                onChange={(e) => updateSeller.mutate({ id: s.id, status: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>
          ))}
        </section>
      )}

      {tab === 'orders' && (
        <section className="glass-panel rounded-3xl p-6 space-y-2.5">
          {(ordersQuery.data ?? []).map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-3 text-xs">
              <div>
                <p className="font-mono font-bold text-slate-900">{o.orderNumber} · {o.user.name}</p>
                <p className="text-slate-500">৳{Number(o.grandTotal).toLocaleString()} · Pay: {o.paymentStatus}</p>
              </div>
              <select
                value={o.status}
                onChange={(e) => updateOrder.mutate({ id: o.id, status: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="PENDING_PAYMENT">PENDING_PAYMENT</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="PROCESSING">PROCESSING</option>
                <option value="SHIPPED">SHIPPED</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
          ))}
        </section>
      )}

      {tab === 'coupons' && (
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createCoupon.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <input required placeholder="CODE (e.g. EID15)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono uppercase" />
            <input type="number" min={1} max={90} value={couponVal} onChange={(e) => setCouponVal(Number(e.target.value))} className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
            <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">Create % Coupon</button>
          </form>
          <div className="space-y-2">
            {(couponsQuery.data ?? []).map((c) => (
              <div key={c.id} className="flex justify-between rounded-2xl bg-white/80 px-4 py-3 text-xs">
                <span className="font-mono font-bold text-slate-900">{c.code} ({c.type} {Number(c.value)})</span>
                <span className="text-slate-500">Used: {c.usedCount}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'world' && worldSettingsQuery.data && (
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Global Seasonal Theme & Weather</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-slate-600">
              <span>Seasonal Theme</span>
              <select
                value={worldSettingsQuery.data.seasonalTheme}
                onChange={(e) => updateSettings.mutate({ seasonalTheme: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900"
              >
                <option value="DEFAULT">Default</option>
                <option value="EID">Eid Festival</option>
                <option value="POHELA_BOISHAKH">Pohela Boishakh</option>
                <option value="WINTER">Winter</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-600">
              <span>Weather Mode</span>
              <select
                value={worldSettingsQuery.data.weatherMode}
                onChange={(e) => updateSettings.mutate({ weatherMode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900"
              >
                <option value="CLEAR">Clear</option>
                <option value="RAIN">Rain</option>
                <option value="FOG">Fog</option>
                <option value="SNOW">Snow</option>
                <option value="FESTIVE">Festive</option>
              </select>
            </label>
          </div>
        </section>
      )}

      {tab === 'audit' && (
        <section className="glass-panel rounded-3xl p-6 space-y-2">
          {(auditQuery.data ?? []).map((log) => (
            <div key={log.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white/80 px-3.5 py-2.5 text-xs">
              <span className="font-mono font-bold text-slate-900">{log.action}</span>
              <span className="text-slate-500">{log.entityType} · {log.actor?.name || 'System'} · {new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
