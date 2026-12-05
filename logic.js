/* Lógica pura de Tienda Mixta Río Piedras. Compatible con navegador y Node.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RioPiedrasLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DELIVERY_ZONES = Object.freeze({
    rioPiedras: { name: 'Río Piedras', fee: 1000 },
    conurbano: { name: 'Conurbano', fee: 2000 },
    afueras: { name: 'Afueras', fee: 6000 }
  });
  const SODA_COST = 3500;
  const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
  const LEGACY_PRODUCT_NAMES = Object.freeze({ salchiplonganiza: 'Salchilonganiza', salchipapa: 'Salchipapa sencilla' });
  const integer = (value, min = 0, max = 100000000) => {
    const n = Number(value);
    return Number.isSafeInteger(n) ? Math.min(max, Math.max(min, n)) : min;
  };

  function deliveryFromLegacy(order) {
    const fee = integer(order.deliveryFee);
    const name = norm(order.deliveryName);
    if (!fee) return { rioPiedras: 0, conurbano: 0, afueras: 0, legacyFee: 0 };
    if (name.includes('rio piedras') || fee === 1000) return { rioPiedras: 1, conurbano: 0, afueras: 0, legacyFee: 0 };
    if (name.includes('conurbano') || fee === 2000) return { rioPiedras: 0, conurbano: 1, afueras: 0, legacyFee: 0 };
    if (name.includes('afueras') || fee === 6000) return { rioPiedras: 0, conurbano: 0, afueras: 1, legacyFee: 0 };
    return { rioPiedras: 0, conurbano: 0, afueras: 0, legacyFee: fee };
  }

  function normalizeOrder(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const items = Array.isArray(source.items) ? source.items.slice(0, 200).map(item => ({
      id: String(item.id || ''),
      name: String(LEGACY_PRODUCT_NAMES[norm(item.name)] || item.name || 'Producto').slice(0, 100),
      price: integer(item.price),
      qty: integer(item.qty, 1, 999),
      category: String(item.category || 'Otros productos').slice(0, 50),
      comboType: String(item.comboType || '').slice(0, 40)
    })).filter(item => item.qty > 0) : [];
    const delivery = source.deliveryBreakdown && typeof source.deliveryBreakdown === 'object'
      ? {
          rioPiedras: integer(source.deliveryBreakdown.rioPiedras, 0, 999),
          conurbano: integer(source.deliveryBreakdown.conurbano, 0, 999),
          afueras: integer(source.deliveryBreakdown.afueras, 0, 999),
          legacyFee: integer(source.deliveryBreakdown.legacyFee)
        }
      : deliveryFromLegacy(source);
    const status = ['pending', 'preparing', 'delivered'].includes(source.status)
      ? source.status
      : (source.dispatched ? 'delivered' : 'pending');
    const paymentMethod = ['cash', 'transfer', 'mixed'].includes(source.paymentMethod)
      ? source.paymentMethod : 'unclassified';
    const order = {
      ...source,
      id: String(source.id || ''),
      customer: String(source.customer || 'Sin nombre').slice(0, 90),
      date: String(source.date || ''),
      time: String(source.time || ''),
      items,
      notes: String(source.notes || '').slice(0, 1000),
      sauces: Array.isArray(source.sauces) ? [...new Set(source.sauces.map(x => String(x).slice(0, 40)))].slice(0, 20) : [],
      deliveryBreakdown: delivery,
      deliveryFee: deliveryFee(delivery),
      deliveryName: deliveryLabel(delivery),
      fromStore: Boolean(source.fromStore),
      storeSettled: Boolean(source.storeSettled),
      cancelled: Boolean(source.cancelled),
      status,
      dispatched: status === 'delivered',
      paymentMethod,
      cashAmount: integer(source.cashAmount),
      transferAmount: integer(source.transferAmount),
      rev: integer(source.rev, 1, 1000000000) || 1,
      serverRev: integer(source.serverRev),
      syncedRev: integer(source.syncedRev),
      updatedAt: String(source.updatedAt || '')
    };
    return order;
  }

  function deliveryFee(delivery) {
    const d = delivery || {};
    return integer(d.rioPiedras) * 1000 + integer(d.conurbano) * 2000 + integer(d.afueras) * 6000 + integer(d.legacyFee);
  }

  function deliveryLabel(delivery) {
    const d = delivery || {};
    return Object.keys(DELIVERY_ZONES)
      .filter(key => integer(d[key]) > 0)
      .map(key => `${DELIVERY_ZONES[key].name} × ${integer(d[key])}`)
      .join(', ');
  }

  function productSubtotal(order) {
    return (order.items || []).reduce((sum, item) => sum + integer(item.price) * integer(item.qty), 0);
  }

  function totalOrder(order) {
    return productSubtotal(order) + deliveryFee(order.deliveryBreakdown || deliveryFromLegacy(order));
  }

  function paymentOf(order) {
    const total = totalOrder(order);
    const method = order.paymentMethod;
    if (method === 'cash') return { name: 'Efectivo', cash: total, transfer: 0, unknown: 0 };
    if (method === 'transfer') return { name: 'Transferencia', cash: 0, transfer: total, unknown: 0 };
    if (method === 'mixed') {
      const cash = integer(order.cashAmount);
      if (cash <= total) return { name: 'Mixto', cash, transfer: total - cash, unknown: 0 };
    }
    return { name: 'Sin clasificar', cash: 0, transfer: 0, unknown: total };
  }

  function comboCounts(orders) {
    let hamburger = 0, arepa = 0, comboGross = 0;
    for (const order of orders || []) {
      if (order.cancelled) continue;
      for (const item of order.items || []) {
        const name = norm(item.name);
        if (item.comboType === 'hamburguesa' || name === 'hamburguesa en combo') { hamburger += integer(item.qty); comboGross += integer(item.qty) * integer(item.price); }
        if (item.comboType === 'arepa' || name === 'arepa en combo') { arepa += integer(item.qty); comboGross += integer(item.qty) * integer(item.price); }
      }
    }
    const total = hamburger + arepa;
    const sodaCost = total * SODA_COST;
    return { hamburger, arepa, total, sodaCost, remainingAfterSoda: comboGross - sodaCost };
  }

  function summarizeOrders(inputOrders) {
    const orders = (inputOrders || []).map(normalizeOrder).filter(order => !order.cancelled);
    let products = 0, deliveries = 0, units = 0, cash = 0, transfer = 0, unknown = 0;
    let storeSales = 0, storePending = 0, storeSettled = 0;
    const zones = Object.fromEntries([...Object.keys(DELIVERY_ZONES), 'legacyFee'].map(key => [key, { qty: 0, total: 0 }]));
    const productMap = new Map();
    for (const order of orders) {
      products += productSubtotal(order);
      deliveries += deliveryFee(order.deliveryBreakdown);
      units += order.items.reduce((sum, item) => sum + item.qty, 0);
      const payment = paymentOf(order);
      cash += payment.cash; transfer += payment.transfer; unknown += payment.unknown;
      if (order.fromStore) {
        const total = totalOrder(order);
        storeSales += total;
        if (order.storeSettled) storeSettled += total; else storePending += total;
      }
      for (const key of Object.keys(DELIVERY_ZONES)) {
        const qty = integer(order.deliveryBreakdown[key]);
        zones[key].qty += qty;
        zones[key].total += qty * DELIVERY_ZONES[key].fee;
      }
      if (integer(order.deliveryBreakdown.legacyFee) > 0) { zones.legacyFee.qty += 1; zones.legacyFee.total += integer(order.deliveryBreakdown.legacyFee); }
      for (const item of order.items) {
        const key = `${norm(item.name)}|${item.price}`;
        const entry = productMap.get(key) || { name: item.name, qty: 0, total: 0 };
        entry.qty += item.qty; entry.total += item.qty * item.price;
        productMap.set(key, entry);
      }
    }
    const combos = comboCounts(orders);
    return {
      orders: orders.length, products, deliveries, total: products + deliveries, units,
      cash, transfer, unknown, storeSales, directSales: products + deliveries - storeSales,
      storePending, storeSettled, zones,
      productsBreakdown: [...productMap.values()].sort((a, b) => b.total - a.total),
      combos
    };
  }

  function mergeOrderLists(localOrders, remoteOrders) {
    const local = new Map((localOrders || []).map(raw => { const o = normalizeOrder(raw); return [o.id, o]; }));
    const conflicts = [];
    for (const raw of remoteOrders || []) {
      const remote = normalizeOrder(raw);
      if (!remote.id) continue;
      const current = local.get(remote.id);
      if (!current) { local.set(remote.id, remote); continue; }
      if (remote.serverRev > current.serverRev) {
        const businessFields = ['customer','date','time','items','notes','sauces','deliveryBreakdown','fromStore','storeSettled','cancelled','status','paymentMethod','cashAmount','transferAmount'];
        const sameBusinessData = businessFields.every(field => JSON.stringify(current[field] ?? null) === JSON.stringify(remote[field] ?? null));
        const hasLocalChanges = current.rev > current.syncedRev;
        if (sameBusinessData || !hasLocalChanges) local.set(remote.id, remote);
        else conflicts.push({ id: remote.id, local: current, remote });
      }
    }
    return { orders: [...local.values()], conflicts };
  }

  return { DELIVERY_ZONES, SODA_COST, normalizeOrder, deliveryFee, deliveryLabel, productSubtotal, totalOrder, paymentOf, comboCounts, summarizeOrders, mergeOrderLists };
});
