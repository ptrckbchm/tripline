(function (root) {
  'use strict';

  function hasContent(value) {
    return !!value && typeof value === 'object' && Object.keys(value).length > 0;
  }

  function rewriteDateLinks(value, from, to) {
    if (!value || typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      if (item && typeof item === 'object') {
        rewriteDateLinks(item, from, to);
      } else if (item === from && /date|day|start|end|checkin|checkout|linked/i.test(key)) {
        value[key] = to;
      }
    }
  }

  function moveDay(data, from, to, replace = false) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new Error('Ungültiges Tagesdatum');
    }
    if (from === to) return false;
    if (hasContent(data.days[to]) && !replace) throw new Error('Zieldatum enthält bereits Tagesinhalte');

    if (hasContent(data.days[from])) {
      data.days[to] = data.days[from];
      delete data.days[from];
      rewriteDateLinks(data.days[to], from, to);
    }

    for (const [key, value] of Object.entries(data.days)) {
      if (key !== to) rewriteDateLinks(value, from, to);
    }
    for (const collection of [data.collapsed, data.highlights]) {
      if (!collection || typeof collection !== 'object') continue;
      for (const key of [from, `d${from}`]) {
        if (Object.hasOwn(collection, key)) {
          const suffix = key.startsWith('d') ? `d${to}` : to;
          collection[suffix] = collection[key];
          delete collection[key];
        }
      }
    }
    for (const item of data.diary || []) {
      if (item.start === from && item.end === from) {
        item.start = to;
        item.end = to;
      } else {
        if (item.start === from) item.start = to;
        if (item.end === from) item.end = to;
      }
    }
    for (const item of data.bookings || []) {
      if (item.start === from && item.end === from) {
        item.start = to;
        item.end = to;
      }
    }
    return true;
  }

  function byteLength(file) {
    if (!file || typeof file.data !== 'string') return 0;
    return Math.floor(file.data.length * 3 / 4);
  }

  function validateDocument(file, docs, currentId, maxFileBytes = 1_000_000, maxTotalBytes = 1_200_000) {
    if (!file || !Number.isFinite(file.size) || file.size < 0) return 'Datei ist ungültig';
    if (file.size > maxFileBytes) return 'Maximal 1 MB pro Datei';
    const stored = docs.reduce((sum, doc) => doc.id === currentId ? sum : sum + byteLength(doc.file), 0);
    if (stored + file.size > maxTotalBytes) return 'Im verschlüsselten Browser-Tresor sind maximal 1,2 MB Dateianhänge möglich';
    return null;
  }

  function settlement(items, participants) {
    if (!Array.isArray(participants) || participants.length !== 2 || participants.some(name => !String(name).trim())) {
      throw new Error('Für den 50/50-Ausgleich werden zwei Namen benötigt');
    }
    const totals = new Map();
    for (const item of items) {
      const amount = Number(item.amount);
      if (!Number.isFinite(amount) || amount < 0) continue;
      const currency = String(item.currency || 'EUR').toUpperCase();
      const payer = participants.includes(item.paidBy) ? item.paidBy : participants[0];
      const bucket = totals.get(currency) || { total: 0, paid: [0, 0] };
      bucket.total += amount;
      bucket.paid[participants.indexOf(payer)] += amount;
      totals.set(currency, bucket);
    }
    return [...totals].map(([currency, bucket]) => {
      const share = bucket.total / 2;
      return {
        currency,
        total: bucket.total,
        share,
        balances: bucket.paid.map(amount => amount - share),
      };
    });
  }

  const api = { byteLength, moveDay, settlement, validateDocument };
  root.TriplineV0127 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
