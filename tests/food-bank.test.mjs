// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stockByCategory, summarizeFb, urgent } from '../lib/food-bank.ts';

const fi = (id, date, category, kg, donor_id = null, best_before = null) => ({ id, date, donor_id, category, kg, best_before, note: '', created_at: '' });
const fo = (date, category, kg, fate = 'salur', recipient_id = null, portions = 0, people = 0) => ({ id: date + category + kg + fate, date, fate, recipient_id, category, kg, portions, people, note: '', created_at: '' });

test('stok per kategori dan pangan yang harus segera disalurkan', () => {
  const ins = [fi('a', '2026-12-14', 'roti_kue', 20, null, '2026-12-16'), fi('b', '2026-12-10', 'siap_saji', 8, null, '2026-12-15'), fi('c', '2026-12-01', 'sayur_buah', 5, null, '2026-12-02'), fi('d', '2026-12-14', 'bahan_pokok', 50, null, '2027-06-01'), fi('e', '2026-12-13', 'susu', 4, null, '2026-12-14')];
  const outs = [fo('2026-12-14', 'roti_kue', 12.5), fo('2026-12-14', 'susu', 4)];
  const s = stockByCategory(ins, outs);
  assert.equal(s.roti_kue, 7.5);
  assert.equal(s.susu, 0);
  assert.deepEqual(urgent(ins, s, '2026-12-15').map((i) => i.id), ['b', 'a']);
});

test('rekap: diselamatkan, disalurkan, tidak layak', () => {
  const s = summarizeFb(
    { start: '2026-01-01', end: '2027-01-01' },
    [fi('a', '2026-03-01', 'roti_kue', 30, 'd1'), fi('b', '2026-03-05', 'sayur_buah', 50, 'd1'), fi('c', '2026-04-01', 'siap_saji', 20, 'd2'), fi('x', '2025-12-31', 'roti_kue', 99, 'd1')],
    [fo('2026-03-02', 'roti_kue', 25, 'salur', 'r1', 60, 40), fo('2026-03-06', 'sayur_buah', 40, 'salur', 'r2', 0, 15), fo('2026-03-07', 'sayur_buah', 8, 'kompos'), fo('2026-04-01', 'siap_saji', 18, 'salur', 'r1', 70, 50), fo('2026-04-02', 'siap_saji', 2, 'buang')],
  );
  assert.equal(s.rescued, 100);
  assert.equal(s.pickups, 3);
  assert.equal(s.distributed, 83);
  assert.equal(s.portions, 130);
  assert.equal(s.people, 105);
  assert.equal(s.wasteKg, 10);
  assert.equal(s.toPeoplePct, Math.round((83 / 93) * 100));
  assert.equal(s.divertedPct, Math.round((91 / 93) * 100));
  assert.deepEqual(s.donors.d1, { kg: 80, n: 2 });
  assert.deepEqual(s.recipients.r1, { kg: 43, portions: 130, n: 2 });
  assert.deepEqual(s.cats.sayur_buah, { inKg: 50, outKg: 40, wasteKg: 8 });
  assert.equal(s.months[2], 80);
});
