/**
 * Readable product URLs: /products/<slug> instead of /products/<uuid>.
 *
 * Slugs are computed from the product name, never stored. Product ids stay
 * the identity everywhere else (cart, checkout, Stripe metadata, orders);
 * only the public URL uses the slug.
 *
 * Stability: a slug changes only when the product is renamed. Duplicate
 * names are resolved by creation order: the oldest product keeps the plain
 * slug, later ones get the first characters of their id appended.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SLUG_LENGTH = 80;

/** @param {unknown} value */
function isProductUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * Lowercase, hyphen-separated, ASCII-only slug for a product name.
 * @param {string | null | undefined} name
 * @returns {string}
 */
function slugifyProductName(name) {
  const slug = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
  return slug || 'product';
}

/**
 * Unique slug for every product row.
 * @param {ReadonlyArray<{ id: string, name: string | null, created_at?: string | null }>} rows
 * @returns {{ slugById: Map<string, string>, idBySlug: Map<string, string> }}
 */
function buildProductSlugIndex(rows) {
  const ordered = [...rows].sort((a, b) => {
    const left = String(a.created_at ?? '');
    const right = String(b.created_at ?? '');
    if (left !== right) return left < right ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const slugById = new Map();
  const idBySlug = new Map();
  for (const row of ordered) {
    const base = slugifyProductName(row.name);
    let slug = base;
    if (idBySlug.has(slug)) {
      const compact = row.id.replace(/-/g, '');
      for (let length = 6; length <= compact.length; length += 2) {
        slug = `${base}-${compact.slice(0, length)}`;
        if (!idBySlug.has(slug)) break;
      }
    }
    slugById.set(row.id, slug);
    idBySlug.set(slug, row.id);
  }
  return { slugById, idBySlug };
}

/**
 * Public path for a product.
 * @param {string} slug
 */
function productPath(slug) {
  return `/products/${slug}`;
}

module.exports = { isProductUuid, slugifyProductName, buildProductSlugIndex, productPath };
