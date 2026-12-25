import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/en', '/bn', '/en/district/', '/bn/district/', '/en/shop/', '/bn/shop/', '/en/product/', '/bn/product/'],
        disallow: ['/en/admin', '/bn/admin', '/en/seller', '/bn/seller', '/en/checkout', '/bn/checkout', '/en/account', '/bn/account'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
