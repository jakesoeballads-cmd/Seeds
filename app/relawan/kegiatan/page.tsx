import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { EventForm } from '@/components/relawan/EventForm';
import { EventList } from '@/components/relawan/EventList';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import type { RvEvent } from '@/lib/relawan';
import { getRvEvents, getRvMembers, RV_EVENT_COLS } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Kegiatan per bulan dengan daftar hadir, dan form kegiatan baru. ?ubah=<id> membuka form ubah. */
export default async function EventsPage({ searchParams }: { searchParams: Promise<{ bulan?: string; ubah?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  let editing: RvEvent | null = null;
  try {
    const [rows, members] = await Promise.all([getRvEvents(supabase, user.id, m), getRvMembers(supabase, user.id)]);
    data = { rows, members };
    if (sp.ubah && /^[0-9a-f-]{36}$/i.test(sp.ubah)) {
      const { data: one } = await supabase.from('rv_events').select(RV_EVENT_COLS).eq('owner_id', user.id).eq('id', sp.ubah).maybeSingle();
      editing = (one as unknown as RvEvent | null) ?? null;
    }
  } catch {
    return null;
  }
  const names = new Map(data.members.map((x) => [x.id, x.name]));
  return (
    <>
      <details className="card" open={!!editing || data.rows.length === 0}>
        <summary className="bank-summary">{editing ? t('rv.ev.edit') : t('rv.ev.new')}</summary>
        <EventForm key={editing?.id ?? 'baru'} members={data.members} event={editing ?? undefined} />
      </details>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/relawan/kegiatan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/relawan/kegiatan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <EventList rows={data.rows} names={names} />
      </section>
    </>
  );
}
