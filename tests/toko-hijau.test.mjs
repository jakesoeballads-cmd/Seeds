// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lowStock, summarizeShop } from '../lib/toko-hijau.ts';

const it = (product_name, unit, quantity, amount, local = false, own_container = false) => ({ product_id: product_name, product_name, unit, local, quantity, price: 0, amount, own_container });

test('rekap toko: omzet, isi ulang, produk lokal, cara bayar, per hari', () => {
  const s = summarizeShop(
    [
      { id: 'a', date: '2026-12-01', method: 'tunai', note: '', total: 70000, created_at: '', items: [it('Sabun curah', 'liter', 1.5, 45000, false, true), it('Sedotan bambu', 'pcs', 5, 25000, true)] },
      { id: 'b', date: '2026-12-01', method: 'qris', note: '', total: 36000, created_at: '', items: [it('Beras lokal', 'kg', 2, 36000, true, true)] },
      { id: 'c', date: '2026-12-03', method: 'qris', note: '', total: 15000, created_at: '', items: [it('Sabun curah', 'liter', 0.5, 15000, false, false)] },
    ],
    [{ id: 'r', product_id: 'x', product_name: 'x', unit: 'kg', supplier_name: '', date: '2026-12-01', quantity: 10, cost: 100000, note: '', created_at: '' }],
  );
  assert.equal(s.revenue, 121000);
  assert.equal(s.sales, 3);
  assert.equal(s.avg, 40333);
  assert.equal(s.containers, 2);
  assert.deepEqual(s.refillQty, { liter: 1.5, kg: 2 });
  assert.equal(s.localRevenue, 61000);
  assert.deepEqual(s.byMethod, { tunai: 70000, qris: 51000 });
  assert.equal(s.byProduct[0].name, 'Sabun curah');
  assert.equal(s.byProduct[0].quantity, 2);
  assert.equal(s.restockCost, 100000);
  assert.deepEqual(s.days, [{ date: '2026-12-01', amount: 106000 }, { date: '2026-12-03', amount: 15000 }]);
});

test('stok menipis: aktif, di bawah atau sama dengan minimum, paling kritis dulu', () => {
  const p = (name, stock, min_stock, active = true) => ({ id: name, name, unit: 'pcs', price: 0, refill: false, local: false, supplier_id: null, stock, min_stock, active });
  assert.deepEqual(lowStock([p('A', 5, 5), p('B', -2, 3), p('C', 10, 3), p('D', 0, 1, false)]).map((x) => x.name), ['B', 'A']);
});
