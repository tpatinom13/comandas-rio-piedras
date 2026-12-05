const assert = require('node:assert/strict');
const L = require('../logic.js');

const legacy = L.normalizeOrder({
  id: 'legacy_001', customer: 'Ana', date: '2026-12-01', time: '18:00',
  items: [{ name: 'Hamburguesa en combo', price: 23000, qty: 2 }],
  deliveryName: 'Domicilio en Conurbano', deliveryFee: 2000,
  paymentMethod: 'mixed', cashAmount: 10000, dispatched: true, fromStore: true
});
assert.equal(legacy.status, 'delivered');
assert.equal(legacy.deliveryBreakdown.conurbano, 1);
assert.equal(L.totalOrder(legacy), 48000);
assert.equal(L.paymentOf(legacy).cash, 10000);
assert.equal(L.paymentOf(legacy).transfer, 38000);

const multi = L.normalizeOrder({
  id: 'new_001', customer: 'Mesa 2', date: '2026-12-05',
  items: [{ name: 'Arepa en combo', price: 23000, qty: 1 }, { name: 'Hamburguesa en combo', price: 23000, qty: 1 }],
  deliveryBreakdown: { rioPiedras: 2, conurbano: 1, afueras: 1 },
  paymentMethod: 'cash'
});
assert.equal(multi.deliveryFee, 10000);
assert.equal(L.totalOrder(multi), 56000);
const summary = L.summarizeOrders([legacy, multi]);
assert.equal(summary.orders, 2);
assert.equal(summary.deliveries, 12000);
assert.equal(summary.total, 104000);
assert.equal(summary.zones.rioPiedras.qty, 2);
assert.equal(summary.zones.conurbano.qty, 2);
assert.equal(summary.zones.afueras.qty, 1);
assert.equal(summary.combos.hamburger, 3);
assert.equal(summary.combos.arepa, 1);
assert.equal(summary.combos.total, 4);
assert.equal(summary.combos.sodaCost, 14000);
assert.equal(summary.combos.remainingAfterSoda, 78000);
assert.equal(summary.storeSales, 48000);
assert.equal(summary.storePending, 48000);

const cancelled = L.normalizeOrder({ ...multi, id: 'cancel_001', cancelled: true });
assert.equal(L.summarizeOrders([cancelled]).orders, 0);

const local = L.normalizeOrder({ id: 'same_001', customer: 'Local', items: [{ name: 'Arepa', price: 16000, qty: 1 }], rev: 2, syncedRev: 1, serverRev: 2 });
const remote = L.normalizeOrder({ id: 'same_001', customer: 'Drive', items: [{ name: 'Arepa', price: 16000, qty: 2 }], rev: 3, syncedRev: 3, serverRev: 3 });
const merged = L.mergeOrderLists([local], [remote]);
assert.equal(merged.orders[0].customer, 'Local');
assert.equal(merged.conflicts.length, 1);

const cleanLocal = L.normalizeOrder({ ...local, syncedRev: 2 });
const mergedClean = L.mergeOrderLists([cleanLocal], [remote]);
assert.equal(mergedClean.orders[0].customer, 'Drive');
assert.equal(mergedClean.conflicts.length, 0);
const identicalRemote = L.normalizeOrder({ ...local, serverRev: 3, syncedRev: 2 });
const mergedIdentical = L.mergeOrderLists([local], [identicalRemote]);
assert.equal(mergedIdentical.orders[0].serverRev, 3);
assert.equal(mergedIdentical.conflicts.length, 0);


const correctedLegacyNames = L.normalizeOrder({
  id: 'legacy_names', items: [
    { name: 'Salchiplonganiza', price: 25000, qty: 1 },
    { name: 'Salchipapa', price: 17000, qty: 1 }
  ]
});
assert.deepEqual(correctedLegacyNames.items.map(item => item.name), ['Salchilonganiza', 'Salchipapa sencilla']);

const legacyFee = L.normalizeOrder({ id: 'legacy_fee_1', customer: 'Cliente', items: [{ name: 'Arepa', price: 16000, qty: 1 }], deliveryName: 'Zona antigua', deliveryFee: 3000 });
assert.equal(legacyFee.deliveryBreakdown.legacyFee, 3000);
assert.equal(L.totalOrder(legacyFee), 19000);
assert.equal(L.summarizeOrders([legacyFee]).zones.legacyFee.total, 3000);

const renamedCombo = L.normalizeOrder({ id: 'combo_custom_1', items: [{ name: 'Combo especial renombrado', comboType: 'hamburguesa', price: 24000, qty: 2 }] });
assert.equal(L.comboCounts([renamedCombo]).hamburger, 2);
assert.equal(L.comboCounts([renamedCombo]).remainingAfterSoda, 41000);

console.log('OK: pruebas de lógica, contabilidad, migración y conflictos superadas.');
