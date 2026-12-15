// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeEt, unitStatus } from '../lib/energi.ts';

const u = (id, kind, capacity, households = 0, active = true) => ({ id, name: id, kind, capacity, installed: null, place: '', households, active });
const r = (unit_id, date, amount, days = 1) => ({ id: unit_id + date, unit_id, date, amount, days, note: '', created_at: '' });
const m = (unit_id, date, kind, downtime_h = 0, cost = 0, resolved = true) => ({ id: unit_id + date + kind, unit_id, date, kind, downtime_h, cost, resolved, note: '', created_at: '' });

test('status unit: rata-rata per hari, per kW, gangguan terbuka, catatan lama', () => {
  const units = [u('pv', 'surya', 5), u('bg', 'biogas', 6), u('mh', 'mikrohidro', 10)];
  const readings = [r('pv', '2026-12-10', 140, 7), r('pv', '2026-12-03', 126, 7), r('pv', '2026-10-01', 999, 7), r('bg', '2026-12-12', 8, 4), r('mh', '2026-11-20', 1500, 7)];
  const maint = [m('mh', '2026-11-25', 'gangguan', 48, 0, false), m('pv', '2026-12-01', 'gangguan', 2, 0, true)];
  const s = unitStatus(units, readings, maint, '2026-12-15');
  assert.deepEqual(s.pv, { last: '2026-12-10', perDay: 19, perKw: 3.8, open: 0, stale: false });
  assert.deepEqual(s.bg, { last: '2026-12-12', perDay: 2, perKw: null, open: 0, stale: false });
  assert.equal(s.mh.open, 1);
  assert.equal(s.mh.stale, true);
});

test('rekap: kWh, gas, LPG, CO2, perawatan', () => {
  const units = [u('pv', 'surya', 5, 12), u('bg', 'biogas', 6, 1), u('old', 'angin', 1, 4, false)];
  const readings = [r('pv', '2026-03-01', 600, 30), r('pv', '2026-04-01', 650.5, 30), r('bg', '2026-03-05', 60, 30), r('pv', '2025-12-31', 999)];
  const maint = [m('pv', '2026-03-10', 'rutin', 1, 50000), m('pv', '2026-05-01', 'gangguan', 24, 350000, true), m('bg', '2026-06-01', 'perbaikan', 6, 120000)];
  const s = summarizeEt({ start: '2026-01-01', end: '2027-01-01' }, units, readings, maint);
  assert.equal(s.kwh, 1250.5);
  assert.equal(s.gas, 60);
  assert.equal(s.lpgKg, 27.6);
  assert.equal(s.co2Kg, 1000);
  assert.equal(s.households, 13);
  assert.equal(s.downtime, 31);
  assert.equal(s.cost, 520000);
  assert.equal(s.faults, 1);
  assert.deepEqual(s.units.pv, { amount: 1250.5, readings: 2, downtime: 25, cost: 400000, faults: 1 });
  assert.equal(s.monthsKwh[2], 600);
  assert.equal(s.monthsGas[2], 60);
});
