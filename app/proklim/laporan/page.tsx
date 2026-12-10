import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { ActionList } from '@/components/proklim/ActionList';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { PK_ADAPTATION, PK_INDICATORS, PK_MITIGATION, PK_UNIT, summarizePk } from '@/lib/proklim';
import { getPkActions, getPkGroups, getPkOutputs } from '@/lib/proklim-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Rekap tahunan ProKlim: aksi per komponen adaptasi/mitigasi/kelembagaan, capaian, kelompok, lokasi, sumber dana. */
export default async function PkReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [actions, outputs, groups, { data: profile }] = await Promise.all([
      getPkActions(supabase, user.id, y),
      getPkOutputs(supabase, user.id, y),
      getPkGroups(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { actions, outputs, groups, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizePk(data.actions, data.outputs);
  const names = new Map(data.groups.map((g) => [g.id, g.name]));
  const csv = (kind: string) => `/proklim/ekspor?jenis=${kind}&tahun=${y.year}`;
  const comp = (list: readonly string[], head: string) => (
    <>
      <tr className="pk-head">
        <th colSpan={2}>{t('pk.grp.' + head)}</th>
      </tr>
      {list.map((c) => (
        <tr key={c}>
          <td>{t('pk.comp.' + c)}</td>
          <td className="num">{s.byComponent[c] ?? '—'}</td>
        </tr>
      ))}
    </>
  );

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/proklim/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/proklim/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('pk.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('pk.stat.actions')}</span>
            <span className="stat-value">{f.num(s.actions)}</span>
            <span className="muted">{t('aw.rep.participants', { n: f.num(s.participants) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('pk.cover.title')}</span>
            <span className="stat-value">
              {s.covered.adaptasi}/{PK_ADAPTATION.length} · {s.covered.mitigasi}/{PK_MITIGATION.length}
            </span>
            <span className="muted">{t('pk.rep.coverHint')}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('pk.stat.groups')}</span>
            <span className="stat-value">{f.num(data.groups.filter((g) => g.active).length)}</span>
          </div>
        </div>

        <h3>{t('pk.rep.byComponent')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <tbody>
              {comp(PK_ADAPTATION, 'adaptasi')}
              {comp(PK_MITIGATION, 'mitigasi')}
              {comp(['kelembagaan'], 'kelembagaan')}
            </tbody>
          </table>
        </div>

        <h3>{t('pk.rep.outputs')}</h3>
        {Object.keys(s.totals).length === 0 ? (
          <p className="muted">{t('aw.rec.none')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <tbody>
                {PK_INDICATORS.filter((k) => s.totals[k] != null).map((k) => (
                  <tr key={k}>
                    <td>{t('pk.ind.' + k)}</td>
                    <td className="num">
                      {f.num(s.totals[k], { maximumFractionDigits: 1 })} {PK_UNIT[k]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(s.locations.length > 0 || s.funding.length > 0) && (
          <p className="muted">
            {s.locations.length > 0 && `${t('pk.act.location')}: ${s.locations.map((l) => `${l.location} (${l.actions})`).join(', ')}`}
            {s.locations.length > 0 && s.funding.length > 0 && <br />}
            {s.funding.length > 0 && `${t('pk.act.funding')}: ${s.funding.map((x) => `${x.funding} (${x.actions})`).join(', ')}`}
          </p>
        )}
        {data.groups.length > 0 && (
          <p className="muted">
            {t('pk.nav.groups')}: {data.groups.map((g) => `${g.name} (${t('pk.kind.' + g.kind)}${g.members ? `, ${g.members}` : ''})`).join(' · ')}
          </p>
        )}

        <h3>{t('pk.rep.list')}</h3>
        <ActionList rows={data.actions} groups={names} actions={false} />
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <p className="muted">{t('pk.rep.exportHint')}</p>
        <div className="row">
          <a className="btn small ghost" href={csv('aksi')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('pk.rep.csvActions')}
          </a>
          <a className="btn small ghost" href={csv('capaian')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('pk.rep.csvOutputs')}
          </a>
          <a className="btn small ghost" href={csv('kelompok')} download>
            <Icon path={mdiFileDelimitedOutline} /> {t('pk.rep.csvGroups')}
          </a>
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
