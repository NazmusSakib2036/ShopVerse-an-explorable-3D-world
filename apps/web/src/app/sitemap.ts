import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/en`, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/bn`, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/en/map`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/en/quests`, changeFrequency: 'daily', priority: 0.8 },
  ];

  try {
    const [dRes, pRes] = await Promise.all([
      fetch(`${apiUrl}/world/districts`, { signal: AbortSignal.timeout(3000) }),
      fetch(`${apiUrl}/products?limit=48`, { signal: AbortSignal.timeout(3000) }),
    ]);

    if (dRes.ok) {
      const districts = (await dRes.json()) as { slug: string }[];
      for (const d of districts) {
        entries.push(
          { url: `${baseUrl}/en/district/${d.slug}`, changeFrequency: 'weekly', priority: 0.9 },
          { url: `${baseUrl}/bn/district/${d.slug}`, changeFrequency: 'weekly', priority: 0.9 },
        );
      }
    }
    if (pRes.ok) {
      const prods = (await pRes.json()) as { items: { slug: string }[] };
      for (const p of prods.items ?? []) {
        entries.push(
          { url: `${baseUrl}/en/product/${p.slug}`, changeFrequency: 'weekly', priority: 0.8 },
          { url: `${baseUrl}/bn/product/${p.slug}`, changeFrequency: 'weekly', priority: 0.8 },
        );
      }
    }
  } catch {
    // Emit static entries even if API is offline at build time
  }

  return entries;
}
