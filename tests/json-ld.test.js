const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { serializeJsonLd } = require('../lib/json-ld');

describe('JSON-LD serialization', () => {
  it('cannot close the script tag from a string value', () => {
    const out = serializeJsonLd({ description: 'a </script><script>alert(1)</script> b' });
    assert.equal(out.includes('<'), false);
    assert.equal(out.includes('>'), false);
    assert.equal(out.toLowerCase().includes('</script'), false);
  });

  it('escapes ampersands and line separators', () => {
    const out = serializeJsonLd({ name: 'salt & lime\u2028\u2029' });
    assert.equal(out.includes('&'), false);
    assert.equal(out.includes('\u2028'), false);
    assert.equal(out.includes('\u2029'), false);
  });

  it('parses back to the same data', () => {
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'luci ginger lemon',
      description: '<1g of sugar & ~35 cal </script>\u2028',
      offers: { price: '5.00' },
    };
    assert.deepEqual(JSON.parse(serializeJsonLd(data)), data);
  });
});
