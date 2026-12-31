'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const crypto = webcrypto;
const core = require('../core.js');

async function makeKeys() {
  const vaultRaw = crypto.getRandomValues(new Uint8Array(32));
  const vaultKey = await crypto.subtle.importKey('raw', vaultRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const fileRaw = crypto.getRandomValues(new Uint8Array(32));
  const fileKey = await crypto.subtle.importKey('raw', fileRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const wrapped = await core.wrapFileKey(vaultKey, fileRaw);
  return { vaultKey, fileKey, wrapped };
}

test('chunk encryption authenticates each chunk and wrapped file key', async () => {
  const { vaultKey, fileKey, wrapped } = await makeKeys();
  const key = await core.unwrapFileKey(vaultKey, wrapped);
  const plain = new TextEncoder().encode('private attachment payload');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await core.encryptChunk(key, 'file-1', 0, plain, iv);
  assert.notDeepEqual(cipher, plain);
  assert.deepEqual(await core.decryptChunk(key, 'file-1', 0, cipher), plain);
  await assert.rejects(core.decryptChunk(key, 'different-id', 0, cipher));
});

test('chunked uploads use bounded fragments and resume at the server offset after interruption', async () => {
  const { fileKey } = await makeKeys();
  const size = core.PLAIN_CHUNK_SIZE + 100;
  const bytes = new Uint8Array(size);
  for (let offset = 0; offset < size; offset += 65_536) {
    crypto.getRandomValues(bytes.subarray(offset, Math.min(size, offset + 65_536)));
  }
  const blob = new Blob([bytes]);
  const file = {
    size,
    slice: (...args) => blob.slice(...args),
  };
  const ivs = Array.from({ length: 2 }, () => Array.from(crypto.getRandomValues(new Uint8Array(12))));
  const sent = [];
  let interrupted = false;
  const put = async (_url, body, start, end, total) => {
    assert.ok(body.byteLength <= core.FILE_CHUNK_SIZE);
    if (start >= core.FILE_CHUNK_SIZE && !interrupted) {
      interrupted = true;
      throw new Error('simulated connection loss');
    }
    sent.push({ body, start, end, total });
    return { ok: true, status: 202 };
  };
  await assert.rejects(core.uploadEncryptedChunks(file, {
    fileId: 'file-2', fileKey, uploadUrl: 'opaque', ivs, put,
  }), /simulated connection loss/);
  assert.equal(sent.length, 1);
  const resumed = await core.uploadEncryptedChunks(file, {
    fileId: 'file-2', fileKey, uploadUrl: 'opaque', ivs, startOffset: core.FILE_CHUNK_SIZE, put,
  });
  assert.equal(resumed.chunks, 2);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].start, core.FILE_CHUNK_SIZE);
  const firstPlain = await core.decryptChunk(fileKey, 'file-2', 0, sent[0].body);
  const secondPlain = await core.decryptChunk(fileKey, 'file-2', 1, sent[1].body);
  assert.deepEqual(Buffer.concat([Buffer.from(firstPlain), Buffer.from(secondPlain)]), Buffer.from(bytes));
});

test('legacy v0.12.7 data migrates without removing embedded attachments', () => {
  const data = {
    schema: 2,
    trips: [],
    days: { '2027-03-01': { noteImages: [{ name: 'note.png', data: 'data:image/png;base64,AA==' }] } },
    diary: [{ id: 'memory', start: '2027-03-01', end: '2027-03-01', photo: 'data:image/jpeg;base64,AA==' }],
    docs: [{ id: 'doc', name: 'ticket.pdf', file: { name: 'ticket.pdf', type: 'application/pdf', data: 'AA==' } }],
    bookings: [],
    costs: [],
  };
  assert.equal(core.migrate(data), 1);
  assert.equal(data.schema, 3);
  assert.equal(data.docs[0].file.data, 'AA==');
  assert.equal(core.pendingLegacyFiles(data).length, 3);
  assert.equal(data.diary[0].photos[0].legacyLocal, true);
});

test('day moves update linked diary days and retain remote image references', () => {
  const data = {
    days: { '2027-04-04': { Notizen: '<p>note</p>', noteImages: [{ fileId: 'remote-1', name: 'photo.jpg' }] } },
    diary: [{ id: 'memory', start: '2027-04-04', end: '2027-04-06', linkedDay: '2027-04-04', photos: [{ fileId: 'remote-2' }] }],
    bookings: [], collapsed: {}, highlights: {},
  };
  core.moveDay(data, '2027-04-04', '2027-04-05');
  assert.equal(data.diary[0].linkedDay, '2027-04-05');
  assert.equal(data.diary[0].start, '2027-04-05');
  assert.deepEqual(data.days['2027-04-05'].noteImages, [{ fileId: 'remote-1', name: 'photo.jpg' }]);
  assert.deepEqual(data.diary[0].photos, [{ fileId: 'remote-2' }]);
});

test('backup validation and AES-GCM round-trip preserve the existing vault container', async () => {
  const { vaultKey } = await makeKeys();
  const data = { trips: [], docs: [], remoteFiles: [{ id: 'f', wrappedKey: [1, 2] }], schema: 3 };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vaultKey, new TextEncoder().encode(JSON.stringify(data)));
  const backup = {
    format: 'tripline098',
    salt: 'c2FsdA==',
    iv: Buffer.from(iv).toString('base64'),
    cipher: Buffer.from(cipher).toString('base64'),
  };
  assert.equal(core.validateBackup(backup), true);
  const restored = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    vaultKey,
    Buffer.from(backup.cipher, 'base64'),
  )));
  assert.deepEqual(restored, data);
  assert.throws(() => core.validateBackup({ format: 'unknown' }), /Backupformat/);
});

test('offline access requires either network or encrypted local ciphertext cache', () => {
  assert.equal(core.offlineFileAvailable(false, false), false);
  assert.equal(core.offlineFileAvailable(false, true), true);
  assert.equal(core.offlineFileAvailable(true, false), true);
});

test('synchronization detects simultaneous local and remote divergence', () => {
  assert.equal(core.syncConflict('same', 'same', 'v1', 'v1'), 'clean');
  assert.equal(core.syncConflict('local', 'base', 'v1', 'v1'), 'local-changed');
  assert.equal(core.syncConflict('base', 'base', 'v2', 'v1'), 'cloud-changed');
  assert.equal(core.syncConflict('local', 'base', 'v2', 'v1'), 'conflict');
});

test('upload resume offset is taken from Microsoft Graph nextExpectedRanges', () => {
  assert.equal(core.resumeOffset({ nextExpectedRanges: ['5242880-'] }), 5242880);
  assert.equal(core.resumeOffset({ nextExpectedRanges: [] }), 0);
});
