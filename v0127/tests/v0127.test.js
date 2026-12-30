'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { byteLength, moveDay, settlement, validateDocument } = require('../core.js');

test('moving a day carries all tile data and rewrites linked dates', () => {
  const data = {
    days: {
      '2027-01-02': {
        from: 'Berlin',
        to: 'Prague',
        transport: 'Train',
        'Aktivitäten': '<p>Visit</p>',
        'Notizen': '<p>Note</p>',
        noteImages: [{ name: 'photo.jpg' }],
        lodging: { hotel: 'Hotel', checkin: '2027-01-02', checkout: '2027-01-03', documentId: 'd1' },
      },
      '2027-01-03': { from: 'Prague', linkedDate: '2027-01-02' },
    },
    collapsed: { 'd2027-01-02': true },
    highlights: { '2027-01-02': 'gold' },
    diary: [{ start: '2027-01-02', end: '2027-01-02' }],
    bookings: [{ start: '2027-01-02', end: '2027-01-02' }],
  };

  assert.equal(moveDay(data, '2027-01-02', '2027-01-04'), true);
  assert.equal(data.days['2027-01-02'], undefined);
  assert.equal(data.days['2027-01-04'].to, 'Prague');
  assert.equal(data.days['2027-01-04'].lodging.checkin, '2027-01-04');
  assert.deepEqual(data.days['2027-01-04'].noteImages, [{ name: 'photo.jpg' }]);
  assert.equal(data.days['2027-01-03'].linkedDate, '2027-01-04');
  assert.equal(data.collapsed['d2027-01-04'], true);
  assert.equal(data.highlights['2027-01-04'], 'gold');
  assert.deepEqual(data.diary[0], { start: '2027-01-04', end: '2027-01-04' });
  assert.deepEqual(data.bookings[0], { start: '2027-01-04', end: '2027-01-04' });
});

test('moving into a populated day requires an explicit replace choice', () => {
  const data = { days: { '2027-01-02': { Notizen: 'old' }, '2027-01-03': { Notizen: 'keep' } } };
  assert.throws(() => moveDay(data, '2027-01-02', '2027-01-03'), /Zieldatum/);
  assert.equal(data.days['2027-01-03'].Notizen, 'keep');
  moveDay(data, '2027-01-02', '2027-01-03', true);
  assert.equal(data.days['2027-01-03'].Notizen, 'old');
});

test('50/50 settlement accounts for payer and separates currencies', () => {
  const result = settlement([
    { amount: 100, currency: 'EUR', paidBy: 'A' },
    { amount: 40, currency: 'EUR', paidBy: 'B' },
    { amount: 20, currency: 'USD', paidBy: 'A' },
  ], ['A', 'B']);
  assert.deepEqual(result, [
    { currency: 'EUR', total: 140, share: 70, balances: [30, -30] },
    { currency: 'USD', total: 20, share: 10, balances: [10, -10] },
  ]);
});

test('document validation allows bigger files but enforces per-file and total limits', () => {
  const stored = { id: 'existing', file: { data: 'A'.repeat(400_000) } };
  assert.equal(byteLength(stored.file), 300_000);
  assert.equal(validateDocument({ size: 800_000 }, [stored], 'new'), null);
  assert.match(validateDocument({ size: 1_000_001 }, [stored], 'new'), /1 MB/);
  assert.match(validateDocument({ size: 950_000 }, [stored], 'new'), /1,2 MB/);
  assert.equal(validateDocument({ size: 950_000 }, [stored], 'existing'), null);
});
