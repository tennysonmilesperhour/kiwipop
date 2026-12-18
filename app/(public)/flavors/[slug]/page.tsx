import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { FlavorBuyBox, type BuyOption } from '@/components/flavors/FlavorBuyBox';
import { FLAVOR_IMG, PACKS } from '@/lib/flavors';
import {
  FLAVOR_PAGES,
  flavorForSlug,
  flavorOffer,
  flavorShareImagePath,
} from '@/lib/flavor-pages';
import { formatCentsToUSD } from '@/lib/format';
import { FDA_NOTICE, NUTRITION_PER_POP, WARNINGS, ingredientStatement } from '@/lib/labels';
import { loadFlavorPackProducts } from '@/lib/landing-products';
import { productPageTitle } from '@/lib/product-seo';
import { buildBreadcrumbLd, buildProductLd } from '@/lib/seo';
import { getPreorderOnlyMode } from '@/lib/settings';

interface FlavorPageProps {
  params: Promise<{ slug: string }>;
}

// Same cache window as the homepage, which shows the same prices.
export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return FLAVOR_PAGES.map(({ slug }) => ({ slug }));
}

async function loadFlavorPage(slug: string) {
  const flavor = flavorForSlug(slug);
  if (!flavor) return null;
  const [packs, preorderMode] = await Promise.all([
    loadFlavorPackProducts(flavor.sku),
    getPreorderOnlyMode(),
  ]);
  const offer = flavorOffer(flavor, packs[1], preorderMode);
  return { flavor, packs, preorderMode, offer };
}

export async function generateMetadata(props: FlavorPageProps): Promise<Metadata> {
  const { slug } = await props.params;
  const page = await loadFlavorPage(slug);
  if (!page) return {};
  const { flavor, offer } = page;
  const path = `/flavors/${slug}`;
  const { metadataTitle, socialTitle } = productPageTitle(flavor.name);
  const image = flavorShareImagePath(flavor.sku);
  const alt = `${flavor.name}, ${flavor.flavor}`;

  return {
    title: metadataTitle,
    description: offer.description,
    alternates: { canonical: path },
    openGraph: {
      title: socialTitle,
      description: offer.description,
      url: path,
      type: 'website',
      images: [{ url: image, width: 1200, height: 630, alt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description: offer.description,
      images: [image],
    },
  };
}

function nutritionValue(label: string): string | null {
  return NUTRITION_PER_POP.find((row) => row.label === label)?.value ?? null;
}

export default async function FlavorPage(props: FlavorPageProps) {
  const { slug } = await props.params;
  const page = await loadFlavorPage(slug);
  if (!page) notFound();
  const { flavor, packs, preorderMode, offer } = page;

  const heroImage = offer.image ?? FLAVOR_IMG[flavor.sku] ?? '/landing/img/kiwi-kitty-pop.webp';
  const options: BuyOption[] = PACKS.map((pack) => ({
    size: pack.size,
    label: pack.label,
    badge: pack.badge,
    product: packs[pack.size as 1 | 6 | 20] ?? null,
  }));
  const calories = nutritionValue('calories');
  const sugar = nutritionValue('total sugars');
  const ingredients = ingredientStatement(flavor);
  const allergen = WARNINGS[0];

  return (
    <>
      <JsonLd data={buildProductLd(offer)} />
      <JsonLd data={buildBreadcrumbLd([{ name: flavor.name, url: `/flavors/${slug}` }])} />
      <div className="page-container">
        <Link
          href="/#flavors"
          className="hero-tagline"
          style={{ color: 'var(--bone)', marginBottom: '1.5rem', display: 'inline-block' }}
        >
          ← all flavors
        </Link>

        <div className="product-detail">
          <div
            className="product-image-wrap"
            style={{
              background: `radial-gradient(circle at 35% 35%, rgba(255,255,255,0.15), ${flavor.color} 40%, color-mix(in srgb, ${flavor.color}, black 60%) 100%)`,
            }}
          >
            <Image src={heroImage} alt={`${flavor.name}, ${flavor.flavor}`} width={600} height={600} priority />
          </div>

          <div style={{ minWidth: 0 }}>
            <p className="product-eyebrow">{flavor.feeling}</p>
            <h1 style={{ marginBottom: 0 }}>{flavor.name}</h1>
            <p className="product-price">
              {formatCentsToUSD(offer.priceCents)}
              <span
                style={{
                  fontSize: '0.45em',
                  marginLeft: '0.6rem',
                  color: 'var(--bone)',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                }}
              >
                · single pop
              </span>
            </p>

            <p className="product-description">{offer.description}</p>

            <div className="card" style={{ marginTop: '1.5rem', background: 'var(--midnight)' }}>
              <div
                className="spec-grid"
                style={{ border: 'none', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}
              >
                <div className="spec-cell">
                  <div className="spec-label">flavor</div>
                  <div className="spec-value" style={{ fontSize: '1rem', color: flavor.color }}>
                    {flavor.flavor}
                  </div>
                </div>
                {calories ? (
                  <div className="spec-cell">
                    <div className="spec-label">calories</div>
                    <div className="spec-value" style={{ fontSize: '1rem' }}>{calories}</div>
                  </div>
                ) : null}
                {sugar ? (
                  <div className="spec-cell">
                    <div className="spec-label">sugar</div>
                    <div className="spec-value" style={{ fontSize: '1rem' }}>{sugar}</div>
                  </div>
                ) : null}
              </div>
            </div>

            <FlavorBuyBox
              flavorName={flavor.name}
              options={options}
              preorderMode={preorderMode}
              fallbackImage={heroImage}
            />
          </div>
        </div>

        <section className="card" style={{ marginTop: '3rem' }} aria-labelledby="ingredients-heading">
          <h2 id="ingredients-heading" className="stat-label" style={{ marginBottom: '1rem' }}>
            // ingredients
          </h2>
          <p style={{ fontFamily: 'var(--mono)', fontSize: 13, lineHeight: 1.7 }}>
            {ingredients.join(', ')}.
          </p>
          <p style={{ marginTop: '0.75rem', fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--bone)' }}>
            flavor ingredient: {flavor.adaptogen} ({flavor.direction})
          </p>
          {allergen ? (
            <p style={{ marginTop: '0.5rem', fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--magenta)' }}>
              allergen: {allergen.text}
            </p>
          ) : null}
        </section>

        <section className="card" style={{ marginTop: '1rem' }} aria-labelledby="nutrition-heading">
          <h2 id="nutrition-heading" className="stat-label" style={{ marginBottom: '1rem' }}>
            // approximate nutrition per pop
          </h2>
          <dl style={{ fontFamily: 'var(--mono)', fontSize: 13, lineHeight: 1.8 }}>
            {NUTRITION_PER_POP.map((row) => (
              <div
                key={row.label}
                style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: row.indent ? '1.25rem' : 0 }}
              >
                <dt>{row.label}</dt>
                <dd style={{ margin: 0 }}>{row.value}</dd>
              </div>
            ))}
          </dl>
          <p style={{ marginTop: '1rem', fontFamily: 'var(--mono)', fontSize: 12 }}>
            <Link href={`/labels/${slug}`}>full label, doses and safety warnings →</Link>
          </p>
        </section>

        <p
          style={{
            marginTop: '1.5rem',
            fontFamily: 'var(--mono)',
            fontSize: 11,
            color: 'var(--bone)',
            opacity: 0.8,
            lineHeight: 1.6,
          }}
        >
          {FDA_NOTICE}
        </p>
      </div>
    </>
  );
}
