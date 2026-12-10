import { NextResponse, type NextRequest } from 'next/server';
import { KIND_UNIT, yearRange } from '@/lib/adiwiyata';
import { getAdwActivities, getAdwMembers, getAdwRecords } from '@/lib/adiwiyata-data';
import { toCsv, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ekspor CSV: ?jenis=kegiatan|catatan|tim&tahun=YYYY. Hanya data milik pengguna yang login. */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!user || !supabase) return new NextResponse('Unauthorized', { status: 401 });
  const { t } = await getI18n();
  const raw = req.nextUrl.searchParams.get('jenis');
  const kind = raw === 'catatan' || raw === 'tim' ? raw : 'kegiatan';
  const y = yearRange(req.nextUrl.searchParams.get('tahun'), todayIn());
  let rows: (string | number)[][];
  try {
    if (kind === 'tim') {
      const members = await getAdwMembers(supabase, user.id);
      rows = [[t('aw.team.name'), t('aw.team.role'), t('aw.team.class'), t('aw.team.kaderShort'), t('th.prod.active')], ...members.map((m) => [m.name, t('aw.role.' + m.role), m.class_name, m.kader ? 1 : 0, m.active ? 1 : 0])];
    } else if (kind === 'catatan') {
      const records = await getAdwRecords(supabase, user.id, y);
      rows = [[t('bs.date'), t('aw.rec.kind'), t('th.qty'), t('th.prod.unit'), t('bs.note')], ...records.reverse().map((r) => [r.date, t('aw.kind.' + r.kind), Number(r.quantity), KIND_UNIT[r.kind], r.note])];
    } else {
      const acts = await getAdwActivities(supabase, user.id, y);
      rows = [
        [t('bs.date'), t('aw.act.title'), t('aw.act.component'), t('aw.act.topic'), t('aw.act.participants'), t('aw.act.inLessonShort'), t('aw.act.partner'), t('aw.act.description'), t('aw.act.evidence')],
        ...acts.reverse().map((a) => [a.date, a.title, t('aw.comp.' + a.component), t('aw.topic.' + a.topic), a.participants, a.in_lesson ? 1 : 0, a.partner, a.description, a.evidence_url]),
      ];
    }
  } catch (err) {
    return new NextResponse(String(err instanceof Error ? err.message : err), { status: 500 });
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="adiwiyata-${kind}-${kind === 'tim' ? todayIn() : y.year}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
