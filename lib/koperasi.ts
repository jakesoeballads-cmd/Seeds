/**
 * Buku koperasi: modul dashboard untuk koperasi hijau dan BUMDes.
 * Tabel dan aturan database ada di supabase/tahap19-koperasi.sql.
 * File ini tanpa import alias agar bisa diuji langsung dengan `npm test`.
 */

/** Bidang profil (lib/entities.ts) yang memunculkan kartu Buku koperasi di dashboard. */
export const KOP_FIELDS = ['koperasi_bumdes'];

export const KOP_KINDS = ['pokok', 'wajib', 'sukarela'] as const;
export type KopKind = (typeof KOP_KINDS)[number];

export type KopSettings = { pokok: number; wajib: number; loan_rate: number; shu_modal: number; shu_usaha: number };
export const KOP_DEFAULTS: KopSettings = { pokok: 100000, wajib: 20000, loan_rate: 1, shu_modal: 20, shu_usaha: 25 };

export type KopMember = { id: string; number: string; name: string; phone: string; address: string; joined: string | null; active: boolean };
export type KopSaving = { id: string; member_id: string; date: string; kind: KopKind; direction: 'setor' | 'tarik'; amount: number; note: string; created_at: string };
export type KopLoan = { id: string; member_id: string; date: string; principal: number; rate: number; months: number; purpose: string; created_at: string };
export type KopRepayment = { id: string; loan_id: string; date: string; amount: number; note: string; created_at: string };
export type KopUnit = { id: string; name: string; active: boolean };
export type KopLedger = { id: string; unit_id: string | null; date: string; direction: 'pendapatan' | 'biaya'; amount: number; note: string; created_at: string };

export function isMissingKopTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST202' || /kop_|schema cache/i.test(error.message ?? '');
}

/** Jasa (bunga flat) seluruh masa pinjaman, dibulatkan ke rupiah; sama dengan hitungan di database. */
export const loanInterest = (l: Pick<KopLoan, 'principal' | 'rate' | 'months'>) => Math.round((l.principal * Number(l.rate) * l.months) / 100);

/** Angsuran per bulan (pokok + jasa dibagi tenor), dibulatkan ke atas ke ratusan rupiah. */
export const monthlyInstallment = (l: Pick<KopLoan, 'principal' | 'rate' | 'months'>) => Math.ceil((l.principal + loanInterest(l)) / l.months / 100) * 100;

/** Bagian jasa dari satu pembayaran, sebanding dengan porsi jasa dalam total pinjaman. */
export const interestPart = (l: Pick<KopLoan, 'principal' | 'rate' | 'months'>, amount: number) => {
  const i = loanInterest(l);
  return i === 0 ? 0 : Math.round((amount * i) / (l.principal + i));
};

/** Tambah n bulan ke tanggal YYYY-MM-DD (tanggal dipangkas ke akhir bulan bila perlu). */
export function addMonths(date: string, n: number) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

/** Status satu pinjaman: total tagihan, sudah dibayar, sisa, angsuran per bulan, jatuh tempo berikutnya, menunggak. */
export function loanStatus(l: KopLoan, repayments: KopRepayment[], today: string) {
  const interest = loanInterest(l);
  const due = l.principal + interest;
  const paid = repayments.filter((r) => r.loan_id === l.id).reduce((s, r) => s + r.amount, 0);
  const left = Math.max(0, due - paid);
  const monthly = monthlyInstallment(l);
  // Berapa bulan yang sudah lewat jatuh tempo (angsuran pertama sebulan setelah pinjam).
  let monthsDue = 0;
  while (monthsDue < l.months && addMonths(l.date, monthsDue + 1) <= today) monthsDue++;
  const shouldHavePaid = Math.min(due, monthsDue * monthly);
  const arrears = Math.max(0, shouldHavePaid - paid);
  const paidMonths = Math.min(l.months, Math.floor(paid / monthly));
  return {
    interest,
    due,
    paid,
    left,
    monthly,
    done: left === 0,
    arrears,
    next: left === 0 ? null : addMonths(l.date, paidMonths + 1),
    end: addMonths(l.date, l.months),
  };
}

