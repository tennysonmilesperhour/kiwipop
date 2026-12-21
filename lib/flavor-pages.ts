/**
 * One public page per flavor at /flavors/<slug>. The slug is the same one
 * /labels/<slug> and the on-pop QR codes use (lib/labels.ts), so a flavor
 * has a single URL name everywhere.
 *
 * The Product + Offer facts for a flavor are built here once and used by
 * both the homepage ItemList and the flavor page, so the two cannot drift.
 */
import {
  FLAVORS,
  FLAVORS_BY_SKU,
  FLAVOR_SKU_FOR,
  imageForProduct,
  type FlavorBrandInfo,
} from './flavors';
import { FLAVOR_SKU_BY_SLUG, FLAVOR_SLUG_BY_SKU } from './labels';
import type { OfferProduct } from './seo';
import { isRetiredSku } from './retired';
import { SHARE_IMAGE_PATH } from './seo';

/** Price used in structured data when a flavor has no product row yet. */
export const FALLBACK_SINGLE_PRICE_CENTS = 500;

/** /flavors/<slug> for a flavor SKU, or null when the SKU has no page. */
export function flavorPath(sku: string | null | undefined): string | null {
  if (!sku || isRetiredSku(sku)) return null;
  const slug = FLAVOR_SLUG_BY_SKU[sku];
  return slug ? `/flavors/${slug}` : null;
}

/** Every flavor that has a page, in canonical FLAVORS order. */
export const FLAVOR_PAGES: ReadonlyArray<{ slug: string; flavor: FlavorBrandInfo }> =
  FLAVORS.filter((flavor) => flavorPath(flavor.sku)).map((flavor) => ({
    slug: FLAVOR_SLUG_BY_SKU[flavor.sku],
    flavor,
  }));

/** The flavor a slug names, or null. */
export function flavorForSlug(slug: string): FlavorBrandInfo | null {
  const sku = FLAVOR_SKU_BY_SLUG[slug];
  if (!sku || !flavorPath(sku)) return null;
  return FLAVORS_BY_SKU[sku] ?? null;
}

/**
 * 1200x630 share card for a flavor page. Built from the flavor's product
 * photo by scripts/build-flavor-share-images.mjs and committed under
 * public/og/flavors.
 */
export function flavorShareImagePath(sku: string): string {
  return `/og/flavors/${sku.toLowerCase()}.png`;
}

/**
 * Share image for any product page. A flavor's single pop and its packs
 * (6-pack, party pack) use that flavor's 1200x630 card. Products with no
 * single flavor (variety packs, merch, donations) use the brand card.
 * Both are 1200x630, so width and height are fixed.
 */
export function productShareImage(
  sku: string | null | undefined,
  productName: string,
): { url: string; width: number; height: number; alt: string } {
  const flavorSku = sku ? (FLAVOR_SKU_FOR[sku] ?? sku) : null;
  const flavor = flavorSku ? FLAVORS_BY_SKU[flavorSku] : undefined;
  if (flavor && flavorPath(flavor.sku)) {
    return {
      url: flavorShareImagePath(flavor.sku),
      width: 1200,
      height: 630,
      alt: `${productName}, ${flavor.flavor}`,
    };
  }
  return { url: SHARE_IMAGE_PATH, width: 1200, height: 630, alt: `${productName}, kiwi pop` };
}

/** The product row fields an offer needs. Matches landing-products ProductRow. */
export interface OfferSourceRow {
  id: string;
  slug?: string | null;
  sku: string;
  name: string;
  price_cents: number;
  preorder_only: boolean;
  in_stock: number;
  image_url: string | null;
  description: string | null;
}

/**
 * Offer facts for one product, from its database row when there is one and
 * from the canonical copy otherwise. A missing row still describes a
 * preorder: the shop sells ahead of stock.
 */
export function offerForProduct(input: {
  product: OfferSourceRow | null;
  name: string;
  description: string;
  sku: string;
  fallbackPriceCents: number;
  fallbackImageSku?: string;
  preorderMode: boolean;
  path?: string;
}): OfferProduct {
  const { product, preorderMode } = input;
  const sku = product?.sku || input.sku;
  return {
    name: product?.name || input.name,
    description: product?.description?.trim() || input.description,
    sku,
    image:
      imageForProduct(sku, product?.image_url) ??
      (input.fallbackImageSku ? imageForProduct(input.fallbackImageSku, null) : null),
    priceCents: product?.price_cents ?? input.fallbackPriceCents,
    path: input.path ?? (product ? `/products/${product.slug ?? product.id}` : '/#shop'),
    preorder: preorderMode || product?.preorder_only === true || !product,
    inStock: (product?.in_stock ?? 0) > 0,
  };
}

/** Offer for a flavor's single pop. Its URL is the flavor page. */
export function flavorOffer(
  flavor: FlavorBrandInfo,
  product: OfferSourceRow | null,
  preorderMode: boolean,
): OfferProduct {
  return offerForProduct({
    product,
    name: flavor.name,
    description: flavor.description,
    sku: flavor.sku,
    fallbackPriceCents: FALLBACK_SINGLE_PRICE_CENTS,
    preorderMode,
    path: flavorPath(flavor.sku) ?? undefined,
  });
}
