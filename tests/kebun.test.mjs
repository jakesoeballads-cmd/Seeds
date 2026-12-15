// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cropsByPlot, normalizeCrop, summarizeKb, upcomingHarvests } from '../lib/kebun.ts';

test('nama komoditas dirapikan', () => {
  assert.equal(normalizeCrop('  kangKUNG  '), 'Kangkung');
  assert.equal(normalizeCrop('kacang   panjang'), 'Kacang panjang');
  assert.equal(normalizeCrop(' '), '');
});

const pl = (id, status, expected_harvest, plot_id = 'A') => ({ id, plot_id, crop: id, date: '2026-11-01', quantity: 10, unit: 'bibit', expected_harvest, status, note: '', created_at: '' });

test('perkiraan panen dalam 14 hari, termasuk yang lewat', () => {
  const r = upcomingHarvests([pl('a', 'tumbuh', '2026-12-20'), pl('b', 'tumbuh', '2026-12-01'), pl('c', 'tumbuh', '2027-02-01'), pl('d', 'selesai', '2026-12-12'), pl('e', 'tumbuh', null)], '2026-12-10');
  assert.deepEqual(r.map((p) => p.id), ['b', 'a']);
  assert.deepEqual(Object.keys(cropsByPlot([pl('a', 'tumbuh', null), pl('d', 'selesai', null), pl('x', 'panen', null, 'B')])), ['A', 'B']);
});

test('rekap panen, pemakaian, kompos, jam kerja', () => {
  const h = (crop, date, kg, use, amount = 0) => ({ id: crop + date, plot_id: null, planting_id: null, crop, date, kg, use, amount, recipient: '', note: '', created_at: '' });
  const a = (kind, date, quantity, participants = 0, hours = 0) => ({ id: kind + date, date, kind, plot_id: null, quantity, participants, hours, note: '', created_at: '' });
  const s = summarizeKb(
    { start: '2026-01-01', end: '2027-01-01' },
    [h('kangkung', '2026-03-02', 2.5, 'dijual', 15000), h('Kangkung', '2026-03-09', 1.5, 'dibagi'), h('Cabai', '2026-04-01', 0.75, 'donasi'), h('Cabai', '2025-12-31', 9, 'dijual', 99)],
    [a('kompos_masuk', '2026-03-01', 40), a('kompos_jadi', '2026-05-01', 12), a('gotong_royong', '2026-03-05', 0, 8, 2.5), a('siram', '2026-03-06', 30, 1, 0.5)],
  );
  assert.equal(s.kg, 4.75);
  assert.equal(s.sales, 15000);
  assert.deepEqual(s.crops.map((c) => [c.crop, c.kg]), [['Kangkung', 4], ['Cabai', 0.75]]);
  assert.equal(s.byUse.donasi, 0.75);
  assert.equal(s.months[2], 4);
  assert.equal(s.organicIn, 40);
  assert.equal(s.compost, 12);
  assert.equal(s.personHours, 20.5);
});
