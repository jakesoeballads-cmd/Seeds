import Link from 'next/link';
import { mdiAlertOutline, mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { certStatus, INPUT_KINDS, lotBalances, SALE_CHANNELS, summarizeOg } from '@/lib/tani-organik';
import { getOgCerts, getOgInputs, getOgLands, getOgLots, getOgSales, getOgSalesOfLots } from '@/lib/tani-organik-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan: panen dan penjualan per komoditas, saluran, per bulan, input, lacak lot. CSV dan cetak untuk inspeksi. */
export default async function OgReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const today = todayIn();
  const y = yearRange(sp.tahun, today);
  const { t, f, lang } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [lots, sales, inputs, lands, certs, { data: profile }] = await Promise.all([
      getOgLots(supabase, user.id, y),
      getOgSales(supabase, user.id, y),
      getOgInputs(supabase, user.id, y),
      getOgLands(supabase, user.id),
      getOgCerts(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    const lotSales = await getOgSalesOfLots(supabase, user.id, lots);
    data = { lots, sales, inputs, lands, certs, lotSales, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = summarizeOg(y, data.lots, data.sales, data.inputs);
  const bal = lotBalances(data.lots, data.lotSales);
  const landName = new Map(data.lands.map((l) => [l.id, l.name]));
  const salesByLot: Record<string, typeof data.lotSales> = {};
  for (const x of [...data.lotSales].reverse()) (salesByLot[x.lot_id] ??= []).push(x);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const max = Math.max(1, ...s.months);
  const monthName = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : lang === 'en' ? 'en-GB' : 'id-ID', { month: 'short', timeZone: 'UTC' });
  const csv = (kind: string) => `/tani-organik/ekspor?jenis=${kind}&tahun=${y.year}`;
  const validCerts = data.certs.filter((c) => certStatus(c, today).state !== 'expired');
  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/tani-organik/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/tani-organik/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('og.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
          {validCerts.map((c) => (
            <p key={c.id}>
              {t('og.cs.' + c.scheme)} {c.body} {c.number}
              {c.expires && ` · ${t('og.cert.until', { date: f.date(c.expires) })}`}
            </p>
          ))}
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('og.stat.harvest')}</span>
            <span className="stat-value">{num(s.kg)} kg</span>
            <span className="muted">{t('og.lot.count', { n: data.lots.length })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('og.stat.sales')}</span>
            <span className="stat-value">{f.rp(s.amount)}</span>
            <span className="muted">{t('og.stat.soldKg', { kg: num(s.soldKg), n: s.buyers })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('og.rep.own')}</span>
            <span className="stat-value">{s.ownShare}%</span>
            <span className="muted">{t('og.rep.ownHint', { n: s.nInputs })}</span>
          </div>
        </div>

        <h3>{t('kb.rep.byCrop')}</h3>
        {s.crops.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('kb.crop')}</th>
                  <th className="num">{t('og.rep.lots')}</th>
                  <th className="num">{t('og.rep.harvestKg')}</th>
                  <th className="num">{t('og.rep.soldKg')}</th>
                  <th className="num">{t('og.stat.sales')}</th>
                </tr>
              </thead>
              <tbody>
                {s.crops.map((c) => (
                  <tr key={c.crop}>
                    <td>{c.crop}</td>
                    <td className="num">{c.lots}</td>
                    <td className="num">{num(c.kg)}</td>
                    <td className="num">{num(c.soldKg)}</td>
                    <td className="num">{c.amount ? f.rp(c.amount) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">{data.lots.length}</th>
                  <th className="num">{num(s.kg)}</th>
                  <th className="num">{num(s.soldKg)}</th>
                  <th className="num">{f.rp(s.amount)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <h3>{t('og.rep.channels')}</h3>
        <p>
          {SALE_CHANNELS.filter((c) => s.channels[c])
            .map((c) => `${t('og.ch.' + c)} ${num(s.channels[c].kg)} kg (${f.rp(s.channels[c].amount)})`)
            .join(' · ') || '—'}
        </p>

        <h3>{t('og.rep.monthly')}</h3>
        <div className="kb-bars" role="img" aria-label={t('og.rep.monthly')}>
          {s.months.map((v, i) => (
            <div key={i} className="kb-bar">
              <span className="kb-bar-v">{v ? num(v) : ''}</span>
              <span className="kb-bar-b" style={{ height: `${Math.round((v / max) * 100)}%` }} />
              <span className="kb-bar-m">{monthName.format(new Date(Date.UTC(y.year, i, 1)))}</span>
            </div>
          ))}
        </div>

        <h3>{t('og.rep.inputs')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <tbody>
              {INPUT_KINDS.filter((k) => s.inputKinds[k]).map((k) => (
                <tr key={k}>
                  <td>{t('og.ik.' + k)}</td>
                  <td className="num">{t('kb.rep.times2', { n: s.inputKinds[k].n })}</td>
                  <td className="num">{t('og.rep.ownN', { n: s.inputKinds[k].own })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {s.notAllowed.length > 0 && (
          <div className="alert info stack tight">
            <strong>
              <Icon path={mdiAlertOutline} /> {t('og.rep.notAllowed')}
            </strong>
            <ul>
              {s.notAllowed.map((i) => (
                <li key={i.id}>
                  {f.date(i.date)} · {i.product}
                  {i.land_id && ` · ${landName.get(i.land_id) ?? ''}`}
                  {i.note && ` · ${i.note}`}
                </li>
              ))}
            </ul>
          </div>
        )}

        <h3>{t('og.rep.trace')}</h3>
        {data.lots.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table og-trace">
              <thead>
                <tr>
                  <th>{t('og.lot.code')}</th>
                  <th>{t('kb.crop')}</th>
                  <th>{t('og.land.one')}</th>
                  <th className="num">kg</th>
                  <th>{t('og.rep.to')}</th>
                  <th className="num">{t('og.rep.left')}</th>
                </tr>
              </thead>
              <tbody>
                {[...data.lots].reverse().map((l) => (
                  <tr key={l.id}>
                    <td>
                      <code className="og-code">{l.code}</code>
                      <span className="muted small-print"> {f.date(l.date)}</span>
                    </td>
                    <td>{l.crop}</td>
                    <td>{l.land_id ? landName.get(l.land_id) : '—'}</td>
                    <td className="num">{num(Number(l.kg))}</td>
                    <td className="small-print">{(salesByLot[l.id] ?? []).map((x) => `${x.buyer || t('og.ch.' + x.channel)} ${num(Number(x.kg))} kg`).join(', ') || '—'}</td>
                    <td className="num">{num(bal[l.id].left)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small-print">{t('og.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['panen', 'penjualan', 'input'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('og.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
    </>
  );
}
