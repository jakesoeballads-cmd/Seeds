import Link from 'next/link';
import { mdiAccountStarOutline, mdiCalendarStarOutline, mdiPlus, mdiRecycle, mdiSprout } from '@mdi/js';
import { ActivityList } from '@/components/adiwiyata/ActivityList';
import { Icon } from '@/components/Icon';
import { ADW_COMPONENTS, summarizeAdw, yearRange } from '@/lib/adiwiyata';
import { getAdwActivities, getAdwMembers, getAdwRecords, getAdwSchools } from '@/lib/adiwiyata-data';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan Adiwiyata tahun ini: kegiatan per komponen PBLHS, kader, sampah dan kompos, kegiatan terakhir. */
export default async function AdwHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = yearRange(null, todayIn());
  let data;
  try {
    const [activities, records, members, schools] = await Promise.all([getAdwActivities(supabase, user.id, y), getAdwRecords(supabase, user.id, y), getAdwMembers(supabase, user.id), getAdwSchools(supabase, user.id)]);
    data = { activities, records, members, schools };
  } catch {
    return null;
  }
  const { activities, records, members, schools } = data;
  if (activities.length === 0 && members.length === 0 && records.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('aw.start.title')}</h2>
        <p>{t('aw.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/adiwiyata/tim">{t('aw.start.team')}</Link>
          </li>
          <li>
            <Link href="/adiwiyata/kegiatan">{t('aw.start.activity')}</Link>
          </li>
          <li>
            <Link href="/adiwiyata/catatan">{t('aw.start.records')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const s = summarizeAdw(activities, records);
  const active = members.filter((m) => m.active);
  const kader = active.filter((m) => m.kader).length;
  const waste = (s.totals.sampah_organik ?? 0) + (s.totals.sampah_anorganik ?? 0);

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/adiwiyata/kegiatan">
          <Icon path={mdiPlus} /> {t('aw.act.new')}
        </Link>
        <Link className="btn ghost" href="/adiwiyata/catatan">
          <Icon path={mdiPlus} /> {t('aw.rec.new')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('aw.stat.activities')}</span>
          <span className="stat-value">
            <Icon path={mdiCalendarStarOutline} /> {f.num(s.activities)}
          </span>
          <span className="muted">{ADW_COMPONENTS.map((c) => `${t('aw.compShort.' + c)} ${s.byComponent[c] ?? 0}`).join(' · ')}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('aw.stat.team')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountStarOutline} /> {f.num(kader)}
          </span>
          <span className="muted">{t('aw.stat.teamHint', { n: active.length, s: schools.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('aw.stat.waste')}</span>
          <span className="stat-value">
            <Icon path={mdiRecycle} /> {f.num(waste, { maximumFractionDigits: 1 })} kg
          </span>
          <span className="muted">{t('aw.stat.compost', { n: f.num(s.totals.kompos ?? 0, { maximumFractionDigits: 1 }) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('aw.stat.green')}</span>
          <span className="stat-value">
            <Icon path={mdiSprout} /> {t('aw.stat.plants', { n: f.num(s.totals.tanaman ?? 0) })}
          </span>
          <span className="muted">{t('aw.stat.biopori', { n: f.num(s.totals.biopori ?? 0) })}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('aw.recent')}</h2>
          <Link href="/adiwiyata/laporan">{t('aw.nav.report')}</Link>
        </div>
        <ActivityList rows={activities.slice(0, 6)} actions={false} />
      </section>
    </>
  );
}
