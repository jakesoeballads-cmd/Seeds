import Link from 'next/link';
import { mdiAlertOctagonOutline, mdiFire, mdiHomeLightningBoltOutline, mdiLightningBolt, mdiMoleculeCo2, mdiPlus } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { isGas, summarizeEt, unitStatus } from '@/lib/energi';
import { getEtBook } from '@/lib/energi-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan: keadaan tiap unit, gangguan terbuka, angka tahun ini. */
export default async function EtHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let book;
  try {
    book = await getEtBook(supabase, user.id);
  } catch {
    return null;
  }
  const { units, readings, maint } = book;
  if (units.length === 0 || readings.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('et.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/energi/unit">{t('et.start.units')}</Link>
          </li>
          <li>
            <Link href="/energi/produksi">{t('et.start.readings')}</Link>
          </li>
          <li>
            <Link href="/energi/perawatan">{t('et.start.maint')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const today = todayIn();
  const y = yearRange(null, today);
  const s = summarizeEt(y, units, readings, maint);
  const st = unitStatus(units, readings, maint, today);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const hasGas = units.some((u) => isGas(u.kind));
  const hasPower = units.some((u) => !isGas(u.kind));
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/energi/produksi">
          <Icon path={mdiPlus} /> {t('et.rd.new')}
        </Link>
        <Link className="btn ghost" href="/energi/perawatan">
          <Icon path={mdiPlus} /> {t('et.mt.new')}
        </Link>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('et.unitsTitle')}</h2>
          <Link href="/energi/unit">{t('et.nav.units')}</Link>
        </div>
        <div className="sg-sites">
          {units
            .filter((u) => u.active)
            .map((u) => {
              const x = st[u.id];
              const state = x.open ? 'buruk' : x.stale ? 'waspada' : 'baik';
              return (
                <div key={u.id} className={`sg-site sg-site-${state}`}>
                  <div className="list-header">
                    <strong>{u.name}</strong>
                    <span className={`eco-badge sg-h-${state}`}>{t(x.open ? 'et.st.fault' : x.stale ? 'et.st.stale' : 'et.st.ok')}</span>
                  </div>
                  <span className="small-print muted">
                    {t('et.k.' + u.kind)} · {num(Number(u.capacity))} {isGas(u.kind) ? 'm³' : 'kW'}
                    {u.households > 0 && ` · ${t('et.homesN', { n: f.num(u.households) })}`}
                  </span>
                  <span className="lb-big">{x.perDay == null ? '—' : t('et.perDay', { n: num(x.perDay), u: isGas(u.kind) ? 'm³' : 'kWh' })}</span>
                  {x.perKw != null && <span className="small-print muted">{t('et.perKw', { n: f.num(x.perKw, { maximumFractionDigits: 2 }) })}</span>}
                  <span className={`small-print ${x.stale ? 'ps-late' : 'muted'}`}>{x.last ? t('et.lastReading', { date: f.date(x.last) }) : t('et.noReading')}</span>
                  {x.open > 0 && (
                    <Link className="small-print minus" href="/energi/perawatan">
                      <Icon path={mdiAlertOctagonOutline} /> {t('et.openN', { n: x.open })}
                    </Link>
                  )}
                </div>
              );
            })}
        </div>
      </section>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        {hasPower && (
          <div className="stat">
            <span className="stat-label">{t('et.stat.kwh')}</span>
            <span className="stat-value">
              <Icon path={mdiLightningBolt} /> {num(s.kwh)} kWh
            </span>
            <span className="muted">{t('et.stat.kwhSub', { n: num(s.kwh / 1000) })}</span>
          </div>
        )}
        {hasPower && (
          <div className="stat">
            <span className="stat-label">{t('et.stat.co2')}</span>
            <span className="stat-value">
              <Icon path={mdiMoleculeCo2} /> {f.num(Math.round(s.co2Kg))} kg
            </span>
            <span className="muted">{t('et.stat.co2Sub')}</span>
          </div>
        )}
        {hasGas && (
          <div className="stat">
            <span className="stat-label">{t('et.stat.gas')}</span>
            <span className="stat-value">
              <Icon path={mdiFire} /> {num(s.gas)} m³
            </span>
            <span className="muted">{t('et.stat.lpg', { kg: num(s.lpgKg), n: f.num(Math.round(s.lpgKg / 3)) })}</span>
          </div>
        )}
        <div className="stat">
          <span className="stat-label">{t('et.stat.homes')}</span>
          <span className="stat-value">
            <Icon path={mdiHomeLightningBoltOutline} /> {f.num(s.households)}
          </span>
          <span className="muted">{t('et.stat.down', { h: num(s.downtime), n: s.faults })}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('et.recent')}</h2>
          <Link href="/energi/produksi">{t('et.nav.readings')}</Link>
        </div>
        <ul className="history bank-entries">
          {readings.slice(0, 6).map((r) => {
            const u = units.find((x) => x.id === r.unit_id);
            return (
              <li key={r.id}>
                <span>
                  <span className="muted">{f.date(r.date)}</span> · <strong>{u?.name}</strong> <span className="muted">· {t('et.daysN', { n: r.days })}</span>
                </span>
                <strong className="sg-kg">
                  {num(Number(r.amount))} {isGas(u?.kind ?? '') ? 'm³' : 'kWh'}
                </strong>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
