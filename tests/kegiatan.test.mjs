import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasEnded } from '../lib/constants.ts';

test('kegiatan dianggap selesai setelah jam selesai WIB', () => {
  const a = { date: '2026-12-10', end_time: '12:00:00' };
  assert.equal(hasEnded(a, Date.parse('2026-12-10T04:59:00Z')), false); // 11.59 WIB
  assert.equal(hasEnded(a, Date.parse('2026-12-10T05:01:00Z')), true); // 12.01 WIB
});
