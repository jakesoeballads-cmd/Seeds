import { NextResponse, type NextRequest } from 'next/server';
import { yearRange } from '@/lib/adiwiyata';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { PK_UNIT, pkGroupOf } from '@/lib/proklim';
import { getPkActions, getPkGroups, getPkOutputs } from '@/lib/proklim-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV: ?jenis=aksi|capaian|kelompok&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'capaian' || raw === 'kelompok' ? raw : 'aksi';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    const groups = await getPkGroups(supabase, user.id);
    if (kind === 'kelompok') {
      rows = [[t('pk.grp.name'), t('pk.grp.kind'), t('pk.grp.leader'), t('wh.phone'), t('pk.grp.members'), t('th.prod.active')], ...groups.map((g) => [g.name, t('pk.kind.' + g.kind), g.leader, g.phone, g.members, g.active ? 1 : 0])];
    } else if (kind === 'capaian') {
      const outs = await getPkOutputs(supabase, user.id, y);
      rows = [[t('bs.date'), t('pk.out.indicator'), t('th.qty'), t('th.prod.unit'), t('pk.act.location'), t('bs.note')], ...outs.reverse().map((o) => [o.date, t('pk.ind.' + o.indicator), Number(o.quantity), PK_UNIT[o.indicator], o.location, o.note])];
    } else {
      const names = new Map(groups.map((g) => [g.id, g.name]));
      const acts = await getPkActions(supabase, user.id, y);
      rows = [
        [t('bs.date'), t('pk.act.title'), t('pk.rep.type'), t('pk.act.component'), t('pk.act.location'), t('pk.act.group'), t('aw.act.participants'), t('pk.act.funding'), t('aw.act.description'), t('aw.act.evidence')],
        ...acts.reverse().map((a) => [a.date, a.title, t('pk.grp.' + pkGroupOf(a.component)), t('pk.comp.' + a.component), a.location, (a.group_id && names.get(a.group_id)) || '', a.participants, a.funding, a.description, a.evidence_url]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="proklim-${kind}-${kind === 'kelompok' ? todayIn() : y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
