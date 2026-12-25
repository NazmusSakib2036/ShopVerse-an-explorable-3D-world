import Link from 'next/link';
import type { ProductDetailDto } from '@shopverse/shared-types';
import { ProductInspector } from '@/components/product/product-inspector';
import { serverApiGet } from '@/lib/server-api';

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const product = await serverApiGet<ProductDetailDto>(`/products/${encodeURIComponent(slug)}`);

  if (!product) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Product Unavailable</h1>
        <p className="text-sm text-slate-600">
          Could not load this product right now. Ensure <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev:api</code> is running and retry.
        </p>
        <div className="flex justify-center gap-3">
          <Link href={`/${locale}/product/${slug}`} className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white">
            Retry
          </Link>
          <Link href={`/${locale}`} className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700">
            Home
          </Link>
        </div>
      </div>
    );
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: locale === 'bn' ? product.nameBn : product.nameEn,
    description: locale === 'bn' ? product.descriptionBn : product.descriptionEn,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'BDT',
      price: product.basePrice,
      availability: product.variants.some((v) => v.stockAvailable > 0)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductInspector locale={locale} product={product} />
    </>
  );
}
