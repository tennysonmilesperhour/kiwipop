const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const {
  isProductUuid,
  slugifyProductName,
  buildProductSlugIndex,
  productPath,
} = require('../lib/product-slugs');

describe('product slugs', () => {
  it('slugifies names to lowercase hyphenated ascii', () => {
    assert.equal(slugifyProductName('Mary Caramel Apple Cinn · 6-pack'), 'mary-caramel-apple-cinn-6-pack');
    assert.equal(slugifyProductName('Variety Pack · 20 (5 of each)'), 'variety-pack-20-5-of-each');
    assert.equal(slugifyProductName('Kiwi Pop · Party Pack (20)'), 'kiwi-pop-party-pack-20');
    assert.equal(slugifyProductName('Café & Cream'), 'cafe-and-cream');
    assert.equal(slugifyProductName('  --  '), 'product');
    assert.equal(slugifyProductName(null), 'product');
    assert.ok(slugifyProductName('x'.repeat(200)).length <= 80);
  });

  it('recognises uuids only', () => {
    assert.equal(isProductUuid('0dfed62e-cee1-4554-8c85-eee3be864032'), true);
    assert.equal(isProductUuid('kiwi-pop-6-pack'), false);
    assert.equal(isProductUuid(undefined), false);
  });

  it('gives every row a unique slug, oldest keeps the plain one', () => {
    const rows = [
      { id: 'bbbbbbbb-0000-4000-8000-000000000002', name: 'Twin', created_at: '2026-05-02' },
      { id: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Twin', created_at: '2026-05-01' },
      { id: 'cccccccc-0000-4000-8000-000000000003', name: 'twin', created_at: '2026-05-03' },
      { id: 'dddddddd-0000-4000-8000-000000000004', name: 'Solo', created_at: '2026-05-04' },
    ];
    const { slugById, idBySlug } = buildProductSlugIndex(rows);
    assert.equal(slugById.get(rows[1].id), 'twin');
    assert.equal(slugById.get(rows[0].id), 'twin-bbbbbb');
    assert.equal(slugById.get(rows[2].id), 'twin-cccccc');
    assert.equal(slugById.get(rows[3].id), 'solo');
    assert.equal(new Set(slugById.values()).size, rows.length);
    assert.equal(idBySlug.get('twin'), rows[1].id);
  });

  it('is independent of input order', () => {
    const rows = [
      { id: 'bbbbbbbb-0000-4000-8000-000000000002', name: 'Twin', created_at: '2026-05-02' },
      { id: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Twin', created_at: '2026-05-01' },
    ];
    const a = buildProductSlugIndex(rows).slugById;
    const b = buildProductSlugIndex([...rows].reverse()).slugById;
    for (const row of rows) assert.equal(a.get(row.id), b.get(row.id));
  });

  it('builds the public path', () => {
    assert.equal(productPath('kiwi-pop-6-pack'), '/products/kiwi-pop-6-pack');
  });
});
