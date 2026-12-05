const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
const refs = new Set([...html.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]));
const missing = [...refs].filter(id => !ids.has(id));
assert.deepEqual(missing, [], `DOM references without matching IDs: ${missing.join(', ')}`);
for (const file of ['logic.js','Code.gs','sw.js','manifest.webmanifest','mascota-rio-piedras.jpg']) {
  assert.ok(fs.existsSync(path.join(root, file)), `Missing project file: ${file}`);
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.name, 'Tienda Mixta Río Piedras - Comandas');
for (const text of ['Río Piedras $1.000','Conurbano $2.000','Afueras $6.000','Preparando','Entregado','Sincronizar ahora','Aguacate','Maíz','Brasa ahumada','Búfalo','Salchilonganiza','Salchipapa sencilla','Pedidos activos','Papelera','Recuperar pedido','data-set-status','data-delivered-toggle','statusBeforeDelivered',"['Adición de salchicha','Adiciones',6000]"]) {
  assert.ok(html.includes(text), `Expected UI text not found: ${text}`);
}
console.log(`OK: estructura HTML, ${ids.size} IDs, referencias DOM y archivos de publicación.`);
