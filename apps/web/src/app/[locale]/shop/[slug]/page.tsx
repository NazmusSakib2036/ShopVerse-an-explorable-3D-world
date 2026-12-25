import Link from 'next/link';
import { ShopInteriorClient } from '@/components/world/shop-interior-client';
import { serverApiGet } from '@/lib/server-api';

type ShopPayload = Parameters<typeof ShopInteriorClient>[0]['shop'];

export default async function ShopPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const shop = await serverApiGet<ShopPayload>(`/world/shops/${encodeURIComponent(slug)}`);

  if (!shop) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Shop Unavailable</h1>
        <p className="text-sm text-slate-600">
          Could not load this shop right now. Ensure <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev:api</code> is running and retry.
        </p>
        <div className="flex justify-center gap-3">
          <Link href={`/${locale}/shop/${slug}`} className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white">
            Retry
          </Link>
          <Link href={`/${locale}/district/fashion`} className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700">
            Back to World
          </Link>
        </div>
      </div>
    );
  }

  return <ShopInteriorClient locale={locale} shop={shop} />;
}
