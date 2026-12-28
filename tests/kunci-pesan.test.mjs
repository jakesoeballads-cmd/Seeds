import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// JSON.parse diam-diam memakai kunci terakhir kalau ada yang dobel; teks fitur lain bisa tertimpa.
test('kunci teratas messages/*.json tidak dobel', () => {
  for (const l of ['id', 'en', 'de']) {
    const keys = [...readFileSync(`messages/${l}.json`, 'utf8').matchAll(/^ {2}"([^"]+)":/gm)].map((m) => m[1]);
    assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], l);
  }
});
