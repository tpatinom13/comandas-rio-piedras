/**
 * Tienda Mixta Río Piedras
 * Instalar desde Extensiones > Apps Script de la hoja privada de Google Sheets.
 * Mantiene las 19 columnas originales y añade las columnas técnicas nuevas al final.
 */
const HOJA = 'Pedidos';
const COLUMNAS = [
  'ID','Fecha','Hora','Cliente','Productos y adiciones','Detalle JSON',
  'Subtotal productos','Domicilio','Tarifa domicilio','Total','Notas','Estado',
  'Anulado','Revisión','Actualizado en Drive','Método de pago','Efectivo',
  'Transferencia','Origen del pedido','Pedido JSON','Revisión central','Último dispositivo'
];

function configurar() {
  const clave = PropertiesService.getScriptProperties().getProperty('CLAVE_PRIVADA');
  if (!clave || clave.length < 20) {
    throw new Error('Define CLAVE_PRIVADA, mínimo 20 caracteres, en Configuración del proyecto > Propiedades del script.');
  }
  getSheet_();
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Este script debe crearse desde la hoja de cálculo privada del negocio.');
  let sh = ss.getSheetByName(HOJA);
  if (!sh) sh = ss.insertSheet(HOJA);
  const currentLastColumn = Math.max(sh.getLastColumn(), COLUMNAS.length);
  const current = sh.getRange(1, 1, 1, currentLastColumn).getValues()[0];
  COLUMNAS.forEach((name, index) => {
    if (!current[index]) sh.getRange(1, index + 1).setValue(name);
  });
  sh.setFrozenRows(1);
  return sh;
}

function autorizado_(key) {
  const secret = PropertiesService.getScriptProperties().getProperty('CLAVE_PRIVADA');
  return Boolean(secret && secret.length >= 20 && String(key || '') === secret);
}

