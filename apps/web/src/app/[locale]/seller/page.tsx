'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Box, Package, Store, Upload } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import type { DistrictSummary } from '@shopverse/shared-types';
import { ApiError, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface SellerDashboardData {
  seller: { id: string; businessName: string; status: string; commissionRatePct: string | number };
  shops: { id: string; slug: string; nameEn: string; nameBn: string; district: { nameEn: string }; _count: { products: number } }[];
  products: { id: string; slug: string; nameEn: string; basePrice: string | number; variants: { id: string; sku: string; inventory: { quantityOnHand: number } | null }[] }[];
  orderItems: { id: string; productName: string; variantTitle: string; quantity: number; lineTotal: string | number; fulfillState: string; order: { orderNumber: string } }[];
  analytics: { grossSales: number; totalFees: number; netEarnings: number; orderItemCount: number; shopCount: number; productCount: number };
}

export default function SellerPortalPage() {
  const locale = useLocale();
  const qc = useQueryClient();
  const { user, hydrated } = useAuthStore();
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [onboardForm, setOnboardForm] = useState({ businessName: '', payoutMethod: 'bKash', payoutNumber: '017' });
  const [shopForm, setShopForm] = useState({ districtId: '', templateId: '', slug: '', nameEn: '', nameBn: '' });
  const [prodForm, setProdForm] = useState({
    shopId: '',
    categoryId: '',
    slug: '',
    nameEn: '',
    nameBn: '',
    descriptionEn: 'Crafted quality product in ShopVerse.',
    descriptionBn: 'শপভার্সের মানসম্মত পণ্য।',
    basePrice: 1200,
    sku: 'SKU-NEW-1',
    colorHex: '#6366f1',
    initialStock: 15,
    modelAssetId: '',
  });

  const isSeller = user?.role === 'SELLER' || user?.role === 'ADMIN';

  const dashQuery = useQuery({
    queryKey: ['seller-dashboard'],
    queryFn: () => apiFetch<SellerDashboardData>('/seller/dashboard'),
    enabled: isSeller,
    retry: false,
  });

  const districtsQuery = useQuery({
    queryKey: ['world-districts'],
    queryFn: () => apiFetch<DistrictSummary[]>('/world/districts'),
    enabled: isSeller,
  });

  const templatesQuery = useQuery({
    queryKey: ['seller-templates'],
    queryFn: () => apiFetch<{ id: string; nameEn: string }[]>('/seller/templates'),
    enabled: isSeller,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ id: string; nameEn: string }[]>('/categories'),
    enabled: isSeller,
  });

  const notify = (msg: string) => {
    setError(null);
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const registerSeller = useMutation({
    mutationFn: () => apiFetch('/seller/register', { method: 'POST', body: JSON.stringify(onboardForm) }),
    onSuccess: () => {
      notify('Seller application submitted! Please refresh or sign in again to activate seller tools.');
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed to register'),
  });

  const createShop = useMutation({
    mutationFn: () =>
      apiFetch('/seller/shops', {
        method: 'POST',
        body: JSON.stringify({
          ...shopForm,
          districtId: shopForm.districtId || districtsQuery.data?.[0]?.id,
          templateId: shopForm.templateId || templatesQuery.data?.[0]?.id,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      setShopForm({ districtId: '', templateId: '', slug: '', nameEn: '', nameBn: '' });
      notify('Shop created!');
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not create shop'),
  });

  const createProduct = useMutation({
    mutationFn: () =>
      apiFetch('/seller/products', {
        method: 'POST',
        body: JSON.stringify({
          ...prodForm,
          shopId: prodForm.shopId || dashQuery.data?.shops[0]?.id,
          categoryId: prodForm.categoryId || categoriesQuery.data?.[0]?.id,
          basePrice: Number(prodForm.basePrice),
          initialStock: Number(prodForm.initialStock),
          modelAssetId: prodForm.modelAssetId || undefined,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      notify('Product published to shop!');
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not create product'),
  });

  const updateFulfill = useMutation({
    mutationFn: ({ id, fulfillState }: { id: string; fulfillState: string }) =>
      apiFetch(`/seller/order-items/${id}/status`, { method: 'PATCH', body: JSON.stringify({ fulfillState }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      notify('Fulfillment status updated');
    },
  });

  async function handleFileUpload(file: File) {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const type = file.name.toLowerCase().endsWith('.glb') ? 'MODEL_GLB' : 'IMAGE';
        const mimeType = type === 'MODEL_GLB' ? 'model/gltf-binary' : (file.type || 'image/png');
        const asset = await apiFetch<{ id: string }>('/assets/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType,
            type,
            base64Data: String(reader.result),
          }),
        });
        if (type === 'MODEL_GLB') {
          setProdForm((p) => ({ ...p, modelAssetId: asset.id }));
        }
        notify(`Uploaded & magic-byte verified (${file.name})`);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Upload rejected');
      }
    };
    reader.readAsDataURL(file);
  }

  if (!hydrated) return <div className="glass-panel rounded-3xl p-8 text-center text-sm">Loading...</div>;
  if (!user) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-3">
        <p className="text-sm text-slate-600">Sign in to access the Seller Portal.</p>
        <Link href={`/${locale}/login`} className="inline-block rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  if (!isSeller) {
    return (
      <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 space-y-5">
        <h1 className="text-2xl font-extrabold text-slate-900">Become a ShopVerse Seller</h1>
        <p className="text-sm text-slate-600">Launch your own 3D boutique, upload GLB models, and track sales analytics.</p>
        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        {toast && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{toast}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            registerSeller.mutate();
          }}
          className="space-y-3"
        >
          <input
            required
            placeholder="Business / Brand Name"
            value={onboardForm.businessName}
            onChange={(e) => setOnboardForm({ ...onboardForm, businessName: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={onboardForm.payoutMethod}
              onChange={(e) => setOnboardForm({ ...onboardForm, payoutMethod: e.target.value })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold"
            >
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Bank">Bank</option>
            </select>
            <input
              required
              placeholder="Payout account / mobile"
              value={onboardForm.payoutNumber}
              onChange={(e) => setOnboardForm({ ...onboardForm, payoutNumber: e.target.value })}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>
          <button type="submit" className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white">
            Apply as Seller
          </button>
        </form>
      </div>
    );
  }

  const dash = dashQuery.data;

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-pink-600">Seller Portal</p>
          <h1 className="text-2xl font-extrabold text-slate-900">{dash?.seller.businessName || 'My Storefront'}</h1>
        </div>
        {dash && (
          <span className="rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700">
            Status: {dash.seller.status} · Commission: {Number(dash.seller.commissionRatePct)}%
          </span>
        )}
      </div>

      {toast && <div className="rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">{toast}</div>}
      {error && <div className="rounded-2xl bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700">{error}</div>}

      {dash && (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Gross Sales', value: `৳${dash.analytics.grossSales.toLocaleString()}`, icon: <BarChart3 className="h-4 w-4 text-indigo-600" /> },
              { label: 'Net Earnings', value: `৳${dash.analytics.netEarnings.toLocaleString()}`, icon: <Store className="h-4 w-4 text-emerald-600" /> },
              { label: 'Products', value: String(dash.analytics.productCount), icon: <Box className="h-4 w-4 text-pink-600" /> },
              { label: 'Order Items', value: String(dash.analytics.orderItemCount), icon: <Package className="h-4 w-4 text-amber-600" /> },
            ].map((kpi) => (
              <div key={kpi.label} className="glass-panel rounded-2xl p-5 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>{kpi.label}</span>
                  {kpi.icon}
                </div>
                <p className="text-2xl font-extrabold text-slate-900">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Create Shop */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createShop.mutate();
              }}
              className="glass-panel rounded-3xl p-6 space-y-3"
            >
              <h2 className="text-base font-bold text-slate-900">Create Shop (Template Picker)</h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input required placeholder="Shop Name (EN)" value={shopForm.nameEn} onChange={(e) => setShopForm({ ...shopForm, nameEn: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
                <input required placeholder="Shop Name (BN)" value={shopForm.nameBn} onChange={(e) => setShopForm({ ...shopForm, nameBn: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
                <input required placeholder="slug-lowercase" value={shopForm.slug} onChange={(e) => setShopForm({ ...shopForm, slug: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono" />
                <select value={shopForm.districtId} onChange={(e) => setShopForm({ ...shopForm, districtId: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                  {(districtsQuery.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}
                </select>
              </div>
              <select value={shopForm.templateId} onChange={(e) => setShopForm({ ...shopForm, templateId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
                {(templatesQuery.data ?? []).map((tpl) => <option key={tpl.id} value={tpl.id}>Template: {tpl.nameEn}</option>)}
              </select>
              <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white">Launch Shop</button>
            </form>

            {/* Add Product + GLB Upload */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createProduct.mutate();
              }}
              className="glass-panel rounded-3xl p-6 space-y-3"
            >
              <h2 className="text-base font-bold text-slate-900">Publish Product & 3D Model</h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input required placeholder="Product Name (EN)" value={prodForm.nameEn} onChange={(e) => setProdForm({ ...prodForm, nameEn: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
                <input required placeholder="Product Name (BN)" value={prodForm.nameBn} onChange={(e) => setProdForm({ ...prodForm, nameBn: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
                <input required placeholder="slug-lowercase" value={prodForm.slug} onChange={(e) => setProdForm({ ...prodForm, slug: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono" />
                <input required placeholder="SKU" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono" />
                <input type="number" required placeholder="Price (BDT)" value={prodForm.basePrice} onChange={(e) => setProdForm({ ...prodForm, basePrice: Number(e.target.value) })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
                <input type="number" required placeholder="Stock" value={prodForm.initialStock} onChange={(e) => setProdForm({ ...prodForm, initialStock: Number(e.target.value) })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/60 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
                <Upload className="h-4 w-4" />
                <span>{prodForm.modelAssetId ? '3D GLB Attached ✓' : 'Upload .GLB 3D Model or Image (validated)'}</span>
                <input
                  type="file"
                  accept=".glb,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileUpload(f);
                  }}
                />
              </label>
              <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">Publish Product</button>
            </form>
          </div>

          {/* Fulfillment table */}
          <section className="glass-panel rounded-3xl p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Recent Order Items</h2>
            <div className="space-y-2">
              {dash.orderItems.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{item.productName} ({item.variantTitle}) × {item.quantity}</p>
                    <p className="font-mono text-slate-500">{item.order.orderNumber} · ৳{Number(item.lineTotal).toLocaleString()}</p>
                  </div>
                  <select
                    value={item.fulfillState}
                    onChange={(e) => updateFulfill.mutate({ id: item.id, fulfillState: e.target.value })}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="PACKED">PACKED</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="DELIVERED">DELIVERED</option>
                  </select>
                </div>
              ))}
              {dash.orderItems.length === 0 && <p className="text-xs text-slate-500">No order items yet.</p>}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
