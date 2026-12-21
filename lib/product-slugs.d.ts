export interface SlugSourceRow {
  id: string;
  name: string | null;
  created_at?: string | null;
}

export interface ProductSlugIndex {
  slugById: Map<string, string>;
  idBySlug: Map<string, string>;
}

export function isProductUuid(value: unknown): value is string;
export function slugifyProductName(name: string | null | undefined): string;
export function buildProductSlugIndex(rows: ReadonlyArray<SlugSourceRow>): ProductSlugIndex;
export function productPath(slug: string): string;
