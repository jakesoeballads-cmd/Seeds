import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { CO2_PER_KWH, LPG_PER_M3, isGas, summarizeEt } from '@/lib/energi';
import { getEtBook } from '@/lib/energi-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: produksi per bulan, per unit, perawatan dan gangguan, perkiraan CO₂ dan LPG. CSV dan cetak. */
export default async function EtReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [book, { data: profile }] = await Promise.all([getEtBook(supabase, user.id), supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()]);
    data = { ...book, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeEt(y, data.units, data.readings, data.maint);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const units = data.units.filter((u) => s.units[u.id]);
  const bars = (vals: number[], label: string) => {
    const max = Math.max(1, ...vals);
    return (
      <div className="kb-bars" role="img" aria-label={label}>
        {vals.map((v, i) => (
          <div key={i} className="kb-bar">
            <span className="kb-bar-v">{v ? f.num(Math.round(v)) : ''}</span>
            <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
            <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
          </div>
        ))}
      </div>
    );
  };
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/energi/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/energi/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('et.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('et.stat.kwh')}</span>
            <span className="stat-value">{num(s.kwh)} kWh</span>
            <span className="muted">{t('et.rep.co2Line', { kg: f.num(s.co2Kg) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('et.stat.gas')}</span>
            <span className="stat-value">{num(s.gas)} m³</span>
            <span className="muted">{t('et.stat.lpg', { kg: num(s.lpgKg), n: f.num(Math.round(s.lpgKg / 3)) })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('et.rep.maint')}</span>
            <span className="stat-value">{f.rp(s.cost)}</span>
            <span className="muted">{t('et.stat.down', { h: num(s.downtime), n: s.faults })}</span>
          </div>
        </div>

        {s.kwh > 0 && (
          <>
            <h3>{t('et.rep.monthlyKwh')}</h3>
            {bars(s.monthsKwh, t('et.rep.monthlyKwh'))}
          </>
        )}
        {s.gas > 0 && (
          <>
            <h3>{t('et.rep.monthlyGas')}</h3>
            {bars(s.monthsGas, t('et.rep.monthlyGas'))}
          </>
        )}

        {units.length > 0 && (
          <>
            <h3>{t('et.rep.units')}</h3>
            <div className="table-wrap">
              <table className="table bank-table">
                <thead>
                  <tr>
                    <th>{t('et.unit')}</th>
                    <th className="num">{t('et.unit.cap')}</th>
                    <th className="num">{t('et.rep.output')}</th>
                    <th className="num">{t('et.rep.downtime')}</th>
                    <th className="num">{t('et.rep.faults')}</th>
                    <th className="num">{t('et.rep.cost')}</th>
                  </tr>
                </thead>
                <tbody>
                  {units.map((u) => {
                    const r = s.units[u.id];
                    const unit = isGas(u.kind) ? 'm³' : 'kWh';
                    return (
                      <tr key={u.id}>
                        <td>
                          {u.name} <span className="muted small-print">{t('et.k.' + u.kind)}</span>
                        </td>
                        <td className="num">
                          {num(Number(u.capacity))} {isGas(u.kind) ? 'm³' : 'kW'}
                        </td>
                        <td className="num">
                          {num(r.amount)} {unit}
                        </td>
                        <td className="num">{r.downtime ? `${num(r.downtime)} h` : '—'}</td>
                        <td className="num">{r.faults || '—'}</td>
                        <td className="num">{r.cost ? f.rp(r.cost) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted small-print">{t('et.rep.note', { co2: f.num(CO2_PER_KWH), lpg: f.num(LPG_PER_M3) })}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['produksi', 'perawatan'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={`/energi/ekspor?jenis=${k}&tahun=${y.year}`} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('et.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
