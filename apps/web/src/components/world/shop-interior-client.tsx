'use client';

import { ArrowLeft, Box, Sparkles, Star, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { ShopProductPreview } from '@shopverse/shared-types';
import { ShopInteriorCanvas } from './shop-interior-scene';

interface ShopDetailClientProps {
  locale: string;
  shop: {
    slug: string;
    nameEn: string;
    nameBn: string;
    descriptionEn: string | null;
    descriptionBn: string | null;
    ratingAvg: number;
    reviewCount: number;
    district: { slug: string; nameEn: string; nameBn: string; accentColor: string };
    template: { themeConfig: { primary?: string; roof?: string } };
    products: ShopProductPreview[];
  };
}

export function ShopInteriorClient({ locale, shop }: ShopDetailClientProps) {
  const [selected, setSelected] = useState<ShopProductPreview | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  const primary = shop.template.themeConfig?.primary || shop.district.accentColor || '#ec4899';
  const roof = shop.template.themeConfig?.roof || '#fdf2f8';

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div className="space-y-1">
          <Link
            href={`/${locale}/district/${shop.district.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {locale === 'bn' ? shop.district.nameBn : shop.district.nameEn}
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {locale === 'bn' ? shop.nameBn : shop.nameEn}
          </h1>
          <p className="max-w-2xl text-sm text-slate-600">
            {locale === 'bn' ? shop.descriptionBn : shop.descriptionEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {shop.ratingAvg.toFixed(1)} ({shop.reviewCount})
          </span>
          <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`rounded-lg px-3 py-1.5 ${viewMode === '3d' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
            >
              3D Interior
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`rounded-lg px-3 py-1.5 ${viewMode === '2d' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
            >
              2D Grid
            </button>
          </div>
        </div>
      </div>

      {viewMode === '3d' && shop.products.length > 0 && (
        <div className="relative">
          <ShopInteriorCanvas
            primaryColor={primary}
            roofColor={roof}
            products={shop.products}
            locale={locale}
            onSelectProduct={setSelected}
          />
          <p className="mt-2 text-center text-xs text-slate-500">
            Drag to orbit · Scroll to zoom · Click any glowing pedestal to preview product
          </p>
        </div>
      )}

      {/* Accessible 2D Catalog Grid (always available below or in 2D mode) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shop.products.map((product) => {
          const totalStock = product.variants.reduce((acc, v) => acc + v.stockAvailable, 0);
          return (
            <button
              key={product.id}
              type="button"
              onClick={() => setSelected(product)}
              className="glass-panel group rounded-3xl p-5 text-left transition hover:-translate-y-0.5 hover:bg-white"
            >
              <div className="mb-3 flex items-center justify-between">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: (product.variants[0]?.attributes?.color as string) || primary }}
                >
                  <Box className="h-5 w-5" />
                </span>
                {product.arEnabled && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                    <Sparkles className="h-3 w-3" /> 3D / AR
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold text-slate-900">
                {locale === 'bn' ? product.nameBn : product.nameEn}
              </h2>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                {locale === 'bn' ? product.descriptionBn : product.descriptionEn}
              </p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-base font-extrabold text-slate-900">
                  ৳{product.basePrice.toLocaleString()}
                </span>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {totalStock} in stock
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Quick Product Preview Drawer (Full 3D Inspector + Cart Checkout arrives in Phase 3) */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <div className="glass-panel relative w-full max-w-lg rounded-3xl p-6 space-y-4">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-4 top-4 rounded-xl bg-white/80 p-2 text-slate-600 hover:bg-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="space-y-1 pr-8">
              <h3 className="text-xl font-bold text-slate-900">
                {locale === 'bn' ? selected.nameBn : selected.nameEn}
              </h3>
              <p className="text-sm text-slate-600">
                {locale === 'bn' ? selected.descriptionBn : selected.descriptionEn}
              </p>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-extrabold text-slate-900">
                ৳{selected.basePrice.toLocaleString()}
              </span>
              {selected.comparePrice && (
                <span className="text-sm text-slate-400 line-through">
                  ৳{selected.comparePrice.toLocaleString()}
                </span>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Variants</p>
              <div className="flex flex-wrap gap-2">
                {selected.variants.map((v) => (
                  <span
                    key={v.id}
                    className="rounded-xl border border-slate-200 bg-white/85 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    {v.title} · {v.stockAvailable} left
                  </span>
                ))}
              </div>
            </div>
            <Link
              href={`/${locale}/product/${selected.slug}`}
              className="block w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-3 text-center text-sm font-bold text-white shadow-md hover:opacity-95"
            >
              Inspect in 3D & Add to Cart →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
