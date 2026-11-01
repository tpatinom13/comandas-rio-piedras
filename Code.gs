/** Río Piedras: instalar desde Extensiones > Apps Script de la hoja de cálculo. */
const HOJA = 'Pedidos';
const COLUMNAS = ['ID','Fecha','Hora','Cliente','Productos y adiciones','Detalle JSON','Subtotal productos','Domicilio','Tarifa domicilio','Total','Notas','Estado','Anulado','Revisión','Actualizado en Drive','Método de pago','Efectivo','Transferencia','Origen del pedido'];

function configurar() {
  // Ejecutar una vez después de establecer CLAVE_PRIVADA en Propiedades del script.
  const clave = PropertiesService.getScriptProperties().getProperty('CLAVE_PRIVADA');
  if (!clave || clave.length < 20) throw Error('Define CLAVE_PRIVADA, mínimo 20 caracteres, en Configuración del proyecto > Propiedades del script.');
  getSheet_();
}
function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw Error('Este script debe crearse desde la hoja de cálculo.');
  let sh = ss.getSheetByName(HOJA);
  if (!sh) sh = ss.insertSheet(HOJA);
  if (!sh.getLastRow()) { sh.appendRow(COLUMNAS); sh.setFrozenRows(1); } else { const current=sh.getRange(1,1,1,COLUMNAS.length).getValues()[0]; COLUMNAS.forEach((c,i)=>{ if (!current[i]) sh.getRange(1,i+1).setValue(c); }); }
  return sh;
}
function autorizado_(key) {
  const secret = PropertiesService.getScriptProperties().getProperty('CLAVE_PRIVADA');
  return secret && secret.length >= 20 && String(key || '') === secret;
}
function reply_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (!autorizado_(body.key)) return reply_({ok:false,error:'No autorizado'});
    const o = body.order;
    if (!o || !/^[\w-]{5,80}$/.test(String(o.id||'')) || !Array.isArray(o.items)) return reply_({ok:false,error:'Pedido inválido'});
    const rev = Math.max(1,Math.floor(Number(o.rev)||1));
    const lock = LockService.getScriptLock(); lock.waitLock(25000);
    try {
      const sheet = getSheet_();
      const last = sheet.getLastRow();
      const ids = last > 1 ? sheet.getRange(2,1,last-1,1).getDisplayValues().flat() : [];
      const idx = ids.indexOf(String(o.id));
      const row = idx === -1 ? last + 1 : idx + 2;
      if (idx !== -1 && Number(sheet.getRange(row,14).getValue()) >= rev) return reply_({ok:true,rev:sheet.getRange(row,14).getValue()});
      const items = o.items.slice(0,100).map(i=>({name:String(i.name||'').slice(0,100),qty:Math.max(0,Number(i.qty)||0),price:Math.max(0,Number(i.price)||0)}));
      const subtotal = items.reduce((a,i)=>a+i.qty*i.price,0);
      const fee = Math.max(0,Number(o.deliveryFee)||0);
      const state = o.cancelled?'Anulado':o.dispatched?'Ya salió':'Pendiente';
      // Evita que los textos ingresados se interpreten como fórmulas de Sheets.
      const plain = x => { const s=String(x??''); return /^[=+\-@]/.test(s) ? "'"+s : s; };
      const summary = items.map(i=>`${i.qty} × ${i.name}`).join(' | ');
      const total = subtotal+fee; const method = ['cash','transfer','mixed'].includes(o.paymentMethod) ? o.paymentMethod : 'unclassified'; const cash = method==='cash'?total:method==='mixed'?Number(o.cashAmount):0; const validCash = method==='mixed' && (!Number.isFinite(cash)||cash<0||cash>total) ? 0 : cash; const transfer = method==='transfer'?total:method==='mixed'?total-validCash:0;
      const values = [plain(o.id),plain(o.date),plain(o.time),plain(o.customer),plain(summary),plain(JSON.stringify(items)),subtotal,plain(o.deliveryName),fee,subtotal+fee,plain(o.notes),state,Boolean(o.cancelled),rev,new Date(),plain(method),validCash,transfer, o.fromStore ? 'Tienda' : 'Directo'];
      sheet.getRange(row,1,1,COLUMNAS.length).setValues([values]);
      return reply_({ok:true,rev});
    } finally { lock.releaseLock(); }
  } catch (err) { return reply_({ok:false,error:String(err.message||err)}); }
}
function doGet(e) {
  // JSONP: SOLO devuelve ID y número de revisión. Nunca muestra datos personales.
  const p = e.parameter || {};
  const cb = String(p.prefix||'');
  if (!/^[A-Za-z_$][\w$]{0,90}$/.test(cb)) return reply_({ok:false,error:'Callback inválido'});
  let payload={ok:false,rev:0};
  try {
    if (p.action==='status' && autorizado_(p.key) && /^[\w-]{5,80}$/.test(String(p.id||''))) {
      const sheet=getSheet_(), last=sheet.getLastRow();
      if (last>1) {
        const finder=sheet.getRange(2,1,last-1,1).createTextFinder(String(p.id)).matchEntireCell(true).findNext();
        if (finder)payload={ok:true,rev:Number(sheet.getRange(finder.getRow(),14).getValue())||0};
      }
    }
  } catch(err) {};
  return ContentService.createTextOutput(cb+'('+JSON.stringify(payload)+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
