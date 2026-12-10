import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { hoursByMember } from '@/lib/relawan';
import { getRvCash, getRvEvents, getRvMembers } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV: ?jenis=kegiatan|anggota|kas&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'anggota' || raw === 'kas' ? raw : 'kegiatan';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    const members = await getRvMembers(supabase, user.id);
    const names = new Map(members.map((m) => [m.id, m.name]));
    if (kind === 'kas') {
      const cash = await getRvCash(supabase, user.id, y);
      rows = [[t('bs.date'), t('rv.cash.direction'), t('rv.cash.category'), t('bs.pay.amount'), t('rv.cash.member'), t('bs.note')], ...cash.reverse().map((r) => [r.date, t('rv.dir.' + r.direction), t('rv.cat.' + r.category), r.amount, r.member_id ? (names.get(r.member_id) ?? '') : '', r.note])];
    } else {
      const events = await getRvEvents(supabase, user.id, y);
      if (kind === 'anggota') {
        const h = new Map(hoursByMember(events).map((r) => [r.member_id, r]));
        rows = [
          [t('rv.rep.member'), t('rv.mem.role'), t('rv.mem.phone'), t('rv.mem.skills'), t('rv.mem.joined'), t('th.prod.active'), t('rv.rep.events'), t('rv.ev.hours')],
          ...members.map((m) => [m.name, t('rv.role.' + m.role), m.phone, m.skills, m.joined ?? '', m.active ? 1 : 0, h.get(m.id)?.events ?? 0, h.get(m.id)?.hours ?? 0]),
        ];
      } else {
        rows = [[t('bs.date'), t('rv.ev.title'), t('rv.ev.location'), t('rv.rep.member'), t('rv.ev.hours'), t('bs.note')]];
        for (const e of events.reverse()) {
          const att = e.attendance ?? [];
          if (att.length === 0) rows.push([e.date, e.title, e.location, '', '', e.note]);
          for (const a of att) rows.push([e.date, e.title, e.location, names.get(a.member_id) ?? '', Number(a.hours), e.note]);
        }
      }
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="relawan-${kind}-${y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
