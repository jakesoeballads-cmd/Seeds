// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { csvCell, decimalHours, durationMs, fromWib, mondayOf, perDay, splitHm, weekRange, wibDate, wibTime } from '../lib/worklog.ts';

test('tanggal dan jam memakai WIB', () => {
  assert.equal(wibDate('2026-11-29T18:30:00Z'), '2026-11-30'); // 01:30 WIB Senin
  assert.equal(wibTime('2026-11-29T18:30:00Z'), '01:30');
  assert.equal(fromWib('2026-11-30', '01:30'), '2026-11-29T18:30:00.000Z');
  assert.equal(fromWib('30-11-2026', '01:30'), null);
});

test('minggu dimulai Senin', () => {
  assert.equal(mondayOf('2026-11-29'), '2026-11-23'); // Minggu
  assert.equal(mondayOf('2026-11-30'), '2026-11-30'); // Senin
  const w = weekRange(undefined, Date.parse('2026-11-29T18:30:00Z'));
  assert.equal(w.monday, '2026-11-30');
  assert.equal(w.fromIso, '2026-11-29T17:00:00.000Z');
  assert.equal(w.toIso, '2026-12-06T17:00:00.000Z');
  assert.equal(w.days.length, 7);
  assert.equal(w.isCurrent, true);
  assert.equal(weekRange('2026-11-25').monday, '2026-11-23');
  assert.equal(weekRange('salah', Date.parse('2026-11-25T00:00:00Z')).monday, '2026-11-23');
});

test('durasi dan total', () => {
  const now = Date.parse('2026-11-30T05:00:00Z');
  assert.equal(durationMs({ started_at: '2026-11-30T03:00:00Z', ended_at: '2026-11-30T04:30:00Z' }), 90 * 60_000);
  assert.equal(durationMs({ started_at: '2026-11-30T04:00:00Z', ended_at: null }, now), 3600_000);
  assert.equal(durationMs({ started_at: '2026-11-28T00:00:00Z', ended_at: null }, now), 16 * 3600_000);
  const days = perDay([
    { started_at: '2026-11-30T02:00:00Z', ended_at: '2026-11-30T03:00:00Z' },
    { started_at: '2026-11-30T16:30:00Z', ended_at: '2026-11-30T18:00:00Z' }, // 23:30 WIB Senin
    { started_at: '2026-11-30T17:30:00Z', ended_at: '2026-11-30T18:00:00Z' }, // 00:30 WIB Selasa
  ]);
  assert.deepEqual(days, { '2026-11-30': 150 * 60_000, '2026-12-01': 30 * 60_000 });
  assert.deepEqual(splitHm(125 * 60_000 + 59_000), { h: 2, m: 5 });
  assert.equal(decimalHours(7.5 * 3600_000), '7.50');
});

test('sel CSV aman', () => {
  assert.equal(csvCell('biasa'), 'biasa');
  assert.equal(csvCell('a, "b"'), '"a, ""b"""');
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
});
