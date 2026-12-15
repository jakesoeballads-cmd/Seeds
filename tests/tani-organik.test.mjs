// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { certStatus, conversionMonths, lotBalances, summarizeOg, suggestLotCode } from '../lib/tani-organik.ts';

test('kode lot usulan unik', () => {
  assert.equal(suggestLotCode('Beras organik', '2026-12-15', []), 'BER-261215-1');
  assert.equal(suggestLotCode('beras', '2026-12-15', ['ber-261215-1', 'BER-261215-2']), 'BER-261215-3');
  assert.equal(suggestLotCode('É', '2026-01-02', []), 'EXX-260102-1');
});

test('status sertifikat dan masa konversi', () => {
  assert.equal(certStatus({ expires: null }, '2026-12-15').state, 'open');
  assert.deepEqual(certStatus({ expires: '2026-12-14' }, '2026-12-15'), { state: 'expired', days: -1 });
  assert.equal(certStatus({ expires: '2027-02-13' }, '2026-12-15').state, 'soon');
  assert.equal(certStatus({ expires: '2027-02-14' }, '2026-12-15').state, 'ok');
  assert.equal(conversionMonths('2025-06-20', '2026-12-15'), 17);
  assert.equal(conversionMonths('2025-06-15', '2026-12-15'), 18);
  assert.equal(conversionMonths(null, '2026-12-15'), 0);
});

const lot = (id, crop, date, kg) => ({ id, code: id, land_id: null, crop, date, kg, grade: '', note: '', created_at: '' });
const sale = (lot_id, date, kg, amount, channel = 'toko', buyer = 'Toko A') => ({ id: lot_id + date + kg, lot_id, date, buyer, channel, kg, amount, note: '', created_at: '' });
const input = (kind, date, source, allowed = true) => ({ id: kind + date, date, land_id: null, kind, product: 'x', source, supplier: '', quantity: 1, unit: 'kg', allowed, note: '', created_at: '' });

test('sisa lot dan rekap tahunan', () => {
  const lots = [lot('a', 'beras organik', '2026-03-01', 100), lot('b', 'Beras Organik', '2026-07-01', 50.5), lot('c', 'Cabai', '2025-12-30', 10)];
  const sales = [sale('a', '2026-03-05', 60, 900000), sale('a', '2026-04-01', 30.25, 450000, 'pasar', ' toko a '), sale('c', '2026-01-02', 4, 120000, 'langsung', 'Bu Rina')];
  const bal = lotBalances(lots, sales);
  assert.deepEqual(bal.a, { sold: 90.25, left: 9.75 });
  assert.deepEqual(bal.b, { sold: 0, left: 50.5 });
  const s = summarizeOg({ start: '2026-01-01', end: '2027-01-01' }, lots, sales, [input('pupuk', '2026-02-01', 'buat_sendiri'), input('pestisida', '2026-02-10', 'beli', false), input('benih', '2026-02-11', 'buat_sendiri'), input('pupuk', '2025-02-01', 'beli')]);
  assert.equal(s.kg, 150.5);
  assert.equal(s.soldKg, 94.25);
  assert.equal(s.amount, 1470000);
  assert.equal(s.buyers, 2);
  assert.deepEqual(s.crops.map((c) => [c.crop, c.lots, c.kg, c.soldKg]), [['Beras organik', 2, 150.5, 90.25], ['Cabai', 0, 0, 4]]);
  assert.equal(s.channels.toko.kg, 60);
  assert.equal(s.months[2], 100);
  assert.equal(s.nInputs, 3);
  assert.equal(s.ownShare, 67);
  assert.equal(s.notAllowed.length, 1);
});
