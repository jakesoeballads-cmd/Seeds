import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { computeShu, loanStatus, savingBalances } from '@/lib/koperasi';
import { getKopLedger, getKopLoans, getKopMembers, getKopRepayments, getKopSavings, getKopSettings, getKopUnits } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const KINDS = ['anggota', 'simpanan', 'pinjaman', 'usaha', 'shu'] as const;

/** Ekspor CSV: ?jenis=anggota|simpanan|pinjaman|usaha|shu&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = (KINDS as readonly string[]).includes(raw ?? '') ? (raw as (typeof KINDS)[number]) : 'anggota';
  const today = todayIn();
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), today);
  let rows: (string | number)[][];
  try {
    const members = await getKopMembers(supabase, user.id);
    const mem = new Map(members.map((m) => [m.id, m]));
    const nm = (id: string) => mem.get(id)?.name ?? '';
    const no = (id: string) => mem.get(id)?.number ?? '';
    if (kind === 'usaha') {
      const [ledger, units] = await Promise.all([getKopLedger(supabase, user.id, y), getKopUnits(supabase, user.id)]);
      const un = new Map(units.map((u) => [u.id, u.name]));
      rows = [[t('bs.date'), t('ko.unit.one'), t('rv.cash.direction'), t('bs.pay.amount'), t('bs.note')], ...ledger.reverse().map((r) => [r.date, r.unit_id ? (un.get(r.unit_id) ?? '') : t('ko.unit.general'), t('ko.dir.' + r.direction), r.amount, r.note])];
    } else if (kind === 'simpanan') {
      const sv = await getKopSavings(supabase, user.id, y);
      rows = [[t('bs.date'), t('ko.mem.numberShort'), t('ko.member'), t('ko.sav.kind'), t('rv.cash.direction'), t('bs.pay.amount'), t('bs.note')], ...sv.reverse().map((r) => [r.date, no(r.member_id), nm(r.member_id), t('ko.kind.' + r.kind), t('ko.dir.' + r.direction), r.amount, r.note])];
    } else {
      const [savings, loans, repayments] = await Promise.all([getKopSavings(supabase, user.id), getKopLoans(supabase, user.id), getKopRepayments(supabase, user.id)]);
      if (kind === 'pinjaman') {
        rows = [
          [t('bs.date'), t('ko.mem.numberShort'), t('ko.member'), t('ko.loan.principal'), t('ko.loan.rate'), t('ko.loan.months'), t('ko.loan.purpose'), t('ko.csv.due'), t('ko.csv.paid'), t('ko.csv.left'), t('ko.csv.arrears')],
          ...loans.reverse().map((l) => {
            const s = loanStatus(l, repayments, today);
            return [l.date, no(l.member_id), nm(l.member_id), l.principal, Number(l.rate), l.months, l.purpose, s.due, s.paid, s.left, s.arrears];
          }),
        ];
      } else if (kind === 'shu') {
        const [ledger, settings] = await Promise.all([getKopLedger(supabase, user.id, y), getKopSettings(supabase, user.id)]);
        const s = computeShu(y, settings, ledger, loans, repayments, savings);
        rows = [[t('ko.mem.numberShort'), t('ko.member'), t('ko.rep.savingEnd'), t('ko.rep.interestPaid'), t('ko.rep.jasaModal'), t('ko.rep.jasaUsaha'), t('ko.rep.shuMember')], ...s.members.map((r) => [no(r.member_id), nm(r.member_id), r.saving, r.interest, r.modal, r.usaha, r.total])];
      } else {
        const bal = savingBalances(savings);
        const left: Record<string, number> = {};
        for (const l of loans) left[l.member_id] = (left[l.member_id] ?? 0) + loanStatus(l, repayments, today).left;
        rows = [
          [t('ko.mem.numberShort'), t('ko.member'), t('wh.phone'), t('ko.mem.address'), t('ko.mem.joined'), t('th.prod.active'), t('ko.kind.pokok'), t('ko.kind.wajib'), t('ko.kind.sukarela'), t('bs.rep.total'), t('ko.mem.loan')],
          ...members.map((m) => {
            const b = bal[m.id] ?? { pokok: 0, wajib: 0, sukarela: 0, total: 0 };
            return [m.number, m.name, m.phone, m.address, m.joined ?? '', m.active ? 1 : 0, b.pokok, b.wajib, b.sukarela, b.total, left[m.id] ?? 0];
          }),
        ];
      }
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  const stamp = kind === 'anggota' || kind === 'pinjaman' ? today : String(y.year);
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="koperasi-${kind}-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
