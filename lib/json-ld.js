/**
 * Serialize structured data for a <script type="application/ld+json"> tag.
 *
 * JSON.stringify alone is not safe inside HTML: a string value holding
 * "</script>" ends the tag early, and U+2028 / U+2029 break some parsers.
 * Product names and descriptions come from the database, so every JSON-LD
 * block goes through this. The escapes are valid JSON, so the parsed data
 * is unchanged.
 *
 * @param {unknown} data
 * @returns {string}
 */
function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

module.exports = { serializeJsonLd };
