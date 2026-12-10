// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cashSummary, hoursByMember, itemStatus } from '../lib/relawan.ts';

test('jam relawan per anggota', () => {
  const ev = (attendance) => ({ id: 'e', date: '2026-01-01', title: '', location: '', hours: 4, note: '', created_at: '', attendance });
  const r = hoursByMember([ev([{ member_id: 'a', hours: 4 }, { member_id: 'b', hours: 2.5 }]), ev([{ member_id: 'b', hours: 3 }])]);
  assert.deepEqual(r, [{ member_id: 'b', hours: 5.5, events: 2 }, { member_id: 'a', hours: 4, events: 1 }]);
});

test('alat tersedia dan pinjaman lewat tenggat', () => {
  const s = itemStatus(
    [{ id: 't', name: 'Tenda', quantity: 5, condition: 'baik', note: '' }],
    [
      { id: '1', item_id: 't', borrower: 'A', quantity: 2, out_date: '2026-12-01', due_date: '2026-12-05', returned_date: null, note: '' },
      { id: '2', item_id: 't', borrower: 'B', quantity: 1, out_date: '2026-12-01', due_date: '2026-12-20', returned_date: null, note: '' },
      { id: '3', item_id: 't', borrower: 'C', quantity: 2, out_date: '2026-11-01', due_date: null, returned_date: '2026-11-03', note: '' },
    ],
    '2026-12-10',
  );
  assert.equal(s.available.t, 2);
  assert.equal(s.borrowed.t, 3);
  assert.deepEqual(s.overdue.map((l) => l.id), ['1']);
});

test('rekap kas', () => {
  const c = (direction, category, amount) => ({ id: '', date: '', direction, category, amount, member_id: null, note: '', created_at: '' });
  const s = cashSummary([c('masuk', 'iuran', 50000), c('masuk', 'iuran', 50000), c('keluar', 'konsumsi', 30000), c('masuk', 'donasi', 200000)]);
  assert.equal(s.saldo, 270000);
  assert.deepEqual(s.byCategory.iuran, { masuk: 100000, keluar: 0 });
});
