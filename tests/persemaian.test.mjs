// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batchStatus, stockByBatch, summarizePs } from '../lib/persemaian.ts';

const sp = (id, days_ready = 90) => ({ id, name: id, latin: '', kind: 'kayu', price: 0, days_ready, active: true });
const b = (id, species_id, sown, sown_qty, alive = null, ready_on = null) => ({ id, species_id, code: id, sown, method: 'biji', sown_qty, alive, checked_on: alive == null ? null : sown, ready_on, place: '', note: '', created_at: '' });
const m = (batch_id, date, kind, qty, price = 0, party = '') => ({ id: batch_id + date + kind + qty, batch_id, date, kind, qty, price, party, place: '', cause: '', note: '', created_at: '' });

test('stok per batch dan status', () => {
  const batches = [b('a', 's1', '2026-08-01', 500, 400), b('b', 's1', '2026-11-01', 200), b('c', 's2', '2026-05-01', 100, 90, '2026-09-01')];
  const moves = [m('a', '2026-11-01', 'jual', 150, 3000), m('a', '2026-11-02', 'mati', 10), m('c', '2026-10-01', 'donasi', 90)];
  const s = stockByBatch(batches, moves);
  assert.deepEqual(s, { a: 240, b: 200, c: 0 });
  assert.deepEqual(batchStatus(batches[0], s.a, 90, '2026-12-15'), { status: 'tumbuh', due: '2026-10-30', late: true });
  assert.equal(batchStatus(batches[1], s.b, 90, '2026-12-15').status, 'cek');
  assert.equal(batchStatus(batches[1], s.b, 90, '2026-12-15').late, false);
  assert.equal(batchStatus(batches[2], s.c, 90, '2026-12-15').status, 'habis');
});

test('rekap: disemai, persen hidup, tersalur, pendapatan', () => {
  const species = [sp('s1'), sp('s2'), sp('s3')];
  const batches = [b('a', 's1', '2026-02-01', 500, 400), b('b', 's1', '2026-11-01', 200), b('c', 's2', '2026-03-01', 100, 80), b('old', 's2', '2025-10-01', 50, 50)];
  const moves = [m('a', '2026-06-01', 'jual', 150, 3000, 'KTH Maju'), m('a', '2026-06-20', 'donasi', 100, 0, 'SDN 2'), m('c', '2026-07-01', 'tanam', 60, 0, ''), m('a', '2026-05-01', 'mati', 20), m('old', '2026-01-05', 'jual', 50, 2000, 'KTH Maju')];
  const s = summarizePs({ start: '2026-01-01', end: '2027-01-01' }, species, batches, moves);
  assert.equal(s.batches, 3);
  assert.equal(s.sown, 800);
  assert.equal(s.alivePct, Math.round((480 / 600) * 100));
  assert.equal(s.distributed, 360);
  assert.deepEqual(s.out, { jual: 200, donasi: 100, tanam: 60, mati: 20 });
  assert.equal(s.revenue, 150 * 3000 + 50 * 2000);
  assert.equal(s.stock, 130 + 200 + 20);
  assert.deepEqual(s.parties['KTH Maju'], { qty: 200, n: 2 });
  assert.deepEqual(s.species.s1, { sown: 700, checked: 500, alive: 400, out: 250, dead: 20, stock: 330 });
  assert.equal(s.species.s3, undefined);
  assert.equal(s.months[5], 250);
});
