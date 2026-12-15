// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checksByPlanting, dueChecks, summarizeKt, survival } from '../lib/kth.ts';

const pl = (id, date, species, count) => ({ id, plot_id: null, date, species, count, source: 'kelompok', note: '', created_at: '' });
const ck = (planting_id, date, alive, replanted = 0) => ({ id: planting_id + date, planting_id, date, alive, replanted, note: '', created_at: date });

test('daya hidup dari cek terakhir, termasuk sulaman', () => {
  const by = checksByPlanting([ck('a', '2026-03-01', 80, 20), ck('a', '2026-09-01', 90), ck('b', '2026-05-01', 0)]);
  assert.deepEqual(survival({ count: 100 }, by.a), { alive: 90, planted: 120, pct: 75, date: '2026-09-01' });
  assert.equal(survival({ count: 10 }, undefined), null);
  const due = dueChecks([pl('a', '2026-01-10', 'Kopi', 100), pl('b', '2026-01-10', 'Aren', 5), pl('c', '2026-11-30', 'Durian', 3), pl('d', '2026-08-01', 'Petai', 9)], by, '2026-12-15');
  assert.deepEqual(due.map((p) => p.id), ['a', 'd']);
});

test('rekap pohon, hasil hutan, kegiatan', () => {
  const y = (product, unit, quantity, amount, member_id = null, date = '2026-06-01') => ({ id: product + date, date, plot_id: null, member_id, product, quantity, unit, amount, buyer: '', note: '', created_at: '' });
  const a = (kind, participants, hours, seedlings = 0, date = '2026-04-01') => ({ id: kind + date + participants, date, kind, plot_id: null, participants, hours, seedlings, note: '', created_at: '' });
  const s = summarizeKt(
    { start: '2026-01-01', end: '2027-01-01' },
    [pl('a', '2026-01-10', 'kopi', 100), pl('b', '2026-02-01', 'Kopi ', 50), pl('c', '2026-02-02', 'Aren', 20), pl('x', '2025-12-01', 'Jati', 999)],
    [ck('a', '2026-06-01', 85), ck('c', '2026-06-01', 18, 2)],
    [y('madu hutan', 'liter', 12.5, 1500000, 'm1'), y('Madu Hutan', 'liter', 3, 300000, 'm1'), y('Kopi gelondong', 'kg', 400, 2400000, 'm2'), y('Kopi gelondong', 'kg', 1, 1, null, '2025-01-01')],
    [a('patroli', 6, 4), a('pembibitan', 10, 3, 500), a('pertemuan', 20, 2)],
  );
  assert.equal(s.trees, 170);
  assert.equal(s.survivalPct, Math.round((85 + 18) / (100 + 22) * 100));
  assert.deepEqual(s.species.map((x) => [x.species, x.planted]), [['Kopi', 150], ['Aren', 20]]);
  assert.equal(s.months[1], 70);
  assert.deepEqual(s.products.map((p) => [p.product, p.qty, p.amount]), [['Kopi gelondong', 400, 2400000], ['Madu hutan', 15.5, 1800000]]);
  assert.equal(s.members.m1.n, 2);
  assert.equal(s.amount, 4200000);
  assert.equal(s.seedlings, 500);
  assert.equal(s.personHours, 24 + 30 + 40);
  assert.equal(s.acts.patroli.people, 6);
});
