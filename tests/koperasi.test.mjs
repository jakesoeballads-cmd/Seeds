// Jalankan: npm test  (Node ≥ 22.18 membaca file .ts langsung)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, computeShu, interestPart, loanInterest, loanStatus, monthlyInstallment, savingBalances, wajibArrears } from '../lib/koperasi.ts';

const loan = { id: 'L', member_id: 'a', date: '2026-01-31', principal: 1000000, rate: 1, months: 10, purpose: '', created_at: '' };
const pay = (amount, date = '2026-03-01') => ({ id: 'r' + amount, loan_id: 'L', date, amount, note: '', created_at: '' });

test('jasa flat, angsuran, dan bagian jasa', () => {
  assert.equal(loanInterest(loan), 100000);
  assert.equal(monthlyInstallment(loan), 110000);
  assert.equal(interestPart(loan, 110000), 10000);
  assert.equal(interestPart({ ...loan, rate: 0 }, 110000), 0);
});

test('tambah bulan memangkas ke akhir bulan', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-11-15', 3), '2027-02-15');
});

test('status pinjaman: sisa, tunggakan, jatuh tempo berikutnya', () => {
  const s = loanStatus(loan, [pay(110000)], '2026-04-01');
  assert.equal(s.due, 1100000);
  assert.equal(s.left, 990000);
  assert.equal(s.arrears, 110000); // jatuh tempo 28 Feb dan 31 Mar = 220.000, dibayar 110.000
  assert.equal(s.next, '2026-03-31');
  assert.equal(loanStatus(loan, [pay(1100000)], '2026-04-01').done, true);
});

test('saldo simpanan per anggota dan tunggakan wajib', () => {
  const rows = [
    { id: '1', member_id: 'a', date: '2026-01-05', kind: 'pokok', direction: 'setor', amount: 100000, note: '', created_at: '' },
    { id: '2', member_id: 'a', date: '2026-01-05', kind: 'wajib', direction: 'setor', amount: 40000, note: '', created_at: '' },
    { id: '3', member_id: 'a', date: '2026-02-05', kind: 'sukarela', direction: 'setor', amount: 50000, note: '', created_at: '' },
    { id: '4', member_id: 'a', date: '2027-01-02', kind: 'sukarela', direction: 'tarik', amount: 20000, note: '', created_at: '' },
  ];
  assert.deepEqual(savingBalances(rows, '2027-01-01').a, { pokok: 100000, wajib: 40000, sukarela: 50000, total: 190000 });
  assert.equal(savingBalances(rows).a.total, 170000);
  assert.equal(wajibArrears({ id: 'a', joined: '2026-01-10' }, rows, '2026-04-20', 20000), 40000);
});

test('SHU dibagi menurut simpanan dan jasa pinjaman', () => {
  const sv = (member_id, amount) => ({ id: member_id, member_id, date: '2026-01-01', kind: 'pokok', direction: 'setor', amount, note: '', created_at: '' });
  const r = computeShu(
    { start: '2026-01-01', end: '2027-01-01' },
    { shu_modal: 20, shu_usaha: 25 },
    [
      { id: 'x', unit_id: 'u', date: '2026-05-01', direction: 'pendapatan', amount: 1000000, note: '', created_at: '' },
      { id: 'y', unit_id: 'u', date: '2026-05-02', direction: 'biaya', amount: 220000, note: '', created_at: '' },
      { id: 'z', unit_id: 'u', date: '2025-05-02', direction: 'pendapatan', amount: 999, note: '', created_at: '' },
    ],
    [loan],
    [pay(220000)],
    [sv('a', 300000), sv('b', 100000)],
  );
  assert.equal(r.interest, 20000);
  assert.equal(r.shu, 800000);
  assert.equal(r.modalPool, 160000);
  assert.equal(r.usahaPool, 200000);
  assert.deepEqual(r.members.map((m) => [m.member_id, m.modal, m.usaha]), [['a', 120000, 200000], ['b', 40000, 0]]);
});
