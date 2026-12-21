import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Database menolak tanggal di luar 2000–2100 (supabase/tahap30-pengaman-input.sql).
// Setiap input tanggal harus punya max agar pengguna dapat pesan yang jelas dari browser, bukan error database.
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.tsx') ? [join(dir, e.name)] : []);

test('setiap input tanggal punya batas max', () => {
  const tanpaMax = [...files('components'), ...files('app')].flatMap((f) =>
    readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('type="date"') && !/\bmax=/.test(l)).map((l) => `${f}: ${l.trim()}`));
  assert.deepEqual(tanpaMax, []);
});
