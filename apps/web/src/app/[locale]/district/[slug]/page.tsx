import Link from 'next/link';
import type { DistrictSummary, ShopSummary, WorldBootstrapDto } from '@shopverse/shared-types';
import { WorldCanvas } from '@/components/world/world-canvas';
import { serverApiGet } from '@/lib/server-api';

export default async function DistrictPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;

  const [bootstrap, district] = await Promise.all([
    serverApiGet<WorldBootstrapDto>('/world/bootstrap'),
    serverApiGet<DistrictSummary & { shops: ShopSummary[] }>(`/world/districts/${encodeURIComponent(slug)}`),
  ]);

  if (!district) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">District Unavailable</h1>
        <p className="text-sm text-slate-600">
          Could not reach the ShopVerse API right now (or this district does not exist). Make sure{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev:api</code> is running and retry.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href={`/${locale}/district/${slug}`}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Retry
          </Link>
          <Link
            href={`/${locale}`}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700"
          >
            Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <WorldCanvas
      district={district}
      districts={bootstrap?.districts ?? [district]}
      shops={district.shops}
      offers={bootstrap?.offers ?? []}
      locale={locale}
    />
  );
}
