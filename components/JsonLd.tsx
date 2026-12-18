import { serializeJsonLd } from '@/lib/json-ld';

/**
 * Shared JSON-LD wrapper. Renders a <script type="application/ld+json">
 * tag with the given data. Use one per page-level structured-data block
 * (Organization, WebSite, Product, FAQPage, BreadcrumbList, etc.).
 *
 * Server component by default. Never include user-specific data here.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // serializeJsonLd escapes <, > and & so a product name or description
      // from the database cannot close the script tag.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
