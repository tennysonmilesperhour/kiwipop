import 'server-only';
import { cache } from 'react';
import { supabaseAdmin } from './supabase-admin';
import { buildProductSlugIndex, type ProductSlugIndex } from './product-slugs';

/**
 * Slug index over every product row, including retired ones, so a slug
 * never moves because another product was retired. Deduplicated per request.
 * Empty when the database is unreachable.
 */
export const loadProductSlugIndex = cache(async (): Promise<ProductSlugIndex> => {
  try {
    const { data } = await supabaseAdmin.from('products').select('id, name, created_at');
    return buildProductSlugIndex(
      (data as Array<{ id: string; name: string | null; created_at: string | null }> | null) ?? [],
    );
  } catch {
    return buildProductSlugIndex([]);
  }
});
