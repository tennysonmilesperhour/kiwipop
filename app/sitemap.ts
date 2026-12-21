import type { MetadataRoute } from 'next';
import { FLAVOR_PAGES, flavorPath } from '@/lib/flavor-pages';
import { fetchProductRowsRest } from '@/lib/product-slug-rest';
import { buildProductSlugIndex, productPath } from '@/lib/product-slugs';
import { isRetiredSku } from '@/lib/retired';

// Public, indexable pages only. Transactional surfaces (/cart, /auth/*,
// /checkout/*) are left out: robots.ts disallows them and they don't help
// search.
const STATIC_PATHS = [
  '',
  '/about',
  '/find-us',
  '/community',
  '/variety',
  '/merch',
  '/wholesale',
  '/donate',
  '/legal/terms',
  '/legal/privacy',
  '/legal/shipping',
  '/legal/refund',
  '/legal/fda-disclaimer',
  '/legal/accessibility',
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ??
    'https://www.kiwipop.fun';

  const lastModified = new Date();
  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${base}${path}`,
    lastModified,
    changeFrequency: path === '' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : 0.5,
  }));

  // One page per flavor. Built from the flavor list in code, so these are
  // listed even when the product fetch below is unavailable.
  const flavorEntries: MetadataRoute.Sitemap = FLAVOR_PAGES.map(({ slug }) => ({
    url: `${base}/flavors/${slug}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  // Product rows through a lightweight, anon-keyed REST call so we don't
  // pull the full Supabase JS SDK into the sitemap build. The slug index is
  // built from every row, retired ones included, so slugs match the pages.
  let productEntries: MetadataRoute.Sitemap = [];
  const rows = await fetchProductRowsRest({ next: { revalidate: 600 } });
  if (rows) {
    const { slugById } = buildProductSlugIndex(rows);
    productEntries = rows
      // A flavor's single-pop product page is canonical to its
      // flavor page, which is listed above.
      .filter((row) => !isRetiredSku(row.sku) && !flavorPath(row.sku))
      .map((row) => ({
        url: `${base}${productPath(slugById.get(row.id) ?? row.id)}`,
        lastModified: new Date(row.created_at),
        changeFrequency: 'weekly',
        priority: 0.8,
      }));
  }

  return [...staticEntries, ...flavorEntries, ...productEntries];
}
