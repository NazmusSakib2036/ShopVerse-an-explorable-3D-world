'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Heart, ShoppingBag, Sparkles, Star } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type * as THREE from 'three';
import type { ProductDetailDto } from '@shopverse/shared-types';
import { ApiError, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useCartUiStore } from '@/stores/cart-ui.store';

function InspectableProductMesh({ color }: { color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.45) * 0.35;
    }
  });
  return (
    <group ref={ref}>
      {/* Stylized sculptural product centerpiece (swappable with GLB via Admin in Phase 4) */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <dodecahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial color={color} flatShading roughness={0.28} metalness={0.18} />
      </mesh>
      <mesh position={[0, -1.25, 0]} receiveShadow>
        <cylinderGeometry args={[1.65, 1.85, 0.28, 24]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
      </mesh>
    </group>
  );
}

export function ProductInspector({ locale, product: initialProduct }: { locale: string; product: ProductDetailDto }) {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setDrawerOpen = useCartUiStore((s) => s.setDrawerOpen);

  const [product, setProduct] = useState(initialProduct);
  const [selectedVariantId, setSelectedVariantId] = useState(initialProduct.variants[0]?.id ?? '');
  const [qty, setQty] = useState(1);
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' });
  const [reviewError, setReviewError] = useState<string | null>(null);

  const variant = product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const color = ((variant?.attributes?.color as string | undefined) || product.district.accentColor);

  const addToCart = useMutation({
    mutationFn: () =>
      apiFetch('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, variantId: variant.id, quantity: qty }),
      }),
    onSuccess: (data) => {
      qc.setQueryData(['cart'], data);
      setDrawerOpen(true);
    },
    onError: (err) => setToast(err instanceof ApiError ? err.message : 'Sign in to add items to cart'),
  });

  const toggleWishlist = useMutation({
    mutationFn: () =>
      apiFetch<{ saved: boolean }>('/wishlists/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, variantId: variant?.id }),
      }),
    onSuccess: (res) => {
      setSaved(res.saved);
      setToast(res.saved ? 'Saved to wishlist' : 'Removed from wishlist');
    },
    onError: () => setToast('Please sign in to save items'),
  });

  const submitReview = useMutation({
    mutationFn: () =>
      apiFetch<ProductDetailDto['reviews'][number]>(`/products/${product.slug}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewForm.rating,
          title: reviewForm.title || undefined,
          body: reviewForm.body,
        }),
      }),
    onSuccess: (newReview) => {
      setProduct((prev) => ({ ...prev, reviews: [newReview, ...prev.reviews], reviewCount: prev.reviewCount + 1 }));
      setReviewForm({ rating: 5, title: '', body: '' });
      setReviewError(null);
      setToast('Verified review published!');
    },
    onError: (err) => setReviewError(err instanceof ApiError ? err.message : 'Could not post review'),
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
        <Link href={`/${locale}/district/${product.district.slug}`} className="inline-flex items-center gap-1 text-indigo-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> {locale === 'bn' ? product.district.nameBn : product.district.nameEn}
        </Link>
        <span>/</span>
        <Link href={`/${locale}/shop/${product.shop.slug}`} className="hover:underline">
          {locale === 'bn' ? product.shop.nameBn : product.shop.nameEn}
        </Link>
      </div>

      {toast && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-800">
          {toast}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr]">
        {/* Interactive 3D Viewer */}
        <div className="glass-panel relative h-[430px] overflow-hidden rounded-3xl">
          <Canvas shadows camera={{ position: [0, 1.4, 5.2], fov: 42 }}>
            <color attach="background" args={['#f8fafc']} />
            <ambientLight intensity={0.85} />
            <directionalLight position={[5, 8, 6]} intensity={1.6} castShadow />
            <pointLight position={[-4, 3, 2]} intensity={0.6} color={color} />
            <InspectableProductMesh color={color} />
            <OrbitControls enablePan={false} minDistance={3.2} maxDistance={7.8} />
          </Canvas>
          <span className="absolute bottom-4 left-4 rounded-xl bg-white/85 px-3 py-1.5 text-[11px] font-semibold text-slate-600 backdrop-blur-md">
            Drag to rotate 360° · Scroll to zoom
          </span>
          {product.arEnabled && (
            <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white shadow">
              <Sparkles className="h-3 w-3" /> 3D / AR Ready
            </span>
          )}
        </div>

        {/* Product Info & Buy Controls */}
        <div className="glass-panel rounded-3xl p-7 space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              {locale === 'bn' ? product.shop.nameBn : product.shop.nameEn}
            </p>
            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {locale === 'bn' ? product.nameBn : product.nameEn}
            </h1>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span>{product.ratingAvg.toFixed(1)}</span>
              <span className="text-slate-400">({product.reviewCount} reviews)</span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-600">
            {locale === 'bn' ? product.descriptionBn : product.descriptionEn}
          </p>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900">
              ৳{(variant?.price ?? product.basePrice).toLocaleString()}
            </span>
            {variant?.comparePrice && (
              <span className="text-base text-slate-400 line-through">
                ৳{variant.comparePrice.toLocaleString()}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Select Variant</p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    v.id === variant?.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-white'
                  }`}
                >
                  {v.title} · {v.stockAvailable} left
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <div className="inline-flex items-center rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-2">−</button>
              <span className="min-w-[1.5rem] text-center">{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(variant?.stockAvailable ?? 1, q + 1))} className="px-2">+</button>
            </div>

            <button
              type="button"
              disabled={!variant || variant.stockAvailable <= 0 || addToCart.isPending}
              onClick={() => {
                if (!user) {
                  setToast('Please sign in first to add items to your cart.');
                  return;
                }
                addToCart.mutate();
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-3 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
            >
              <ShoppingBag className="h-4 w-4" />
              {variant && variant.stockAvailable > 0 ? 'Add to Cart' : 'Out of Stock'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist.mutate()}
              className={`rounded-2xl border p-3 transition ${
                saved ? 'border-pink-200 bg-pink-50 text-pink-600' : 'border-slate-200 bg-white text-slate-600'
              }`}
              aria-label="Save to wishlist"
            >
              <Heart className={`h-4.5 w-4.5 ${saved ? 'fill-pink-500' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Verified Reviews */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <h2 className="text-lg font-bold text-slate-900">Verified-Purchase Reviews</h2>

        {user && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReview.mutate();
            }}
            className="grid gap-3 rounded-2xl border border-slate-200/70 bg-white/70 p-4"
          >
            {reviewError && <p className="text-xs font-semibold text-rose-600">{reviewError}</p>}
            <div className="flex flex-wrap gap-3">
              <select
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Stars</option>
                ))}
              </select>
              <input
                placeholder="Short title (optional)"
                value={reviewForm.title}
                onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Share your experience (available after ordering this product)"
              value={reviewForm.body}
              onChange={(e) => setReviewForm({ ...reviewForm, body: e.target.value })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={submitReview.isPending}
              className="w-fit rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Submit Review
            </button>
          </form>
        )}

        <div className="space-y-3">
          {product.reviews.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200/70 bg-white/80 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{r.authorName}</span>
                  {r.isVerifiedPurchase && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Verified Purchase
                    </span>
                  )}
                </div>
                <span className="font-bold text-amber-600">{'★'.repeat(r.rating)}</span>
              </div>
              {r.title && <p className="text-sm font-bold text-slate-900">{r.title}</p>}
              <p className="text-xs text-slate-600">{r.body}</p>
            </div>
          ))}
          {product.reviews.length === 0 && (
            <p className="text-xs text-slate-500">No reviews yet. Be the first verified buyer to review!</p>
          )}
        </div>
      </section>
    </div>
  );
}
