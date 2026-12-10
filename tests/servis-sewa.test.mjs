// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rentDays, rentPrice, rentalStatus, summarizeSrv, warrantyUntil } from '../lib/servis-sewa.ts';

test('hari dan harga sewa', () => {
  assert.equal(rentDays('2026-12-01', '2026-12-01'), 1);
  assert.equal(rentDays('2026-12-01', '2026-12-03'), 3);
  assert.equal(rentPrice({ daily_rate: 50000 }, 2, '2026-12-01', '2026-12-03'), 300000);
});

const rent = (id, item_id, quantity, start_date, due_date, returned_date = null) => ({ id, item_id, customer: id, phone: '', quantity, start_date, due_date, returned_date, total: 100000, deposit: 0, deposit_back: false, paid: true, note: '', created_at: '' });

test('status sewa: tersedia, keluar, akan datang, telat', () => {
  const s = rentalStatus(
    [{ id: 't', name: 'Tenda', quantity: 5, daily_rate: 1, deposit: 0, active: true }],
    [rent('a', 't', 2, '2026-12-01', '2026-12-05'), rent('b', 't', 1, '2026-12-09', '2026-12-12'), rent('c', 't', 1, '2026-12-20', '2026-12-21'), rent('d', 't', 1, '2026-11-01', '2026-11-02', '2026-11-02')],
    '2026-12-10',
  );
  assert.equal(s.available.t, 2);
  assert.deepEqual(s.overdue.map((r) => r.id), ['a']);
  assert.deepEqual(s.upcoming.map((r) => r.id), ['c']);
});

test('garansi dihitung dari tanggal diambil', () => {
  assert.equal(warrantyUntil({ warranty_days: 30, picked_date: '2026-12-01', done_date: '2026-11-28' }), '2026-12-31');
  assert.equal(warrantyUntil({ warranty_days: 0, picked_date: '2026-12-01', done_date: null }), null);
});

test('rekap: pendapatan, biaya thrift, bagian penitip, kg terselamatkan', () => {
  const rep = (status, price, picked_date, weight_kg) => ({ id: status + price, received: '2026-12-01', customer: '', phone: '', item: '', category: 'elektronik', problem: '', status, estimate: 0, price, paid: true, done_date: picked_date, picked_date, warranty_days: 0, weight_kg, note: '', created_at: '' });
  const th = (source, cost, status, sold_price, weight_kg) => ({ id: source + status, date_in: '2026-11-01', name: '', category: 'pakaian', source, consignor: '', cost, price: 0, weight_kg, status, sold_date: '2026-12-05', sold_price, note: '', created_at: '' });
  const s = summarizeSrv(
    { start: '2026-12-01', end: '2027-01-01' },
    [rep('diambil', 75000, '2026-12-03', 2.5), rep('selesai', 0, '2026-12-04', 1), rep('dikerjakan', 50000, null, 9), rep('diambil', 10, '2026-11-30', 9)],
    [rent('a', 't', 1, '2026-12-02', '2026-12-03')],
    [th('donasi', 0, 'terjual', 30000, 0.4), th('titip', 60000, 'terjual', 100000, 0.6), th('beli', 0, 'disalurkan', null, 1)],
  );
  assert.equal(s.repairs, 2);
  assert.equal(s.free, 1);
  assert.equal(s.income, 75000 + 100000 + 130000);
  assert.equal(s.consignorDue, 60000);
  assert.equal(s.thriftCost, 60000);
  assert.equal(s.savedKg, 5.5);
  assert.equal(s.rentDays, 2);
});
