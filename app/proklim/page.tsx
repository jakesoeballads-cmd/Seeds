import Link from 'next/link';
import { mdiAccountGroupOutline, mdiCheckCircle, mdiCircleOutline, mdiPlus, mdiTree, mdiWeatherPartlyRainy } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { ActionList } from '@/components/proklim/ActionList';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { PK_ADAPTATION, PK_MITIGATION, summarizePk } from '@/lib/proklim';
import { getPkActions, getPkGroups, getPkOutputs } from '@/lib/proklim-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan kampung iklim tahun ini: cakupan komponen adaptasi dan mitigasi, capaian, kelompok, aksi terakhir. */
export default async function PkHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = yearRange(null, todayIn());
  let data;
  try {
    const [actions, outputs, groups] = await Promise.all([getPkActions(supabase, user.id, y), getPkOutputs(supabase, user.id, y), getPkGroups(supabase, user.id)]);
    data = { actions, outputs, groups };
  } catch {
    return null;
  }
  const { actions, outputs, groups } = data;
  if (actions.length === 0 && groups.length === 0 && outputs.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('pk.start.title')}</h2>
        <p>{t('pk.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/proklim/kelompok">{t('pk.start.groups')}</Link>
          </li>
          <li>
            <Link href="/proklim/aksi">{t('pk.start.action')}</Link>
          </li>
          <li>
            <Link href="/proklim/capaian">{t('pk.start.outputs')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const s = summarizePk(actions, outputs);
  const active = groups.filter((g) => g.active);
  const names = new Map(groups.map((g) => [g.id, g.name]));
  const Comp = ({ c }: { c: string }) => (
    <li className={s.byComponent[c] ? 'on' : ''}>
      <Icon path={s.byComponent[c] ? mdiCheckCircle : mdiCircleOutline} /> {t('pk.comp.' + c)}
      {s.byComponent[c] ? <span className="muted"> · {s.byComponent[c]}</span> : null}
    </li>
  );

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/proklim/aksi">
          <Icon path={mdiPlus} /> {t('pk.act.new')}
        </Link>
        <Link className="btn ghost" href="/proklim/capaian">
          <Icon path={mdiPlus} /> {t('pk.out.new')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('pk.stat.actions')}</span>
          <span className="stat-value">
            <Icon path={mdiWeatherPartlyRainy} /> {f.num(s.actions)}
          </span>
          <span className="muted">{t('aw.rep.participants', { n: f.num(s.participants) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('pk.stat.groups')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountGroupOutline} /> {f.num(active.length)}
          </span>
          <span className="muted">{t('pk.stat.members', { n: f.num(active.reduce((x, g) => x + g.members, 0)) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('pk.ind.pohon')}</span>
          <span className="stat-value">
            <Icon path={mdiTree} /> {f.num(s.totals.pohon ?? 0)}
          </span>
          <span className="muted">
            {t('pk.stat.water', { b: f.num(s.totals.biopori ?? 0), s: f.num(s.totals.sumur_resapan ?? 0) })}
          </span>
        </div>
      </div>
      <section className="card stack tight">
        <h2>{t('pk.cover.title')}</h2>
        <p className="muted">{t('pk.cover.hint', { a: s.covered.adaptasi, at: PK_ADAPTATION.length, m: s.covered.mitigasi, mt: PK_MITIGATION.length })}</p>
        <div className="pk-cover">
          <div>
            <h3>{t('pk.grp.adaptasi')}</h3>
            <ul>
              {PK_ADAPTATION.map((c) => (
                <Comp key={c} c={c} />
              ))}
            </ul>
          </div>
          <div>
            <h3>{t('pk.grp.mitigasi')}</h3>
            <ul>
              {PK_MITIGATION.map((c) => (
                <Comp key={c} c={c} />
              ))}
            </ul>
          </div>
        </div>
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('pk.recent')}</h2>
          <Link href="/proklim/laporan">{t('pk.nav.report')}</Link>
        </div>
        <ActionList rows={actions.slice(0, 5)} groups={names} actions={false} />
      </section>
    </>
  );
}
