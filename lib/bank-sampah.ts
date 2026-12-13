/**
 * Buku bank sampah: modul dashboard untuk bank sampah, TPS3R, dan pengepul.
 * Tabel dan fungsi database ada di supabase/tahap13-bank-sampah.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

export const WASTE_UNITS = ['kg', 'pcs', 'liter'] as const;
export type WasteUnit = (typeof WASTE_UNITS)[number];

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku bank sampah di dashboard. */
export const WASTE_FIELDS = ['bank_sampah', 'tps3r', 'pengepul', 'daur_ulang', 'kompos_maggot'];

/** Contoh jenis sampah untuk memulai. Harga hanya perkiraan, pemilik menyesuaikan. */
export const WASTE_TEMPLATE: { name: string; unit: WasteUnit; price: number }[] = [
  { name: 'Botol plastik PET', unit: 'kg', price: 3000 },
  { name: 'Gelas plastik', unit: 'kg', price: 2500 },
  { name: 'Plastik campur', unit: 'kg', price: 500 },
  { name: 'Kardus', unit: 'kg', price: 1500 },
  { name: 'Kertas HVS', unit: 'kg', price: 2000 },
  { name: 'Koran dan majalah', unit: 'kg', price: 1500 },
  { name: 'Besi', unit: 'kg', price: 3000 },
  { name: 'Aluminium dan kaleng', unit: 'kg', price: 8000 },
  { name: 'Botol kaca', unit: 'pcs', price: 200 },
  { name: 'Minyak jelantah', unit: 'liter', price: 4000 },
];

export type WasteType = { id: string; name: string; unit: WasteUnit; price: number; active: boolean };
export type WasteCustomer = { id: string; code: string; name: string; phone: string; address: string; active: boolean; created_at: string };
export type WasteBalance = { customer_id: string; deposited: number; paid_out: number; balance: number; last_date: string | null };
export type DepositItem = { type_name: string; unit: string; quantity: number; price: number; amount: number };
export type Deposit = { id: string; customer_id: string; date: string; note: string; total: number; created_at: string; items?: DepositItem[] };
export type Payout = { id: string; customer_id: string; date: string; amount: number; note: string; created_at: string };

/** Satu baris buku tabungan: setoran (+) atau penarikan (-), dengan saldo berjalan. */
export type LedgerRow = {
  kind: 'deposit' | 'payout';
  id: string;
  customer_id: string;
  date: string;
  created_at: string;
  amount: number;
  note: string;
  items: DepositItem[];
  balance: number;
};

/** Tabel belum ada: tahap13 belum dijalankan di Supabase. */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /waste_|schema cache/i.test(error.message ?? '');
}

/** "2026-12" → rentang tanggal [awal, awal bulan berikutnya). Bulan tidak valid → bulan dari `today`. */
export function monthRange(ym: string | null | undefined, today: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(ym ?? '');
  let y = Number(m?.[1]);
  let mo = Number(m?.[2]);
  if (!m || mo < 1 || mo > 12 || y < 2000 || y > 2100) {
    y = Number(today.slice(0, 4));
    mo = Number(today.slice(5, 7));
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const ny = mo === 12 ? y + 1 : y;
  const nm = mo === 12 ? 1 : mo + 1;
  const py = mo === 1 ? y - 1 : y;
  const pm = mo === 1 ? 12 : mo - 1;
  return { ym: `${y}-${pad(mo)}`, start: `${y}-${pad(mo)}-01`, end: `${ny}-${pad(nm)}-01`, prev: `${py}-${pad(pm)}`, next: `${ny}-${pad(nm)}` };
}

/** Tanggal hari ini (YYYY-MM-DD) di zona waktu tertentu, bawaan WIB. */
export function todayIn(timeZone = 'Asia/Jakarta', now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Gabungkan setoran dan penarikan menjadi buku tabungan, urut lama ke baru, dengan saldo berjalan. */
export function buildLedger(deposits: Deposit[], payouts: Payout[]): LedgerRow[] {
  const rows: Omit<LedgerRow, 'balance'>[] = [
    ...deposits.map((d) => ({ kind: 'deposit' as const, id: d.id, customer_id: d.customer_id, date: d.date, created_at: d.created_at, amount: d.total, note: d.note, items: d.items ?? [] })),
    ...payouts.map((p) => ({ kind: 'payout' as const, id: p.id, customer_id: p.customer_id, date: p.date, created_at: p.created_at, amount: -p.amount, note: p.note, items: [] })),
  ];
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
  let bal = 0;
  return rows.map((r) => ({ ...r, balance: (bal += r.amount) }));
}

export type MonthReport = {
  byType: { name: string; unit: string; quantity: number; amount: number }[];
  byUnit: Record<string, number>;
  depositTotal: number;
  payoutTotal: number;
  depositCount: number;
  payoutCount: number;
  activeCustomers: number;
};

/** Rekap satu bulan dari setoran (dengan rincian) dan penarikan di bulan itu. */
export function summarize(deposits: Deposit[], payouts: Payout[]): MonthReport {
  const types = new Map<string, { name: string; unit: string; quantity: number; amount: number }>();
  const byUnit: Record<string, number> = {};
  for (const d of deposits) {
    for (const it of d.items ?? []) {
      const key = `${it.type_name}\u0000${it.unit}`;
      const row = types.get(key) ?? { name: it.type_name, unit: it.unit, quantity: 0, amount: 0 };
      row.quantity = round2(row.quantity + Number(it.quantity));
      row.amount += it.amount;
      types.set(key, row);
      byUnit[it.unit] = round2((byUnit[it.unit] ?? 0) + Number(it.quantity));
    }
  }
  return {
    byType: [...types.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
    byUnit,
    depositTotal: deposits.reduce((s, d) => s + d.total, 0),
    payoutTotal: payouts.reduce((s, p) => s + p.amount, 0),
    depositCount: deposits.length,
    payoutCount: payouts.length,
    activeCustomers: new Set(deposits.map((d) => d.customer_id)).size,
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Nomor nasabah berikutnya: angka terbesar + 1, diisi nol sampai 3 digit. */
export function nextCode(codes: string[]) {
  const max = codes.reduce((m, c) => (/^\d+$/.test(c) ? Math.max(m, Number(c)) : m), 0);
  return String(max + 1).padStart(3, '0');
}

/** Satu sel CSV. Teks yang diawali = + - @ diberi petik agar tidak dijalankan sebagai rumus di Excel. */
function cell(v: string | number | null | undefined) {
  if (v == null) return '';
  // Desimal pakai koma agar terbaca sebagai angka di Excel/Sheets berbahasa Indonesia.
  if (typeof v === 'number') return String(v).replace('.', ',');
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * CSV dengan BOM (agar Excel membaca UTF-8) dan pemisah titik koma: Excel dengan setelan
 * Indonesia memakai koma sebagai tanda desimal, jadi file berpemisah koma terbaca satu kolom.
 * ponytail: format Indonesia saja; tambah pilihan format bila ada pengguna Excel berbahasa Inggris.
 */
export function toCsv(rows: (string | number | null | undefined)[][]) {
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

/** Teks pencarian aman untuk filter PostgREST `or(...)`: buang karakter pemisah filter. */
export function cleanSearch(q: string) {
  return q.replace(/[,()*%\\:."']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}
