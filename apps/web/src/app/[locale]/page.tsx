import { Activity, ArrowRight, Compass, Database, MapPin, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { DistrictSummary } from '@shopverse/shared-types';
import { serverApiGet } from '@/lib/server-api';

interface HealthPayload {
  status: string;
  database: string;
  cacheMode: string;
  counts: { districts: number; shops: number; products: number };
}

async function fetchInitialData() {
  const [health, districts] = await Promise.all([
    serverApiGet<HealthPayload>('/health', 3000),
    serverApiGet<DistrictSummary[]>('/world/districts', 3000),
  ]);
  return { health, districts: districts ?? [] };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations('home');
  const { health, districts } = await fetchInitialData();

  return (
    <div className="space-y-10">
      <section className="glass-panel relative overflow-hidden rounded-3xl p-8 sm:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-pink-400/25 via-indigo-400/20 to-cyan-400/25 blur-3xl" />
        <div className="relative max-w-2xl space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <Compass className="h-3.5 w-3.5" />
            {t('badge')}
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            {t('title')}
          </h1>
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">{t('subtitle')}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={`/${locale}/district/fashion`}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:-translate-y-0.5 hover:bg-slate-800"
            >
              {t('ctaPrimary')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/${locale}/map`}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-white"
            >
              {t('ctaSecondary')}
            </Link>
          </div>
        </div>
      </section>

      <section className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Activity className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">{t('statusTitle')}</h2>
              <p className="text-sm font-semibold text-slate-900">
                {health ? `${t('apiOnline')} · DB: ${health.database} · Cache: ${health.cacheMode}` : t('apiOffline')}
              </p>
            </div>
          </div>
          {health && (
            <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-3 py-1.5 border border-slate-200/70">
                <MapPin className="h-3.5 w-3.5 text-indigo-500" /> {health.counts.districts} districts
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-3 py-1.5 border border-slate-200/70">
                <Database className="h-3.5 w-3.5 text-pink-500" /> {health.counts.shops} shops
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-3 py-1.5 border border-slate-200/70">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> {health.counts.products} products
              </span>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t('districtsTitle')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {districts.map((d) => (
            <Link
              key={d.id}
              href={`/${locale}/district/${d.slug}`}
              className="glass-panel group block rounded-3xl p-6 transition hover:-translate-y-1 hover:bg-white/90"
            >
              <div className="mb-4 flex items-center justify-between">
                <span
                  className="h-3.5 w-10 rounded-full shadow-sm"
                  style={{ backgroundColor: d.accentColor }}
                />
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {d.shopCount ?? 0} {t('shopsLabel')}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {locale === 'bn' ? d.nameBn : d.nameEn}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {locale === 'bn' ? d.descriptionBn : d.descriptionEn}
              </p>
              <p className="mt-4 font-mono text-[11px] text-indigo-600 group-hover:underline">
                /{locale}/district/{d.slug} →
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
