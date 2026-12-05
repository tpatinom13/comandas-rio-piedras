const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const mapping = html.match(/const PRODUCT_ICON_FILES=Object\.freeze\((\{[\s\S]*?\})\);/);
assert.ok(mapping, 'Missing visual product icon map');
const entries = [...mapping[1].matchAll(/['"]([^'"]+)['"]:'([^'"]+\.svg)'/g)];
const map = Object.fromEntries(entries.map(([, id, file]) => [id, file]));
const expectedIds = [...Array.from({ length: 11 }, (_, i) => `v2p${i}`), ...Array.from({ length: 6 }, (_, i) => `add${i}`)];
assert.deepEqual(Object.keys(map).sort(), expectedIds.sort(), 'Every standard product and addition must have its own icon');
for (const file of Object.values(map).concat('otro-producto.svg')) {
  const full = path.join(root, 'assets', 'icons', file);
  assert.ok(fs.existsSync(full), `Missing icon asset: ${file}`);
  const svg = fs.readFileSync(full, 'utf8');
  assert.match(svg, /^<svg\b/, `Invalid SVG start: ${file}`);
  assert.match(svg, /<\/svg>$/, `Invalid SVG end: ${file}`);
  assert.ok(sw.includes(`'./assets/icons/${file}'`), `Service worker does not precache ${file}`);
}
assert.ok(html.includes('--brand-yellow:#F5CE45'), 'Brand yellow must match the mascot sample');
assert.ok(!html.includes('linear-gradient') && !html.includes('radial-gradient'), 'Visual stylesheet must not use gradients');
console.log(`OK: ${Object.keys(map).length} product/addition icons, SVG assets, brand palette and offline cache.`);
