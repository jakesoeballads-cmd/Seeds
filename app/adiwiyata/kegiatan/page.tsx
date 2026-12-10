import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { ActivityForm } from '@/components/adiwiyata/ActivityForm';
import { ActivityList } from '@/components/adiwiyata/ActivityList';
import { Icon } from '@/components/Icon';
import type { AdwActivity } from '@/lib/adiwiyata';
import { getAdwActivities } from '@/lib/adiwiyata-data';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Kegiatan PBLHS per bulan dan form kegiatan baru. ?ubah=<id> membuka form ubah. */
export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ bulan?: string; ubah?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let rows;
  let editing: AdwActivity | null = null;
  try {
    rows = await getAdwActivities(supabase, user.id, m);
    if (sp.ubah && /^[0-9a-f-]{36}$/i.test(sp.ubah)) {
      const { data } = await supabase
        .from('adw_activities')
        .select('id, date, title, component, topic, participants, in_lesson, partner, description, evidence_url, created_at')
        .eq('owner_id', user.id)
        .eq('id', sp.ubah)
        .maybeSingle();
      editing = (data as AdwActivity | null) ?? null;
    }
  } catch {
    return null;
  }

  return (
    <>
      <details className="card" open={!!editing || rows.length === 0}>
        <summary className="bank-summary">{editing ? t('aw.act.edit') : t('aw.act.new')}</summary>
        <ActivityForm key={editing?.id ?? 'baru'} userId={user.id} activity={editing ?? undefined} />
      </details>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/adiwiyata/kegiatan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/adiwiyata/kegiatan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <ActivityList rows={rows} />
      </section>
    </>
  );
}
