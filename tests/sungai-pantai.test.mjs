// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { health, latestCheck, summarizeSg, wasteByCleanup } from '../lib/sungai-pantai.ts';

const cl = (id, site_id, date, volunteers, hours, length_m = 0) => ({ id, site_id, date, volunteers, hours, length_m, partner: '', note: '', created_at: '' });
const w = (cleanup_id, category, kg, fate = 'tpa') => ({ id: cleanup_id + category + kg, cleanup_id, category, kg, fate });
const ck = (site_id, date, color = 'jernih', trash = 0, smell = false, ph = null, created_at = '') => ({ id: site_id + date, site_id, date, color, smell, trash, ph, note: '', created_at });

test('kondisi pemantauan dan pemantauan terakhir', () => {
  assert.equal(health(ck('a', '2026-01-01')), 'baik');
  assert.equal(health(ck('a', '2026-01-01', 'keruh', 1)), 'waspada');
  assert.equal(health(ck('a', '2026-01-01', 'jernih', 0, false, 8.7)), 'waspada');
  assert.equal(health(ck('a', '2026-01-01', 'jernih', 3)), 'buruk');
  assert.equal(health(ck('a', '2026-01-01', 'coklat', 1, true)), 'buruk');
  assert.equal(health(ck('a', '2026-01-01', 'jernih', 0, false, 5.5)), 'buruk');
  const last = latestCheck([ck('a', '2026-03-01', 'keruh'), ck('a', '2026-05-01', 'hitam'), ck('b', '2026-02-01')]);
  assert.equal(last.a.color, 'hitam');
  assert.equal(last.b.date, '2026-02-01');
});

test('rekap: sampah, relawan, tujuan, per lokasi', () => {
  const cleanups = [cl('c1', 's1', '2026-03-01', 40, 3, 500), cl('c2', 's2', '2026-03-20', 10, 2, 200), cl('c3', 's1', '2026-07-01', 25, 4), cl('old', 's1', '2025-12-30', 99, 1)];
  const waste = [w('c1', 'plastik', 30, 'bank_sampah'), w('c1', 'residu', 20), w('c2', 'organik', 15, 'kompos'), w('c3', 'botol', 12.5, 'daur_ulang'), w('c3', 'plastik', 7.5), w('old', 'plastik', 100)];
  const s = summarizeSg({ start: '2026-01-01', end: '2027-01-01' }, cleanups, waste, [ck('s1', '2026-04-01'), ck('s2', '2025-01-01')]);
  assert.equal(s.actions, 3);
  assert.equal(s.volunteers, 75);
  assert.equal(s.personHours, 40 * 3 + 10 * 2 + 25 * 4);
  assert.equal(s.lengthM, 700);
  assert.equal(s.kg, 85);
  assert.equal(s.cats.plastik, 37.5);
  assert.deepEqual(s.fates, { bank_sampah: 30, daur_ulang: 12.5, kompos: 15, tpa: 27.5 });
  assert.equal(s.divertedPct, Math.round((57.5 / 85) * 100));
  assert.deepEqual(s.sites.s1, { actions: 2, kg: 70, volunteers: 65, checks: 1 });
  assert.equal(s.checks, 1);
  assert.equal(s.months[2], 65);
  assert.equal(wasteByCleanup(waste).c1.kg, 50);
});
