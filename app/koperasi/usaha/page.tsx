import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { LedgerForm, Units } from '@/components/koperasi/Business';
import { DeleteKop } from '@/components/koperasi/SavingForm';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKopLedger, getKopUnits } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Buku kas unit usaha per bulan: pendapatan, biaya, laba per unit. */
export default async function KopBusinessPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, units] = await Promise.all([getKopLedger(supabase, user.id, m), getKopUnits(supabase, user.id)]);
    data = { rows, units };
  } catch {
    return null;
  }
  const unitName = new Map(data.units.map((u) => [u.id, u.name]));
  const per = new Map<string, { pendapatan: number; biaya: number }>();
  for (const r of data.rows) {
    const k = r.unit_id ?? '';
    const p = per.get(k) ?? { pendapatan: 0, biaya: 0 };
    p[r.direction] += r.amount;
    per.set(k, p);
  }
  const total = [...per.values()].reduce((s, p) => ({ pendapatan: s.pendapatan + p.pendapatan, biaya: s.biaya + p.biaya }), { pendapatan: 0, biaya: 0 });
  return (
    <>
      <section className="card stack tight">
        <h2>{t('ko.led.new')}</h2>
        <LedgerForm userId={user.id} units={data.units.filter((u) => u.active)} />
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/koperasi/usaha?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/koperasi/usaha?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        {per.size > 0 && (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('ko.unit.one')}</th>
                  <th className="num">{t('ko.dir.pendapatan')}</th>
                  <th className="num">{t('ko.dir.biaya')}</th>
                  <th className="num">{t('ko.led.profit')}</th>
                </tr>
              </thead>
              <tbody>
                {[...per.entries()].map(([k, p]) => (
                  <tr key={k}>
                    <td>{k ? (unitName.get(k) ?? '—') : t('ko.unit.general')}</td>
                    <td className="num">{f.rp(p.pendapatan)}</td>
                    <td className="num">{f.rp(p.biaya)}</td>
                    <td className={`num ${p.pendapatan - p.biaya < 0 ? 'minus' : ''}`}>{f.rp(p.pendapatan - p.biaya)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{t('bs.rep.total')}</th>
                  <th className="num">{f.rp(total.pendapatan)}</th>
                  <th className="num">{f.rp(total.biaya)}</th>
                  <th className="num">{f.rp(total.pendapatan - total.biaya)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((r) => (
              <li key={r.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(r.date)}</span> · {r.unit_id ? (unitName.get(r.unit_id) ?? '—') : t('ko.unit.general')}
                    {r.note && <span className="muted"> · {r.note}</span>}
                  </span>
                  <DeleteKop table="kop_ledger" id={r.id} />
                </span>
                <span className="bank-amount">
                  <strong className={r.direction === 'pendapatan' ? 'plus' : 'minus'}>
                    {r.direction === 'pendapatan' ? '+' : '−'}
                    {f.rp(r.amount)}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Units userId={user.id} units={data.units} />
    </>
  );
}
