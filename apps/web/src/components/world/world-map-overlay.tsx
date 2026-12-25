'use client';

import { useQuery } from '@tanstack/react-query';
import { Compass, MapPin, Navigation, Search, Store, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { DistrictSummary, MapPinResult, ShopSummary } from '@shopverse/shared-types';
import { apiFetch } from '@/lib/api';
import { useWorldStore } from '@/stores/world.store';

export function MiniMap({
  shops,
  locale,
}: {
  shops: ShopSummary[];
  locale: string;
}) {
  const playerPos = useWorldStore((s) => s.playerPos);
  const setMapOpen = useWorldStore((s) => s.setMapOpen);
  const mode = useWorldStore((s) => s.mode);
  const scrollProgress = useWorldStore((s) => s.scrollProgress);

  const px = mode === 'roam' ? playerPos[0] : (scrollProgress - 0.35) * 40;
  const pz = mode === 'roam' ? playerPos[2] : 16;

  const toPctX = (x: number) => Math.max(8, Math.min(92, ((x + 42) / 84) * 100));
  const toPctZ = (z: number) => Math.max(8, Math.min(92, ((z + 30) / 68) * 100));

  return (
    <button
      type="button"
      onClick={() => setMapOpen(true)}
      className="group fixed bottom-6 left-4 z-30 h-32 w-32 overflow-hidden rounded-2xl border-2 border-white/90 bg-emerald-50/85 shadow-xl backdrop-blur-md transition hover:scale-105 sm:left-6 sm:h-36 sm:w-36"
      aria-label="Open full-screen world map"
    >
      {/* Stylized boulevard lines */}
      <div className="absolute left-0 right-0 top-[64%] h-4 bg-slate-200/90" />
      <div className="absolute left-[22%] right-[22%] top-[44%] h-2.5 bg-slate-200/80" />
      {/* Plaza circle */}
      <div className="absolute left-1/2 top-[64%] h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pink-400 bg-white" />

      {/* Shop pins */}
      {shops.map((s) => (
        <span
          key={s.id}
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-sm"
          style={{
            left: `${toPctX(s.doorX)}%`,
            top: `${toPctZ(-4)}%`,
            backgroundColor: s.themeConfig?.primary || '#ec4899',
          }}
        />
      ))}

      {/* Player dot */}
      <span
        className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-indigo-600 shadow-md ring-4 ring-indigo-500/25"
        style={{ left: `${toPctX(px)}%`, top: `${toPctZ(pz)}%` }}
      />

      <span className="absolute bottom-1.5 left-1.5 right-1.5 rounded-lg bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
        {locale === 'bn' ? 'ম্যাপ খুলুন' : 'World Map'}
      </span>
    </button>
  );
}

export function WorldMapModal({
  districts,
  offers,
  locale,
  standalone = false,
}: {
  districts: DistrictSummary[];
  offers?: { id: string; titleEn: string; titleBn: string; linkUrl: string | null }[];
  locale: string;
  standalone?: boolean;
}) {
  const t = useTranslations('world');
  const router = useRouter();
  const mapOpen = useWorldStore((s) => s.mapOpen);
  const setMapOpen = useWorldStore((s) => s.setMapOpen);
  const requestTeleport = useWorldStore((s) => s.requestTeleport);
  const [query, setQuery] = useState('');

  const searchQuery = useQuery({
    queryKey: ['map-search', query],
    queryFn: () => apiFetch<MapPinResult[]>(`/world/map/search?q=${encodeURIComponent(query)}`),
    enabled: standalone || mapOpen,
  });

  if (!standalone && !mapOpen) return null;

  const pins = searchQuery.data ?? [];

  const handleTeleport = (pin: MapPinResult) => {
    if (pin.kind === 'shop') {
      setMapOpen(false);
      router.push(`/${locale}/shop/${pin.slug}`);
      return;
    }
    if (pin.slug === 'fashion') {
      requestTeleport({
        x: pin.x,
        y: pin.y,
        z: Math.min(28, pin.z),
        label: locale === 'bn' ? pin.labelBn : pin.labelEn,
        districtSlug: pin.slug,
      });
      if (standalone) router.push(`/${locale}/district/fashion`);
      return;
    }
    setMapOpen(false);
    router.push(`/${locale}/district/${pin.slug}`);
  };

  return (
    <div
      className={
        standalone
          ? 'mx-auto max-w-5xl space-y-6'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm'
      }
    >
      <div className="glass-panel flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl p-6">
        <div className="flex items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Compass className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t('openMap')}</h2>
              <p className="text-xs text-slate-500">Click any district or shop pin to teleport</p>
            </div>
          </div>
          {!standalone && (
            <button
              type="button"
              onClick={() => setMapOpen(false)}
              className="rounded-xl border border-slate-200 bg-white/80 p-2 text-slate-600 hover:bg-white"
              aria-label={t('closeMap')}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="relative mb-5">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('mapSearch')}
            className="w-full rounded-2xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto md:grid-cols-[1.2fr_1fr]">
          {/* Interactive schematic map canvas */}
          <div className="relative min-h-[280px] rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 via-sky-50 to-indigo-50 p-4">
            <div className="absolute left-6 right-6 top-1/2 h-3 -translate-y-1/2 rounded-full bg-slate-200/90" />
            <div className="grid h-full grid-cols-2 items-center gap-3 sm:grid-cols-3">
              {districts.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() =>
                    handleTeleport({
                      kind: 'district',
                      id: d.id,
                      slug: d.slug,
                      districtSlug: d.slug,
                      labelEn: d.nameEn,
                      labelBn: d.nameBn,
                      accentColor: d.accentColor,
                      x: d.spawnX,
                      y: d.spawnY,
                      z: d.spawnZ,
                      href: `/district/${d.slug}`,
                    })
                  }
                  className="group relative flex flex-col items-start rounded-2xl border border-white bg-white/85 p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span className="mb-2 h-2.5 w-8 rounded-full" style={{ backgroundColor: d.accentColor }} />
                  <span className="text-xs font-bold text-slate-900">
                    {locale === 'bn' ? d.nameBn : d.nameEn}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600">
                    <Navigation className="h-3 w-3" /> {t('teleport')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Searchable pin results + live offers */}
          <div className="space-y-4">
            <div className="space-y-2">
              {pins.map((pin) => (
                <button
                  key={`${pin.kind}-${pin.id}`}
                  type="button"
                  onClick={() => handleTeleport(pin)}
                  className="flex w-full items-center justify-between rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2.5 text-left transition hover:bg-white"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: pin.accentColor }}
                    >
                      {pin.kind === 'shop' ? <Store className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {locale === 'bn' ? pin.labelBn : pin.labelEn}
                      </p>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">
                        {pin.kind} · {pin.districtSlug}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-xl bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white">
                    {pin.kind === 'shop' ? t('enterShop') : t('teleport')}
                  </span>
                </button>
              ))}
              {pins.length === 0 && (
                <p className="rounded-2xl bg-white/60 p-4 text-center text-xs text-slate-500">
                  No matching places found.
                </p>
              )}
            </div>

            {offers && offers.length > 0 && (
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3.5 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  {t('offersTitle')}
                </p>
                {offers.map((o) => (
                  <p key={o.id} className="text-xs font-medium text-amber-900">
                    • {locale === 'bn' ? o.titleBn : o.titleEn}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
