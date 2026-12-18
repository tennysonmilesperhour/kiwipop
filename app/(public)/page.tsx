import type { Metadata } from 'next';
import { JsonLd } from '@/components/JsonLd';
import Landing from '@/components/landing/Landing';
import { flavorOffer, offerForProduct } from '@/lib/flavor-pages';
import { loadFundraiserSnapshot } from '@/lib/fundraiser';
import { loadLandingProducts } from '@/lib/landing-products';
import { HOME_META_DESCRIPTION } from '@/lib/product-seo';
import { buildProductItemListLd, type OfferProduct } from '@/lib/seo';
import { getPreorderOnlyMode } from '@/lib/settings';

export const metadata: Metadata = {
  description: HOME_META_DESCRIPTION,
};

// Revalidate every 60s instead of force-dynamic. Product data + the
// fundraiser snapshot don't change every request; a 60s ISR cache cuts
// TTFB / improves LCP without making the homepage feel stale.
export const revalidate = 60;

export default async function HomePage() {
  const [products, fundraiser, preorderMode] = await Promise.all([
    loadLandingProducts(),
    loadFundraiserSnapshot(),
    getPreorderOnlyMode(),
  ]);

  const seen = new Set<string>();
  const offers: OfferProduct[] = [];
  const push = (offer: OfferProduct) => {
    const key = offer.sku || offer.name;
    if (seen.has(key)) return;
    seen.add(key);
    offers.push(offer);
  };

  for (const flavor of products.flavors) {
    push(flavorOffer(flavor, flavor.product, preorderMode));
  }
  for (const pack of products.packs) {
    if (pack.size === 1) continue;
    push(
      offerForProduct({
        product: pack.product,
        name: `kiwi pop ${pack.label}`,
        description: `${pack.label} of kiwi pop lollipops.`,
        sku: pack.product?.sku ?? `KP-PACK-${pack.size}`,
        fallbackPriceCents: pack.priceCents,
        fallbackImageSku: 'KP-KIWI-KITTY',
        preorderMode,
      }),
    );
  }
  for (const tier of products.variety) {
    push(
      offerForProduct({
        product: tier.product,
        name: `kiwi pop ${tier.label}`,
        description: `${tier.label}: ${tier.size} pops, ${tier.perFlavor} of each flavor.`,
        sku: tier.sku,
        fallbackPriceCents: tier.priceCents,
        fallbackImageSku: 'KP-KIWI-KITTY',
        preorderMode,
      }),
    );
  }

  const productLd = buildProductItemListLd(offers);

  return (
    <>
      {productLd ? <JsonLd data={productLd} /> : null}
      <Landing products={products} fundraiser={fundraiser} preorderMode={preorderMode} />
    </>
  );
}
