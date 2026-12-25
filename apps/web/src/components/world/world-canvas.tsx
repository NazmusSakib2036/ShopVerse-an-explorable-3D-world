'use client';

import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { ArrowRight, Store } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { DistrictSummary, ShopSummary } from '@shopverse/shared-types';
import { QUALITY_PRESETS, detectQualityTier } from '@/lib/quality';
import { useWorldStore } from '@/stores/world.store';
import { CameraRig } from './camera-rig';
import { FASHION_OBSTACLES, FashionDistrictScene } from './fashion-district';
import { MobileJoystick } from './mobile-joystick';
import { SkyWeather } from './sky-weather';
import { WorldHud } from './world-hud';
import { MiniMap, WorldMapModal } from './world-map-overlay';

export function WorldCanvas({
  district,
  districts,
  shops,
  offers,
  locale,
}: {
  district: DistrictSummary;
  districts: DistrictSummary[];
  shops: ShopSummary[];
  offers?: { id: string; titleEn: string; titleBn: string; linkUrl: string | null }[];
  locale: string;
}) {
  const t = useTranslations('world');
  const router = useRouter();
  const { quality, setQuality, mode, scrollProgress, setScrollProgress, setMode } = useWorldStore();
  const [transitioningShop, setTransitioningShop] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setQuality(detectQualityTier());
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setMode('scroll');
    } else {
      setMode('intro');
    }
  }, [setMode, setQuality]);

  // Smooth GSAP-assisted mouse wheel handler driving reversible spline travel
  useEffect(() => {
    if (mode !== 'scroll' || quality === 'fallback-2d') return;
    const tweenObj = { p: useWorldStore.getState().scrollProgress };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      tweenObj.p = useWorldStore.getState().scrollProgress;
      const target = Math.max(0, Math.min(1, tweenObj.p + e.deltaY * 0.00055));
      gsap.to(tweenObj, {
        p: target,
        duration: 0.45,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: () => setScrollProgress(tweenObj.p),
      });
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      gsap.killTweensOf(tweenObj);
    };
  }, [mode, quality, setScrollProgress]);

  const handleEnterShop = (slug: string) => {
    setTransitioningShop(slug);
    setTimeout(() => {
      router.push(`/${locale}/shop/${slug}`);
    }, 420);
  };

  if (!mounted) {
    return (
      <div className="flex h-[calc(100vh-5rem)] items-center justify-center rounded-3xl bg-sky-50">
        <p className="text-sm font-semibold text-slate-600">{t('loading')}</p>
      </div>
    );
  }

  // Full accessible 2D Fallback Storefront
  if (quality === 'fallback-2d') {
    return (
      <div className="mx-auto max-w-5xl space-y-6 pt-4">
        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-pink-600">2D Accessible Mode</p>
            <h1 className="text-2xl font-bold text-slate-900">
              {locale === 'bn' ? district.nameBn : district.nameEn}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {locale === 'bn' ? district.descriptionBn : district.descriptionEn}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuality('high')}
            className="rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
          >
            Switch to 3D World
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {shops.map((shop) => (
            <Link
              key={shop.id}
              href={`/${locale}/shop/${shop.slug}`}
              className="glass-panel group rounded-3xl p-6 transition hover:-translate-y-0.5 hover:bg-white"
            >
              <div className="mb-3 flex items-center justify-between">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: shop.themeConfig?.primary || '#ec4899' }}
                >
                  <Store className="h-5 w-5" />
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  ★ {shop.ratingAvg.toFixed(1)} · {shop.productCount ?? 0} items
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {locale === 'bn' ? shop.nameBn : shop.nameEn}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {locale === 'bn' ? shop.descriptionBn : shop.descriptionEn}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-600">
                {t('enterShop')} <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const preset = QUALITY_PRESETS[quality];

  return (
    <div className="fixed inset-0 top-0 z-10 h-screen w-screen overflow-hidden">
      <Canvas
        shadows={preset.shadows}
        dpr={preset.dpr}
        camera={{ fov: 46, near: 0.2, far: 260, position: [0, 56, 76] }}
        gl={{ antialias: quality !== 'low', powerPreference: 'high-performance' }}
      >
        <SkyWeather />
        <FashionDistrictScene
          shops={shops}
          locale={locale}
          accentColor={district.accentColor}
          onEnterShop={handleEnterShop}
        />
        <CameraRig obstacles={FASHION_OBSTACLES} />
      </Canvas>

      <WorldHud districtName={locale === 'bn' ? district.nameBn : district.nameEn} />
      <MiniMap shops={shops} locale={locale} />
      <MobileJoystick />
      <WorldMapModal districts={districts} offers={offers} locale={locale} />

      {/* Seamless Shop Entry Portal Fade */}
      {transitioningShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/95 backdrop-blur-md transition-opacity duration-300">
          <div className="space-y-2 text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-pink-200 border-t-pink-600" />
            <p className="text-sm font-bold text-slate-800">{t('enterShop')}...</p>
          </div>
        </div>
      )}
    </div>
  );
}
