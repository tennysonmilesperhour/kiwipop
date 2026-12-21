import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { fetchProductRowsRest } from '@/lib/product-slug-rest';
import { buildProductSlugIndex, isProductUuid, productPath } from '@/lib/product-slugs';

const ADMIN_PATH_PREFIX = '/admin';

const LEGACY_PRODUCT_PATH = /^\/products\/([^/]+)\/?$/;

/**
 * /products/<uuid> is the old URL. Answer it with a real 308 to the slug
 * before any page renders (a page-level redirect cannot send a 308 once the
 * loading shell has streamed). Null when the path is not a legacy product
 * URL or the product list is unavailable; the page then redirects itself.
 */
async function legacyProductRedirect(request: NextRequest): Promise<NextResponse | null> {
  const match = LEGACY_PRODUCT_PATH.exec(request.nextUrl.pathname);
  if (!match || !isProductUuid(match[1])) return null;
  const rows = await fetchProductRowsRest({ cache: 'no-store' });
  if (!rows) return null;
  const slug = buildProductSlugIndex(rows).slugById.get(match[1].toLowerCase());
  if (!slug) return null;
  const target = request.nextUrl.clone();
  target.pathname = productPath(slug);
  return NextResponse.redirect(target, 308);
}

export async function proxy(request: NextRequest) {
  const legacy = await legacyProductRedirect(request);
  if (legacy) return legacy;

  const response = NextResponse.next({
    request: { headers: request.headers },
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        request.cookies.set({ name, value, ...options });
        response.cookies.set({ name, value, ...options });
      },
      remove(name: string, options: CookieOptions) {
        request.cookies.set({ name, value: '', ...options });
        response.cookies.set({ name, value: '', ...options });
      },
    },
  });

  // Refresh the session if it's about to expire.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith(ADMIN_PATH_PREFIX)) {
    if (!user) {
      const redirectUrl = new URL('/auth/signin', request.url);
      redirectUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(redirectUrl);
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.role !== 'admin') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Run on all routes except static assets and image optimization, so
     * Supabase auth cookies stay refreshed on every request.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)',
  ],
};
