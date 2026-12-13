// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLedger, cleanSearch, monthRange, nextCode, summarize, toCsv } from '../lib/bank-sampah.ts';

test('rentang bulan, termasuk pergantian tahun dan masukan tidak valid', () => {
  assert.deepEqual(monthRange('2026-12', '2026-05-01'), { ym: '2026-12', start: '2026-12-01', end: '2027-01-01', prev: '2026-11', next: '2027-01' });
  assert.equal(monthRange('2026-01', '2026-05-01').prev, '2025-12');
  assert.equal(monthRange('2026-13', '2026-05-09').ym, '2026-05');
  assert.equal(monthRange(null, '2026-05-09').start, '2026-05-01');
});

test('buku tabungan: urut tanggal dengan saldo berjalan', () => {
  const rows = buildLedger(
    [
      { id: 'd2', customer_id: 'c', date: '2026-12-05', note: '', total: 5000, created_at: '2026-12-05T02:00:00Z' },
      { id: 'd1', customer_id: 'c', date: '2026-12-01', note: '', total: 10000, created_at: '2026-12-01T02:00:00Z' },
    ],
    [{ id: 'p1', customer_id: 'c', date: '2026-12-03', amount: 4000, note: '', created_at: '2026-12-03T02:00:00Z' }],
  );
  assert.deepEqual(rows.map((r) => [r.id, r.balance]), [['d1', 10000], ['p1', 6000], ['d2', 11000]]);
});

test('rekap bulanan per jenis dan satuan', () => {
  const item = (type_name, unit, quantity, amount) => ({ type_name, unit, quantity, price: 0, amount });
  const s = summarize(
    [
      { id: 'a', customer_id: 'c1', date: '2026-12-01', note: '', total: 9000, created_at: '', items: [item('PET', 'kg', 2.5, 7500), item('Kardus', 'kg', 1, 1500)] },
      { id: 'b', customer_id: 'c1', date: '2026-12-02', note: '', total: 1200, created_at: '', items: [item('PET', 'kg', 0.1, 300), item('Botol kaca', 'pcs', 3, 900)] },
    ],
    [{ id: 'p', customer_id: 'c1', date: '2026-12-03', amount: 2000, note: '', created_at: '' }],
  );
  assert.deepEqual(s.byUnit, { kg: 3.6, pcs: 3 });
  assert.equal(s.byType[0].name, 'PET');
  assert.equal(s.byType[0].quantity, 2.6);
  assert.equal(s.depositTotal, 10200);
  assert.equal(s.payoutTotal, 2000);
  assert.equal(s.activeCustomers, 1);
});

test('nomor nasabah berikutnya', () => {
  assert.equal(nextCode([]), '001');
  assert.equal(nextCode(['001', '009', 'A-2']), '010');
});

test('CSV: BOM, petik, dan teks yang mirip rumus Excel', () => {
  const csv = toCsv([['Nama', 'Nilai'], ['Bu "Sari"; RT 3', 1500], ['=HYPERLINK("x")', -5], ['Kardus', 2.5]]);
  assert.ok(csv.startsWith('﻿'));
  assert.ok(csv.includes('"Bu ""Sari""; RT 3";1500'));
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")";-5`));
  assert.ok(csv.includes('Kardus;2,5\r\n'));
});

test('teks pencarian dibersihkan', () => {
  assert.equal(cleanSearch(' Sari,(or)*% '), 'Sari or');
});