function jsonOutput_(callback, payload) {
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  if (callback) {
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function plain_(value) {
  const text = String(value === null || value === undefined ? '' : value);
  // Evita que Sheets interprete datos escritos por clientes como fórmulas.
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function validOrder_(order) {
  if (!order || typeof order !== 'object') return false;
  if (!/^[\w-]{5,100}$/.test(String(order.id || ''))) return false;
  if (!Array.isArray(order.items) || order.items.length > 200) return false;
  if (!String(order.customer || '').trim() || String(order.customer).length > 90) return false;
  return order.items.every(item => item && String(item.name || '').length <= 100 &&
    Number.isSafeInteger(Number(item.qty)) && Number(item.qty) >= 1 && Number(item.qty) <= 999 &&
    Number.isSafeInteger(Number(item.price)) && Number(item.price) >= 0);
}

function readOrderFromRow_(row) {
  // row es un arreglo de columnas A:V (índices base cero).
  let order = null;
  if (row[19]) {
    try { order = JSON.parse(String(row[19])); } catch (error) { order = null; }
  }
  if (!order) {
    let items = [];
    try { items = JSON.parse(String(row[5] || '[]')); } catch (error) { items = []; }
    const fee = Math.max(0, Number(row[8]) || 0);
    const deliveryName = String(row[7] || '');
    const lower = deliveryName.toLocaleLowerCase('es');
    let deliveryBreakdown = { rioPiedras: 0, conurbano: 0, afueras: 0, legacyFee: 0 };
    if (fee === 1000 || lower.includes('río piedras') || lower.includes('rio piedras')) deliveryBreakdown.rioPiedras = 1;
    else if (fee === 2000 || lower.includes('conurbano')) deliveryBreakdown.conurbano = 1;
    else if (fee === 6000 || lower.includes('afueras')) deliveryBreakdown.afueras = 1;
    else deliveryBreakdown.legacyFee = fee;
    const state = String(row[11] || '');
    order = {
      id: String(row[0] || ''), date: String(row[1] || ''), time: String(row[2] || ''),
      customer: String(row[3] || 'Sin nombre'), items, notes: String(row[10] || ''),
      deliveryName, deliveryBreakdown, deliveryFee: fee,
      cancelled: Boolean(row[12]) || state === 'Anulado',
      status: state === 'Ya salió' || state === 'Entregado' ? 'delivered' : state === 'Preparando' ? 'preparing' : 'pending',
      dispatched: state === 'Ya salió' || state === 'Entregado',
      rev: Math.max(1, Number(row[13]) || 1), serverRev: Number(row[20]) || 0,
      syncedRev: 0, updatedAt: row[14] instanceof Date ? row[14].toISOString() : String(row[14] || ''),
      paymentMethod: ['cash','transfer','mixed'].includes(String(row[15])) ? String(row[15]) : 'unclassified',
      cashAmount: Math.max(0, Number(row[16]) || 0), transferAmount: Math.max(0, Number(row[17]) || 0),
      fromStore: String(row[18] || '') === 'Tienda', storeSettled: false, sauces: []
    };
  }
  order.serverRev = Number(row[20]) || Number(order.serverRev) || 0;
  order.writerId = String(row[21] || order.writerId || '');
  return order;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!autorizado_(body.key)) return jsonOutput_(null, { ok: false, error: 'No autorizado' });
    const order = body.order;
    if (!validOrder_(order)) return jsonOutput_(null, { ok: false, error: 'Pedido inválido' });
    const deviceId = String(body.deviceId || '').slice(0, 100);
    if (!/^[\w-]{5,100}$/.test(deviceId)) return jsonOutput_(null, { ok: false, error: 'Dispositivo inválido' });
    const baseServerRev = Math.max(0, Math.floor(Number(body.baseServerRev) || 0));
    lock.waitLock(25000); locked = true;
    const sheet = getSheet_();
    const last = sheet.getLastRow();
    const ids = last > 1 ? sheet.getRange(2, 1, last - 1, 1).getDisplayValues().flat() : [];
    const foundIndex = ids.indexOf(String(order.id));
    const rowNumber = foundIndex < 0 ? last + 1 : foundIndex + 2;
    const existingServerRev = foundIndex < 0 ? 0 : Math.max(0, Number(sheet.getRange(rowNumber, 21).getValue()) || 0);
    if (baseServerRev !== existingServerRev) {
      return jsonOutput_(null, { ok: false, conflict: true, serverRev: existingServerRev, error: 'El pedido cambió en otro dispositivo.' });
    }
    const serverRev = existingServerRev + 1;
    const items = order.items.map(item => ({
      id: String(item.id || '').slice(0, 100), name: String(item.name || '').slice(0, 100),
      qty: Number(item.qty), price: Number(item.price), category: String(item.category || '').slice(0, 50),
      comboType: String(item.comboType || '').slice(0, 40)
    }));
    const subtotal = items.reduce((sum, item) => sum + item.qty * item.price, 0);
    const delivery = order.deliveryBreakdown || {};
    const deliveryFee = Math.max(0, Number(delivery.rioPiedras) || 0) * 1000 +
      Math.max(0, Number(delivery.conurbano) || 0) * 2000 +
      Math.max(0, Number(delivery.afueras) || 0) * 6000 + Math.max(0, Number(delivery.legacyFee) || 0);
    const total = subtotal + deliveryFee;
    const method = ['cash','transfer','mixed'].includes(order.paymentMethod) ? order.paymentMethod : 'unclassified';
    const cash = method === 'cash' ? total : method === 'mixed' ? Number(order.cashAmount) : 0;
    if (method === 'mixed' && (!Number.isSafeInteger(cash) || cash <= 0 || cash >= total)) {
      return jsonOutput_(null, { ok: false, error: 'Pago mixto inválido.' });
    }
    const transfer = method === 'transfer' ? total : method === 'mixed' ? total - cash : 0;
    const status = order.cancelled ? 'Anulado' : ({ pending: 'Pendiente', preparing: 'Preparando', delivered: 'Entregado' }[order.status] || 'Pendiente');
    const storedOrder = Object.assign({}, order, {
      items, serverRev, syncedRev: Math.max(1, Number(order.rev) || 1), writerId: deviceId,
      updatedAt: new Date().toISOString(), deliveryFee, deliveryName: String(order.deliveryName || '')
    });
    const productSummary = items.map(item => item.qty + ' × ' + item.name).join(' | ');
    const values = [
      plain_(order.id), plain_(order.date), plain_(order.time), plain_(order.customer),
      plain_(productSummary), plain_(JSON.stringify(items)), subtotal,
      plain_(order.deliveryName || ''), deliveryFee, total, plain_(order.notes || ''),
      status, Boolean(order.cancelled), Math.max(1, Number(order.rev) || 1), new Date(),
      plain_(method), cash, transfer, order.fromStore ? 'Tienda' : 'Directo',
      plain_(JSON.stringify(storedOrder)), serverRev, plain_(deviceId)
    ];
    sheet.getRange(rowNumber, 1, 1, COLUMNAS.length).setValues([values]);
    return jsonOutput_(null, { ok: true, serverRev, writerId: deviceId });
  } catch (error) {
    return jsonOutput_(null, { ok: false, error: String(error && error.message || error) });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = String(params.prefix || '');
  if (!/^[A-Za-z_$][\w$]{0,90}$/.test(callback)) return jsonOutput_(null, { ok: false, error: 'Callback inválido' });
  if (!autorizado_(params.key)) return jsonOutput_(callback, { ok: false, error: 'No autorizado' });
  try {
    const sheet = getSheet_();
    const last = sheet.getLastRow();
    if (params.action === 'status') {
      const id = String(params.id || '');
      if (!/^[\w-]{5,100}$/.test(id)) return jsonOutput_(callback, { ok: false, error: 'ID inválido' });
      if (last <= 1) return jsonOutput_(callback, { ok: true, serverRev: 0, writerId: '' });
      const finder = sheet.getRange(2, 1, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
      if (!finder) return jsonOutput_(callback, { ok: true, serverRev: 0, writerId: '' });
      const row = sheet.getRange(finder.getRow(), 1, 1, COLUMNAS.length).getValues()[0];
      return jsonOutput_(callback, { ok: true, serverRev: Number(row[20]) || 0, writerId: String(row[21] || '') });
    }
    if (params.action === 'list') {
      if (last <= 1) return jsonOutput_(callback, { ok: true, orders: [] });
      const count = last - 1;
      if (count > 5000) return jsonOutput_(callback, { ok: false, error: 'El historial supera 5.000 pedidos. Exporta un respaldo y solicita archivado.' });
      const rows = sheet.getRange(2, 1, count, COLUMNAS.length).getValues();
      const orders = rows.map(readOrderFromRow_).filter(order => order && order.id);
      return jsonOutput_(callback, { ok: true, orders });
    }
    return jsonOutput_(callback, { ok: false, error: 'Acción no válida' });
  } catch (error) {
    return jsonOutput_(callback, { ok: false, error: String(error && error.message || error) });
  }
}
