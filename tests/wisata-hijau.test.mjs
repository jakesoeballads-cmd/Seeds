// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, quotaGrid, summarizeEco } from '../lib/wisata-hijau.ts';

const bk = (o) => ({ id: 'x', package_id: 'p1', package_name: 'Mangrove', price: 100000, visit_date: '2026-12-01', guest_name: 'A', guest_phone: '', origin: '', guests: 1, total: 100000, status: 'datang', paid: true, note: '', trees: 0, waste_kg: 0, conservation: 0, created_at: '', shares: [], ...o });

test('tambah hari, termasuk pergantian bulan dan tahun', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('kuota per tanggal: batal tidak dihitung, tanpa batas = null', () => {
  const pk = [
    { id: 'p1', name: 'Mangrove', duration: '', price: 0, capacity: 10, green_activity: '', active: true },
    { id: 'p2', name: 'Homestay', duration: '', price: 0, capacity: 0, green_activity: '', active: true },
  ];
  const g = quotaGrid(pk, [bk({ guests: 6 }), bk({ guests: 4, status: 'dipesan' }), bk({ guests: 5, status: 'batal' }), bk({ guests: 3, visit_date: '2026-12-02' })], '2026-12-01', 3);
  assert.deepEqual(g.dates, ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual(g.rows[0].cells.map((c) => c.left), [0, 7, 10]);
  assert.equal(g.rows[1].cells[0].left, null);
});

test('rekap bulanan: hanya yang datang, bagian warga, dampak, belum lunas', () => {
  const share = (id, role, amount) => ({ partner_id: id, partner_name: id, partner_role: role, amount });
  const s = summarizeEco([
    bk({ guests: 10, total: 1000000, origin: 'Jakarta', trees: 10, waste_kg: 2.5, conservation: 50000, shares: [share('made', 'pemandu', 200000), share('bu', 'homestay', 300000)] }),
    bk({ package_name: 'Homestay', guests: 2, total: 500000, paid: false, origin: 'Jakarta', shares: [share('bu', 'homestay', 250000)] }),
    bk({ guests: 4, total: 400000, status: 'dipesan', paid: false }),
    bk({ guests: 9, total: 900000, status: 'batal', trees: 99 }),
  ]);
  assert.equal(s.done, 2);
  assert.equal(s.booked, 1);
  assert.equal(s.cancelled, 1);
  assert.equal(s.guests, 12);
  assert.equal(s.revenue, 1500000);
  assert.equal(s.unpaid, 900000);
  assert.equal(s.local, 750000);
  assert.equal(s.localPct, 0.5);
  assert.equal(s.trees, 10);
  assert.equal(s.wasteKg, 2.5);
  assert.deepEqual(s.byPartner.map((r) => [r.id, r.visits, r.amount]), [['bu', 2, 550000], ['made', 1, 200000]]);
  assert.deepEqual(s.byRole, { pemandu: 200000, homestay: 550000 });
  assert.deepEqual(s.origins, [{ origin: 'Jakarta', guests: 12 }]);
  assert.equal(s.byPackage[0].name, 'Mangrove');
});
