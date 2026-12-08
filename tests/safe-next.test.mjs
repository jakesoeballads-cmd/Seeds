// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeNext } from '../lib/safe-next.ts';

test('path internal diteruskan apa adanya', () => {
  assert.equal(safeNext('/kegiatan/abc?tab=1#foto'), '/kegiatan/abc?tab=1#foto');
  assert.equal(safeNext('/atur-password', '/x'), '/atur-password');
});

test('tujuan ke situs lain ditolak', () => {
  for (const bad of ['//evil.com', '/\\evil.com', '/\\/evil.com', '/\tevil.com', '/\t/evil.com', 'https://evil.com', 'evil.com', '', null, undefined]) {
    assert.equal(safeNext(bad), '/dashboard', String(bad));
  }
});
