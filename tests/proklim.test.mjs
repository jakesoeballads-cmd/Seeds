// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pkGroupOf, summarizePk } from '../lib/proklim.ts';

test('kelompok komponen ProKlim', () => {
  assert.equal(pkGroupOf('ketahanan_pangan'), 'adaptasi');
  assert.equal(pkGroupOf('energi'), 'mitigasi');
  assert.equal(pkGroupOf('kelembagaan'), 'kelembagaan');
});

test('rekap: cakupan komponen, capaian, kelompok, lokasi, sumber dana', () => {
  const act = (component, o = {}) => ({ id: component, date: '2026-05-01', title: 'x', component, location: '', group_id: null, participants: 10, funding: '', description: '', evidence_url: '', created_at: '', ...o });
  const out = (indicator, quantity) => ({ id: indicator + quantity, date: '2026-05-01', indicator, quantity, location: '', note: '', created_at: '' });
  const s = summarizePk(
    [act('tutupan_vegetasi', { group_id: 'g1', location: 'RW 03', funding: 'Swadaya' }), act('tutupan_vegetasi', { location: 'RW 03', funding: 'Dana desa' }), act('ketahanan_pangan', { group_id: 'g1', location: 'RW 01', funding: 'Swadaya' }), act('kelembagaan')],
    [out('pohon', 50), out('pohon', 25.5), out('biopori', 40)],
  );
  assert.equal(s.actions, 4);
  assert.equal(s.participants, 40);
  assert.deepEqual(s.covered, { adaptasi: 1, mitigasi: 1 });
  assert.deepEqual(s.totals, { pohon: 75.5, biopori: 40 });
  assert.deepEqual(s.byGroup, { g1: 2 });
  assert.deepEqual(s.locations, [{ location: 'RW 03', actions: 2 }, { location: 'RW 01', actions: 1 }]);
  assert.deepEqual(s.funding[0], { funding: 'Swadaya', actions: 2 });
});
