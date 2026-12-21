import 'server-only';
import { supabaseAdmin } from './supabase-admin';
import { loadProductSlugIndex } from './product-slug-index';
import {
  FLAVORS,
  PACK_SKUS_BY_FLAVOR,
  PACKS,
  VARIETY_TIERS,
  type FlavorBrandInfo,
  type PackTier,
  type VarietyTier,
} from './flavors';

export interface ProductRow {
  id: string;
  /** Readable URL segment: /products/<slug>. Null when the slug index could not load. */
  slug: string | null;
  sku: string;
  name: string;
  price_cents: number;
  preorder_only: boolean;
  preorder_deadline: string | null;
  in_stock: number;
  image_url: string | null;
  description: string | null;
}

type RowWithoutSlug = Omit<ProductRow, 'slug'>;

/** Adds each row's public URL slug. */
async function withSlugs(rows: RowWithoutSlug[]): Promise<ProductRow[]> {
  const { slugById } = await loadProductSlugIndex();
  return rows.map((row) => ({ ...row, slug: slugById.get(row.id) ?? null }));
}

export interface LandingFlavor extends FlavorBrandInfo {
  product: ProductRow | null;
}

export interface LandingPack extends PackTier {
  product: ProductRow | null;
}

export interface LandingVariety extends VarietyTier {
  product: ProductRow | null;
}

export interface LandingProducts {
  flavors: LandingFlavor[];
  packs: LandingPack[];
  variety: LandingVariety[];
  donation: ProductRow | null;
  varietyHalfOff: ProductRow | null;
}

const PACK_SKU_BY_SIZE: Record<number, string> = {
  1: 'KP-KIWI-KITTY',
  6: 'KP-PACK-6',
  20: 'KP-PACK-20',
};

const FUNDRAISER_SKUS = {
  donation: 'KP-DONATION-1USD',
  varietyHalfOff: 'KP-VARIETY-PREORDER-HALF',
};

const ALL_SKUS = [
  ...FLAVORS.map((f) => f.sku),
  'KP-PACK-6',
  'KP-PACK-20',
  ...VARIETY_TIERS.map((v) => v.sku),
  FUNDRAISER_SKUS.donation,
  FUNDRAISER_SKUS.varietyHalfOff,
];

/**
 * Loads every product the landing page needs in one round trip and resolves
 * each flavor / pack / fundraiser tier to its DB row by SKU. Returns nulls
 * for any SKU the DB hasn't been seeded with so the UI can downgrade
 * gracefully (e.g., add-to-cart button becomes a notify-me link).
 */
export async function loadLandingProducts(): Promise<LandingProducts> {
  let bySku = new Map<string, ProductRow>();

  try {
    const { data } = await supabaseAdmin
      .from('products')
      .select('id, sku, name, price_cents, preorder_only, preorder_deadline, in_stock, image_url, description')
      .in('sku', ALL_SKUS);

    if (data) {
      const rows = await withSlugs(data as RowWithoutSlug[]);
      bySku = new Map(
        rows.filter((row) => Boolean(row.sku)).map((row) => [row.sku, row]),
      );
    }
  } catch {
    // fall through to empty map; the UI handles missing rows
  }

  const flavors: LandingFlavor[] = FLAVORS.map((flavor) => ({
    ...flavor,
    product: bySku.get(flavor.sku) ?? null,
  }));

  const packs: LandingPack[] = PACKS.map((pack) => ({
    ...pack,
    product: bySku.get(PACK_SKU_BY_SIZE[pack.size] ?? '') ?? null,
  }));

  const variety: LandingVariety[] = VARIETY_TIERS.map((tier) => ({
    ...tier,
    product: bySku.get(tier.sku) ?? null,
  }));

  return {
    flavors,
    packs,
    variety,
    donation: bySku.get(FUNDRAISER_SKUS.donation) ?? null,
    varietyHalfOff: bySku.get(FUNDRAISER_SKUS.varietyHalfOff) ?? null,
  };
}

export interface FlavorPackProducts {
  1: ProductRow | null;
  6: ProductRow | null;
  20: ProductRow | null;
}

/**
 * The single, 6-pack and 20-pack rows for one flavor, for /flavors/<slug>.
 * Same columns and the same "null when not seeded" rule as
 * loadLandingProducts.
 */
export async function loadFlavorPackProducts(flavorSku: string): Promise<FlavorPackProducts> {
  const skus = PACK_SKUS_BY_FLAVOR[flavorSku] ?? { 1: flavorSku, 6: '', 20: '' };
  let bySku = new Map<string, ProductRow>();

  try {
    const { data } = await supabaseAdmin
      .from('products')
      .select('id, sku, name, price_cents, preorder_only, preorder_deadline, in_stock, image_url, description')
      .in('sku', [skus[1], skus[6], skus[20]].filter(Boolean));

    if (data) {
      const rows = await withSlugs(data as RowWithoutSlug[]);
      bySku = new Map(
        rows.filter((row) => Boolean(row.sku)).map((row) => [row.sku, row]),
      );
    }
  } catch {
    // fall through to nulls; the page shows the flavor without a buy button
  }

  return {
    1: bySku.get(skus[1]) ?? null,
    6: bySku.get(skus[6]) ?? null,
    20: bySku.get(skus[20]) ?? null,
  };
}
