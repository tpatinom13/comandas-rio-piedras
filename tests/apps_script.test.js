const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class MockRange {
  constructor(sheet, row, col, rows = 1, cols = 1) { Object.assign(this, { sheet, row, col, rows, cols }); }
  getValues() {
    const out = [];
    for (let r = 0; r < this.rows; r++) {
      const line = this.sheet.rows[this.row - 1 + r] || [];
      out.push(Array.from({ length: this.cols }, (_, c) => line[this.col - 1 + c] ?? ''));
    }
    return out;
  }
  getDisplayValues() { return this.getValues().map(row => row.map(v => String(v))); }
  getValue() { return this.getValues()[0][0]; }
  setValue(value) { this.sheet.ensure(this.row, this.col); this.sheet.rows[this.row - 1][this.col - 1] = value; return this; }
  setValues(values) { values.forEach((line, r) => line.forEach((v, c) => { this.sheet.ensure(this.row + r, this.col + c); this.sheet.rows[this.row + r - 1][this.col + c - 1] = v; })); return this; }
  createTextFinder(value) {
    const self = this;
    return { matchEntireCell() { return this; }, findNext() {
      for (let r = self.row - 1; r < self.row - 1 + self.rows; r++) {
        if (String(self.sheet.rows[r]?.[self.col - 1] ?? '') === String(value)) return { getRow: () => r + 1 };
      }
      return null;
    } };
  }
}
class MockSheet {
  constructor() { this.rows = []; }
  ensure(row, col) { while (this.rows.length < row) this.rows.push([]); while (this.rows[row - 1].length < col) this.rows[row - 1].push(''); }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return Math.max(0, ...this.rows.map(r => r.length)); }
  getRange(r, c, nr = 1, nc = 1) { return new MockRange(this, r, c, nr, nc); }
  setFrozenRows() {}
}
const sheet = new MockSheet();
const sandbox = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: key => key === 'CLAVE_PRIVADA' ? 'clave_privada_pruebas_de_mas_de_20_caracteres' : null }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: {
    MimeType: { JSON: 'application/json', JAVASCRIPT: 'text/javascript' },
    createTextOutput(content) { return { content, setMimeType() { return this; } }; }
  },
  console
};
vm.runInNewContext(fs.readFileSync(require.resolve('../Code.gs'), 'utf8'), sandbox);
sandbox.configurar();
assert.equal(sheet.rows[0][19], 'Pedido JSON');
assert.equal(sheet.rows[0][20], 'Revisión central');
const legacyRow = [
  'old_order_123', '2026-12-01', '18:10', 'Cliente antiguo', '1 × Arepa',
  JSON.stringify([{ name: 'Arepa', qty: 1, price: 16000 }]), 16000,
  'Domicilio en Conurbano', 2000, 18000, 'Sin ajo', 'Ya salió', false, 4,
  new Date('2026-12-01T23:10:00Z'), 'cash', 18000, 0, 'Tienda', '', '', ''
];
const migrated = sandbox.readOrderFromRow_(legacyRow);
assert.equal(migrated.id, 'old_order_123');
assert.equal(migrated.status, 'delivered');
assert.equal(migrated.deliveryBreakdown.conurbano, 1);
assert.equal(migrated.fromStore, true);
assert.equal(migrated.serverRev, 0);

const key = 'clave_privada_pruebas_de_mas_de_20_caracteres';
const order = {
  id: 'pedido_12345', date: '2026-12-05', time: '19:30', customer: 'Mesa 4',
  items: [{ id: 'v2p2', name: 'Hamburguesa en combo', qty: 2, price: 23000, comboType: 'hamburguesa' }],
  deliveryBreakdown: { rioPiedras: 1, conurbano: 2, afueras: 0, legacyFee: 0 },
  deliveryFee: 5000, deliveryName: 'Río Piedras × 1, Conurbano × 2', notes: 'Sin cebolla', sauces: ['Ajo'],
  paymentMethod: 'mixed', cashAmount: 10000, transferAmount: 51000,
  fromStore: true, storeSettled: false, cancelled: false, status: 'pending', rev: 1,
  serverRev: 0, syncedRev: 0
};
const post = payload => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(payload) } }).content);
const first = post({ key, deviceId: 'device_test_12345', baseServerRev: 0, order });
assert.equal(first.ok, true);
assert.equal(first.serverRev, 1);
assert.equal(sheet.getLastRow(), 2);

const status = sandbox.doGet({ parameter: { action: 'status', key, id: order.id, prefix: 'callbackTest' } }).content;
assert.match(status, /^callbackTest\(/);
assert.equal(JSON.parse(status.slice('callbackTest('.length, -2)).serverRev, 1);

const updated = { ...order, customer: 'Mesa 4 editada', rev: 2, notes: 'Sin tomate' };
const second = post({ key, deviceId: 'device_test_12345', baseServerRev: 1, order: updated });
assert.equal(second.ok, true);
assert.equal(second.serverRev, 2);
assert.equal(sheet.getLastRow(), 2, 'editar debe actualizar la misma fila');

const conflict = post({ key, deviceId: 'device_other_12345', baseServerRev: 1, order: { ...updated, customer: 'Versión vieja' } });
assert.equal(conflict.ok, false);
assert.equal(conflict.conflict, true);
assert.equal(conflict.serverRev, 2);

const list = sandbox.doGet({ parameter: { action: 'list', key, prefix: 'listCallback' } }).content;
const listed = JSON.parse(list.slice('listCallback('.length, -2));
assert.equal(listed.ok, true);
assert.equal(listed.orders.length, 1);
assert.equal(listed.orders[0].customer, 'Mesa 4 editada');
assert.equal(listed.orders[0].serverRev, 2);
assert.equal(listed.orders[0].items[0].comboType, 'hamburguesa');

console.log('OK: Apps Script guarda, edita sin duplicar, lista y detecta conflictos.');