/** Saldo simpanan per anggota per jenis, sampai tanggal `until` (eksklusif) bila diberikan. */
export function savingBalances(rows: KopSaving[], until?: string) {
  const out: Record<string, Record<KopKind, number> & { total: number }> = {};
  for (const r of rows) {
    if (until && r.date >= until) continue;
    const b = (out[r.member_id] ??= { pokok: 0, wajib: 0, sukarela: 0, total: 0 });
    const v = r.direction === 'setor' ? r.amount : -r.amount;
    b[r.kind] += v;
    b.total += v;
  }
  return out;
}

/** Total simpanan semua anggota per jenis. */
export function savingTotals(rows: KopSaving[]) {
  const t: Record<KopKind, number> & { total: number } = { pokok: 0, wajib: 0, sukarela: 0, total: 0 };
  for (const b of Object.values(savingBalances(rows))) for (const k of [...KOP_KINDS, 'total'] as const) t[k] += b[k];
  return t;
}

/** Bulan-bulan (YYYY-MM) sejak anggota masuk sampai bulan ini yang belum ada setoran wajibnya. */
export function wajibArrears(member: Pick<KopMember, 'id' | 'joined'>, rows: KopSaving[], today: string, wajib: number) {
  if (!member.joined || wajib <= 0) return 0;
  const paid = rows.filter((r) => r.member_id === member.id && r.kind === 'wajib').reduce((s, r) => s + (r.direction === 'setor' ? r.amount : -r.amount), 0);
  const [y0, m0] = member.joined.split('-').map(Number);
  const [y1, m1] = today.split('-').map(Number);
  const months = Math.max(0, (y1 - y0) * 12 + (m1 - m0) + 1);
  return Math.max(0, months * wajib - paid);
}

/**
 * SHU satu tahun: pendapatan usaha - biaya usaha + jasa pinjaman yang diterima.
 * Jasa modal dibagi menurut saldo simpanan akhir tahun, jasa anggota menurut jasa pinjaman yang dibayar tahun itu.
 * Sisanya (cadangan, pengurus, dana sosial, dll.) dibagi sesuai AD/ART dan tidak dihitung per anggota di sini.
 */
export function computeShu(
  year: { start: string; end: string },
  s: Pick<KopSettings, 'shu_modal' | 'shu_usaha'>,
  ledger: KopLedger[],
  loans: KopLoan[],
  repayments: KopRepayment[],
  savings: KopSaving[],
) {
  const inYear = (d: string) => d >= year.start && d < year.end;
  let income = 0;
  let cost = 0;
  const byUnit: Record<string, { pendapatan: number; biaya: number }> = {};
  for (const r of ledger) {
    if (!inYear(r.date)) continue;
    const u = (byUnit[r.unit_id ?? ''] ??= { pendapatan: 0, biaya: 0 });
    u[r.direction] += r.amount;
    if (r.direction === 'pendapatan') income += r.amount;
    else cost += r.amount;
  }
  const loanById = new Map(loans.map((l) => [l.id, l]));
  const interestByMember: Record<string, number> = {};
  let interest = 0;
  for (const r of repayments) {
    if (!inYear(r.date)) continue;
    const l = loanById.get(r.loan_id);
    if (!l) continue;
    const i = interestPart(l, r.amount);
    interest += i;
    interestByMember[l.member_id] = (interestByMember[l.member_id] ?? 0) + i;
  }
  const shu = income - cost + interest;
  const pool = Math.max(0, shu);
  const modalPool = Math.round((pool * Number(s.shu_modal)) / 100);
  const usahaPool = Math.round((pool * Number(s.shu_usaha)) / 100);
  const bal = savingBalances(savings, year.end);
  const totalSaving = Object.values(bal).reduce((t, b) => t + Math.max(0, b.total), 0);
  const ids = new Set([...Object.keys(bal), ...Object.keys(interestByMember)]);
  const members = [...ids]
    .map((id) => {
      const saving = Math.max(0, bal[id]?.total ?? 0);
      const paidInterest = interestByMember[id] ?? 0;
      const modal = totalSaving ? Math.round((modalPool * saving) / totalSaving) : 0;
      const usaha = interest ? Math.round((usahaPool * paidInterest) / interest) : 0;
      return { member_id: id, saving, interest: paidInterest, modal, usaha, total: modal + usaha };
    })
    .filter((m) => m.saving || m.interest)
    .sort((a, b) => b.total - a.total);
  return { income, cost, interest, shu, modalPool, usahaPool, rest: pool - modalPool - usahaPool, byUnit, totalSaving, members };
}
