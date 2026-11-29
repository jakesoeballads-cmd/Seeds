import { NextResponse, type NextRequest } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getUser } from '@/lib/supabase/server';
import { csvCell, decimalHours, durationMs, weekRange, wibDate, wibTime, type WorkLog } from '@/lib/worklog';

export const dynamic = 'force-dynamic';

/**
 * Unduh jam kerja satu minggu sebagai CSV (WIB). Admin mendapat semua developer,
 * developer hanya catatannya sendiri (dibatasi juga oleh RLS).
 */
export async function GET(req: NextRequest) {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return NextResponse.redirect(new URL('/masuk?next=/jam-kerja', req.url));

  const week = weekRange(req.nextUrl.searchParams.get('minggu') ?? undefined);
  const admin = await isAdmin(supabase);
  let query = supabase
    .from('work_logs')
    .select('id, user_id, started_at, ended_at, note, manual')
    .gte('started_at', week.fromIso)
    .lt('started_at', week.toIso)
    .order('started_at', { ascending: true })
    .limit(5000);
  if (!admin) query = query.eq('user_id', user.id);
  const { data, error } = await query;
  if (error) return new NextResponse('Jam kerja belum bisa dimuat.', { status: 500 });

  const logs = (data ?? []) as WorkLog[];
  const ids = [...new Set(logs.map((l) => l.user_id))];
  const { data: profs } = ids.length ? await supabase.from('profiles').select('id, full_name').in('id', ids) : { data: [] };
  const nameOf = (id: string) => (profs ?? []).find((p) => p.id === id)?.full_name || id;

  const now = Date.now();
  const rows = [
    ['Developer', 'Tanggal (WIB)', 'Mulai', 'Selesai', 'Jam', 'Catatan', 'Manual'],
    ...logs.map((l) => [
      nameOf(l.user_id),
      wibDate(l.started_at),
      wibTime(l.started_at),
      l.ended_at ? wibTime(l.ended_at) : 'berjalan',
      decimalHours(durationMs(l, now)),
      l.note,
      l.manual ? 'ya' : 'tidak',
    ]),
  ];
  const body = '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  return new NextResponse(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="jam-kerja-${week.monday}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
