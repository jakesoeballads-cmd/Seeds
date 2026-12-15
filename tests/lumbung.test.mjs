// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loanStatus, stockByItem, summarizeLb } from '../lib/lumbung.ts';

const mv = (item_id, date, kind, qty, extra = {}) => ({ id: item_id + date + kind + qty, item_id, date, kind, qty, member_id: null, party: '', households: 0, amount: 0, note: '', created_at: '', ...extra });
const loan = (id, item_id, date, qty, fee_pct, due = null, member_id = 'm1') => ({ id, member_id, item_id, date, qty, fee_pct, due, note: '', created_at: '' });
const rp = (loan_id, date, qty) => ({ id: loan_id + date + qty, loan_id, date, qty, note: '', created_at: '' });

test('stok dari mutasi, pinjaman, dan pengembalian', () => {
  const s = stockByItem([mv('g', '2026-03-01', 'panen', 1000), mv('g', '2026-04-01', 'distribusi', 150.5), mv('b', '2026-04-01', 'beli', 50)], [loan('L1', 'g', '2026-05-01', 300, 10)], [rp('L1', '2026-08-01', 200)]);
  assert.deepEqual(s, { g: 749.5, b: 50 });
});

test('status pinjaman: berjalan, terlambat, lunas', () => {
  const l = loan('L1', 'g', '2026-05-01', 300, 10, '2026-10-01');
  assert.deepEqual(loanStatus(l, [rp('L1', '2026-08-01', 200)], '2026-09-01'), { owed: 330, paid: 200, left: 130, state: 'berjalan' });
  assert.equal(loanStatus(l, [rp('L1', '2026-08-01', 200)], '2026-12-01').state, 'terlambat');
  assert.equal(loanStatus(l, [rp('L1', '2026-08-01', 200), rp('L1', '2026-09-01', 130)], '2026-12-01').state, 'lunas');
  assert.equal(loanStatus(loan('L2', 'g', '2026-05-01', 100, 0), [], '2030-01-01').state, 'berjalan');
});

test('rekap tahunan per jenis', () => {
  const s = summarizeLb(
    { start: '2026-01-01', end: '2027-01-01' },
    [mv('g', '2026-03-01', 'panen', 1000), mv('g', '2026-03-02', 'setor', 50, { member_id: 'm1' }), mv('g', '2026-03-03', 'setor', 30, { member_id: 'm1' }), mv('g', '2026-04-01', 'distribusi', 200, { households: 40 }), mv('b', '2026-04-02', 'beli', 50, { amount: 600000 }), mv('b', '2026-05-02', 'jual', 10, { amount: 140000 }), mv('g', '2025-12-31', 'panen', 9)],
    [loan('L1', 'g', '2026-05-01', 300, 10), loan('L0', 'g', '2025-11-01', 100, 10, null, 'm2')],
    [rp('L1', '2026-08-01', 200), rp('L0', '2026-02-01', 110)],
  );
  assert.deepEqual(s.items.g, { byKind: { panen: 1000, setor: 80, distribusi: 200 }, inQty: 1080, outQty: 200, loaned: 300, returned: 310 });
  assert.equal(s.households, 40);
  assert.equal(s.distributions, 1);
  assert.equal(s.bought, 600000);
  assert.equal(s.sold, 140000);
  assert.equal(s.depositors, 1);
  assert.equal(s.borrowers, 1);
});
