import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight, mdiFileDelimitedOutline, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { Settings } from '@/components/koperasi/Settings';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { computeShu, KOP_KINDS, savingBalances } from '@/lib/koperasi';
import { getKopLedger, getKopLoans, getKopMembers, getKopRepayments, getKopSavings, getKopSettings, getKopUnits } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Laporan tahunan untuk RAT: hasil usaha per unit, jasa pinjaman, SHU dan pembagiannya per anggota, posisi simpanan. */
export default async function KopReportPage({ searchParams }: { searchParams: Promise<{ tahun?: string }> }) {
  const sp = await searchParams;
  const y = yearRange(sp.tahun, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [members, savings, loans, repayments, ledger, units, settings, { data: profile }] = await Promise.all([
      getKopMembers(supabase, user.id),
      getKopSavings(supabase, user.id),
      getKopLoans(supabase, user.id),
      getKopRepayments(supabase, user.id),
      getKopLedger(supabase, user.id, y),
      getKopUnits(supabase, user.id),
      getKopSettings(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { members, savings, loans, repayments, ledger, units, settings, name: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const s = computeShu(y, data.settings, data.ledger, data.loans, data.repayments, data.savings);
  const names = new Map(data.members.map((m) => [m.id, m]));
  const unitName = new Map(data.units.map((u) => [u.id, u.name]));
  const endBal = Object.values(savingBalances(data.savings, y.end)).reduce(
    (a, b) => ({ pokok: a.pokok + b.pokok, wajib: a.wajib + b.wajib, sukarela: a.sukarela + b.sukarela, total: a.total + b.total }),
    { pokok: 0, wajib: 0, sukarela: 0, total: 0 },
  );
  const lent = data.loans.filter((l) => l.date >= y.start && l.date < y.end);
  const csv = (kind: string) => `/koperasi/ekspor?jenis=${kind}&tahun=${y.year}`;

  return (
    <>
      <div className="list-header no-print">
        <Link className="btn small ghost" href={`/koperasi/laporan?tahun=${y.year - 1}`} aria-label={t('bs.rep.prev')}>
          <Icon path={mdiChevronLeft} />
        </Link>
        <h2>{y.year}</h2>
        <Link className="btn small ghost" href={`/koperasi/laporan?tahun=${y.year + 1}`} aria-label={t('bs.rep.next')}>
          <Icon path={mdiChevronRight} />
        </Link>
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <h2>{t('ko.rep.printTitle', { year: y.year })}</h2>
          <p>{data.name}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="stat-label">{t('ko.rep.shu')}</span>
            <span className={`stat-value ${s.shu < 0 ? 'minus' : ''}`}>{f.rp(s.shu)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('ko.rep.lent')}</span>
            <span className="stat-value">{f.rp(lent.reduce((a, l) => a + l.principal, 0))}</span>
            <span className="muted">{t('ko.stat.loansN', { n: lent.length })}</span>
          </div>
          <div className="stat">
            <span className="stat-label">{t('ko.rep.savingsEnd')}</span>
            <span className="stat-value">{f.rp(endBal.total)}</span>
          </div>
        </div>

        <h3>{t('ko.rep.result')}</h3>
        <div className="table-wrap">
          <table className="table bank-table">
            <thead>
              <tr>
                <th />
                <th className="num">{t('ko.dir.pendapatan')}</th>
                <th className="num">{t('ko.dir.biaya')}</th>
                <th className="num">{t('ko.led.profit')}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(s.byUnit).map(([k, p]) => (
                <tr key={k}>
                  <td>{k ? (unitName.get(k) ?? '—') : t('ko.unit.general')}</td>
                  <td className="num">{f.rp(p.pendapatan)}</td>
                  <td className="num">{f.rp(p.biaya)}</td>
                  <td className="num">{f.rp(p.pendapatan - p.biaya)}</td>
                </tr>
              ))}
              <tr>
                <td>{t('ko.rep.interest')}</td>
                <td className="num">{f.rp(s.interest)}</td>
                <td className="num">—</td>
                <td className="num">{f.rp(s.interest)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th>{t('ko.rep.shu')}</th>
                <th className="num">{f.rp(s.income + s.interest)}</th>
                <th className="num">{f.rp(s.cost)}</th>
                <th className="num">{f.rp(s.shu)}</th>
              </tr>
            </tfoot>
          </table>
        </div>

        <h3>{t('ko.rep.split')}</h3>
        <p>
          {t('ko.rep.modal', { pct: f.num(data.settings.shu_modal) })}: <strong>{f.rp(s.modalPool)}</strong> · {t('ko.rep.usaha', { pct: f.num(data.settings.shu_usaha) })}: <strong>{f.rp(s.usahaPool)}</strong> ·{' '}
          {t('ko.rep.rest')}: <strong>{f.rp(s.rest)}</strong>
        </p>
        {s.members.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('ko.member')}</th>
                  <th className="num">{t('ko.rep.savingEnd')}</th>
                  <th className="num">{t('ko.rep.interestPaid')}</th>
                  <th className="num">{t('ko.rep.jasaModal')}</th>
                  <th className="num">{t('ko.rep.jasaUsaha')}</th>
                  <th className="num">{t('ko.rep.shuMember')}</th>
                </tr>
              </thead>
              <tbody>
                {s.members.map((r) => {
                  const m = names.get(r.member_id);
                  return (
                    <tr key={r.member_id}>
                      <td>
                        {m?.number && <span className="muted">{m.number} · </span>}
                        {m?.name ?? '—'}
                      </td>
                      <td className="num">{f.rp(r.saving)}</td>
                      <td className="num">{f.rp(r.interest)}</td>
                      <td className="num">{f.rp(r.modal)}</td>
                      <td className="num">{f.rp(r.usaha)}</td>
                      <td className="num">
                        <strong>{f.rp(r.total)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <h3>{t('ko.rep.position', { year: y.year })}</h3>
        <p>
          {KOP_KINDS.map((k) => `${t('ko.kind.' + k)} ${f.rp(endBal[k])}`).join(' · ')} · <strong>{t('bs.rep.total')} {f.rp(endBal.total)}</strong>
        </p>
        <p className="muted small-print">{t('ko.rep.note')}</p>
      </section>
      <section className="card stack tight no-print">
        <h2>{t('bs.rep.export')}</h2>
        <div className="row">
          {(['anggota', 'simpanan', 'pinjaman', 'usaha', 'shu'] as const).map((k) => (
            <a key={k} className="btn small ghost" href={csv(k)} download>
              <Icon path={mdiFileDelimitedOutline} /> {t('ko.csv.' + k)}
            </a>
          ))}
          <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
        </div>
      </section>
      <section className="card stack tight no-print" id="pengaturan">
        <h2>{t('ko.set.title')}</h2>
        <Settings userId={user.id} settings={data.settings} />
      </section>
    </>
  );
}
