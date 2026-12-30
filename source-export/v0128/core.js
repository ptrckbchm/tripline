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
      if (item.linkedDay === from) item.linkedDay = to;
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

  function validateDocument(file) {
    if (!file || !Number.isFinite(file.size) || file.size < 0) return 'Datei ist ungültig';
    return null;
  }

  function migrate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Ungültiger Tresordatenstand');
    data.trips ??= [];
    data.days ??= {};
    data.diary ??= [];
    data.costs ??= [];
    data.docs ??= [];
    data.bookings ??= [];
    data.collapsed ??= {};
    data.highlights ??= {};
    data.remoteFiles ??= [];
    data.remoteFileQueues ??= [];
    data.wallet ??= { participants: ['Ich', 'Mitreisende'] };
    for (const entry of data.diary) {
      entry.photos ??= entry.photo ? [{ name: 'legacy-photo', data: entry.photo, legacyLocal: true }] : [];
      entry.placeIds ??= [];
      entry.linkedDay ??= entry.start === entry.end ? entry.start : '';
    }
    let migratedFiles = 0;
    for (const doc of data.docs) {
      if (doc.file?.data && !doc.fileRef) {
        doc.legacyLocal ??= doc.file;
        doc.legacyPendingUpload = true;
        migratedFiles++;
      }
    }
    for (const day of Object.values(data.days)) {
      for (const image of day.noteImages || []) image.legacyLocal ??= !!image.data;
    }
    data.schema = Math.max(Number(data.schema) || 2, 3);
    return migratedFiles;
  }

  const FILE_CHUNK_SIZE = 5 * 1024 * 1024;
  const PLAIN_CHUNK_SIZE = FILE_CHUNK_SIZE - 28;
  const aad = (fileId, index) => new TextEncoder().encode(`tripline0128:${fileId}:${index}`);

  async function wrapFileKey(vaultKey, fileKeyBytes, iv = globalThis.crypto.getRandomValues(new Uint8Array(12))) {
    const wrapped = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vaultKey, fileKeyBytes);
    return { iv: Array.from(iv), data: Array.from(new Uint8Array(wrapped)) };
  }

  async function unwrapFileKey(vaultKey, wrapped) {
    const raw = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(wrapped.iv) },
      vaultKey,
      new Uint8Array(wrapped.data),
    );
    return globalThis.crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  async function encryptChunk(fileKey, fileId, index, plain, iv = globalThis.crypto.getRandomValues(new Uint8Array(12))) {
    const ciphertext = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad(fileId, index) },
      fileKey,
      plain,
    );
    const result = new Uint8Array(iv.length + ciphertext.byteLength);
    result.set(iv, 0);
    result.set(new Uint8Array(ciphertext), iv.length);
    return result;
  }

  async function decryptChunk(fileKey, fileId, index, encrypted) {
    const bytes = encrypted instanceof Uint8Array ? encrypted : new Uint8Array(encrypted);
    if (bytes.length < 28) throw new Error('Verschlüsselter Dateiabschnitt ist unvollständig');
    return new Uint8Array(await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: aad(fileId, index) },
      fileKey,
      bytes.slice(12),
    ));
  }

  async function uploadEncryptedChunks(file, options) {
    const { fileId, fileKey, uploadUrl, ivs, startOffset = 0, put, onProgress = () => {}, signal } = options;
    if (!file || typeof file.slice !== 'function') throw new Error('Datei kann nicht fragmentiert gelesen werden');
    if (typeof put !== 'function') throw new Error('Upload-Transport fehlt');
    const chunkCount = Math.max(1, Math.ceil(file.size / PLAIN_CHUNK_SIZE));
    const total = file.size + chunkCount * 28;
    let cipherOffset = 0;
    let plainOffset = 0;
    for (let index = 0; index < chunkCount; index++) {
      const end = Math.min(file.size, plainOffset + PLAIN_CHUNK_SIZE);
      const chunkStart = cipherOffset;
      const chunkEnd = chunkStart + (end - plainOffset) + 28;
      if (chunkEnd > startOffset) {
        const plain = new Uint8Array(await file.slice(plainOffset, end).arrayBuffer());
        const encrypted = await encryptChunk(fileKey, fileId, index, plain, new Uint8Array(ivs[index]));
        const skip = Math.max(0, startOffset - chunkStart);
        const body = encrypted.slice(skip);
        const response = await put(uploadUrl, body, chunkStart + skip, chunkEnd - 1, total, signal);
        if (!response.ok) throw Object.assign(new Error(`Upload HTTP ${response.status}`), { status: response.status, index });
        onProgress(Math.min(file.size, end), file.size, index);
      }
      cipherOffset = chunkEnd;
      plainOffset = end;
    }
    return { size: file.size, chunks: chunkCount, ciphertextSize: total };
  }

  function createUploadRecord(file, id, ivs, wrappedKey) {
    return {
      id,
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      lastModified: file.lastModified || 0,
      chunkSize: PLAIN_CHUNK_SIZE,
      ivs: ivs.map(iv => Array.from(iv)),
      wrappedKey,
      encrypted: true,
    };
  }

  function resumeOffset(session) {
    const range = session?.nextExpectedRanges?.find(value => /^\d+-/.test(value));
    return range ? Number(range.split('-')[0]) : 0;
  }

  function syncConflict(localHash, baseHash, currentCloudVersion, baseCloudVersion) {
    if (currentCloudVersion !== baseCloudVersion && localHash !== baseHash) return 'conflict';
    if (currentCloudVersion !== baseCloudVersion) return 'cloud-changed';
    if (localHash !== baseHash) return 'local-changed';
    return 'clean';
  }

  function validateBackup(vault) {
    if (!vault || vault.format !== 'tripline098' || !vault.salt || !vault.iv || !vault.cipher) {
      throw new Error('Ungültiges oder inkompatibles Backupformat');
    }
    return true;
  }

  function offlineFileAvailable(isOnline, hasEncryptedCache) {
    return !!isOnline || !!hasEncryptedCache;
  }

  function pendingLegacyFiles(data) {
    const files = [];
    for (const doc of data.docs || []) if (doc.legacyPendingUpload && doc.legacyLocal?.data) files.push({ kind: 'document', owner: doc, value: doc.legacyLocal });
    for (const entry of data.diary || []) {
      for (const photo of entry.photos || []) if (photo.legacyLocal && photo.data) files.push({ kind: 'diary', owner: entry, value: photo });
    }
    for (const [day, record] of Object.entries(data.days || {})) {
      for (const photo of record.noteImages || []) if (photo.legacyLocal && photo.data) files.push({ kind: 'note', owner: record, day, value: photo });
    }
    return files;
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

  const api = {
    byteLength, moveDay, settlement, validateDocument, migrate, FILE_CHUNK_SIZE, PLAIN_CHUNK_SIZE,
    wrapFileKey, unwrapFileKey, encryptChunk, decryptChunk, uploadEncryptedChunks,
    createUploadRecord, resumeOffset, syncConflict, validateBackup, pendingLegacyFiles, offlineFileAvailable,
  };
  root.TriplineV0127 = api;
  root.TriplineV0128 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
