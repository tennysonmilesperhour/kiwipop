import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { FLAVORS_BY_SKU, FLAVOR_SKU_FOR, imageForProduct } from '@/lib/flavors';
import { absoluteUrl, buildBreadcrumbLd, SITE_URL } from '@/lib/seo';
import { flavorPath, productShareImage } from '@/lib/flavor-pages';
import { productPageTitle } from '@/lib/product-seo';
import { loadProductSlugIndex } from '@/lib/product-slug-index';
import { isProductUuid, productPath } from '@/lib/product-slugs';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getPreorderOnlyMode } from '@/lib/settings';
import { isRetiredSku } from '@/lib/retired';
import ProductClient from './ProductClient';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

interface ProductRow {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  price_cents: number;
  in_stock: number;
  preorder_only: boolean;
  preorder_deadline: string | null;
  image_url: string | null;
}

async function loadProduct(id: string): Promise<ProductRow | null> {
  try {
    const { data } = await supabaseAdmin
      .from('products')
      .select(
        'id, name, description, sku, price_cents, in_stock, preorder_only, preorder_deadline, image_url',
      )
      .eq('id', id)
      .maybeSingle();
    return (data as ProductRow | null) ?? null;
  } catch {
    return null;
  }
}

/**
 * The product a URL segment names. A segment is a slug, or a legacy uuid
 * from before slugs; both resolve to the same row. `slug` is the product's
 * canonical slug, whatever the segment was.
 */
async function resolveProduct(
  segment: string,
): Promise<{ id: string | null; product: ProductRow | null; slug: string | null }> {
  const index = await loadProductSlugIndex();
  const id = isProductUuid(segment) ? segment : index.idBySlug.get(segment);
  if (!id) return { id: null, product: null, slug: null };
  const product = await loadProduct(id);
  return { id, product, slug: product ? (index.slugById.get(product.id) ?? null) : null };
}

export async function generateMetadata(props: ProductPageProps): Promise<Metadata> {
  const params = await props.params;
  const { product, slug } = await resolveProduct(params.slug);
  if (product && isRetiredSku(product.sku)) notFound();
  if (!product) {
    return {
      // Layout template appends " · kiwi pop".
      title: 'product',
      description: 'lollipop shaped party supplements.',
    };
  }

  const flavorSku = product.sku ? FLAVOR_SKU_FOR[product.sku] ?? product.sku : undefined;
  const flavor = flavorSku ? FLAVORS_BY_SKU[flavorSku] : undefined;
  const description =
    product.description?.trim() ||
    flavor?.description ||
    'lollipop shaped party supplements, kiwi pop.';
  const share = productShareImage(product.sku, product.name);
  const { metadataTitle, socialTitle } = productPageTitle(product.name);

  // A flavor's single pop has its own page at /flavors/<slug>; point
  // search engines there so the two URLs don't compete.
  const canonical = flavorPath(product.sku) ?? productPath(slug ?? product.id);

  return {
    title: metadataTitle,
    description,
    alternates: { canonical },
    openGraph: {
      title: socialTitle,
      description,
      url: productPath(slug ?? product.id),
      type: 'website',
      images: [share],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: [{ url: share.url, alt: share.alt }],
    },
  };
}

export default async function ProductPage(props: ProductPageProps) {
  const params = await props.params;
  const [{ id: resolvedId, product, slug }, preorderMode] = await Promise.all([
    resolveProduct(params.slug),
    getPreorderOnlyMode(),
  ]);

  if (product && isRetiredSku(product.sku)) notFound();

  // Old /products/<uuid> links. The proxy answers these with a 308 first;
  // this covers the case where it could not reach the database.
  if (product && slug && params.slug !== slug) permanentRedirect(productPath(slug));
  const path = productPath(slug ?? product?.id ?? params.slug);

  // Build Product JSON-LD with whatever data we have. If the row is
  // missing, fall through and let the client component render the
  // existing "product not found" state — no schema in that case.
  let productLd: Record<string, unknown> | null = null;
  let breadcrumbLd: Record<string, unknown> | null = null;
  if (product) {
    const flavorSku = product.sku ? FLAVOR_SKU_FOR[product.sku] ?? product.sku : undefined;
    const flavor = flavorSku ? FLAVORS_BY_SKU[flavorSku] : undefined;
    const description =
      product.description?.trim() ||
      flavor?.description ||
      'kiwi pop lollipop.';
    const image = imageForProduct(product.sku, product.image_url);
    const priceUsd = (product.price_cents / 100).toFixed(2);
    const availability = preorderMode || product.preorder_only
      ? 'https://schema.org/PreOrder'
      : product.in_stock > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock';

    productLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description,
      sku: product.sku ?? undefined,
      image: image ? [absoluteUrl(image)] : undefined,
      brand: { '@type': 'Brand', name: 'Kiwi Pop' },
      offers: {
        '@type': 'Offer',
        url: `${SITE_URL}${path}`,
        priceCurrency: 'USD',
        price: priceUsd,
        availability,
        itemCondition: 'https://schema.org/NewCondition',
      },
    };

    breadcrumbLd = buildBreadcrumbLd([
      { name: product.name, url: path },
    ]);
  }

  return (
    <>
      {productLd ? <JsonLd data={productLd} /> : null}
      {breadcrumbLd ? <JsonLd data={breadcrumbLd} /> : null}
      <ProductClient
        params={{ id: product?.id ?? resolvedId ?? params.slug }}
        preorderMode={preorderMode}
        initialProduct={product}
      />
    </>
  );
}
