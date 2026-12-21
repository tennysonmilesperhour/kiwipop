export interface SlugRestRow {
  id: string;
  name: string;
  sku: string | null;
  created_at: string;
}

/**
 * Every product's id, name, sku and created_at through the public REST
 * endpoint (products are readable by anon). Used where the Supabase SDK is
 * too heavy: the sitemap and the proxy redirect. Null when unavailable.
 */
export async function fetchProductRowsRest(
  init?: RequestInit & { next?: { revalidate: number } },
): Promise<SlugRestRow[] | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey || !supabaseUrl.startsWith('http')) return null;
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/products?select=id,name,sku,created_at`, {
      ...init,
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    if (!response.ok) return null;
    return (await response.json()) as SlugRestRow[];
  } catch {
    return null;
  }
}
