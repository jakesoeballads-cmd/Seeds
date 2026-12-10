// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSafeUrl, summarizeAdw, yearRange } from '../lib/adiwiyata.ts';

test('rentang tahun dan masukan tidak valid', () => {
  assert.deepEqual(yearRange('2025', '2026-12-10'), { year: 2025, start: '2025-01-01', end: '2026-01-01' });
  assert.equal(yearRange('abc', '2026-12-10').year, 2026);
});

test('rekap tahunan: komponen, topik, per bulan, total catatan', () => {
  const act = (date, component, topic, participants, o = {}) => ({ id: date, date, title: 'x', component, topic, participants, in_lesson: false, partner: '', description: '', evidence_url: '', created_at: '', ...o });
  const rec = (date, kind, quantity) => ({ id: date + kind, date, kind, quantity, note: '', created_at: '' });
  const s = summarizeAdw(
    [act('2026-01-10', 'perawatan', 'sampah', 30, { in_lesson: true }), act('2026-01-20', 'kreatif', 'sampah', 10, { evidence_url: 'https://x' }), act('2026-03-05', 'pemanfaatan', 'tanaman', 40)],
    [rec('2026-01-31', 'kompos', 12.5), rec('2026-01-15', 'kompos', 2.25), rec('2026-03-01', 'listrik', 900)],
  );
  assert.equal(s.activities, 3);
  assert.equal(s.participants, 80);
  assert.equal(s.inLesson, 1);
  assert.equal(s.withEvidence, 1);
  assert.deepEqual(s.byComponent, { perawatan: 1, kreatif: 1, pemanfaatan: 1 });
  assert.deepEqual(s.byTopic, { sampah: 2, tanaman: 1 });
  assert.deepEqual(s.totals, { kompos: 14.75, listrik: 900 });
  assert.equal(s.months[0].activities, 2);
  assert.equal(s.months[0].values.kompos, 14.75);
  assert.equal(s.months[2].values.listrik, 900);
});

test('tautan bukti hanya http(s)', () => {
  assert.ok(isSafeUrl('https://drive.google.com/x'));
  assert.ok(!isSafeUrl('javascript:alert(1)'));
});
