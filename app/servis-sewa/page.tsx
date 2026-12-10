import Link from 'next/link';
import { mdiCashMultiple, mdiHanger, mdiLeaf, mdiPlus, mdiTent, mdiToolboxOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { rentalStatus, REPAIR_STATUSES, summarizeSrv } from '@/lib/servis-sewa';
import { getRentals, getRentItems, getRepairs, getThrift } from '@/lib/servis-sewa-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan: servis per status, sewa keluar dan telat, stok thrift, pendapatan bulan ini, barang terselamatkan tahun ini. */
export default async function SrvHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const m = monthRange(null, today);
  const y = yearRange(null, today);
  let data;
  try {
    const [repairs, items, rentals, thrift] = await Promise.all([getRepairs(supabase, user.id, y.start), getRentItems(supabase, user.id), getRentals(supabase, user.id, y.start), getThrift(supabase, user.id, y.start)]);
    data = { repairs, items, rentals, thrift };
  } catch {
    return null;
  }
  const { repairs, items, rentals, thrift } = data;
  if (repairs.length === 0 && items.length === 0 && thrift.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('sr.start.title')}</h2>
        <p>{t('sr.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/servis-sewa/servis">{t('sr.start.repair')}</Link>
          </li>
          <li>
            <Link href="/servis-sewa/sewa">{t('sr.start.rent')}</Link>
          </li>
          <li>
            <Link href="/servis-sewa/thrift">{t('sr.start.thrift')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const month = summarizeSrv(m, repairs, rentals, thrift);
  const year = summarizeSrv(y, repairs, rentals, thrift);
  const rs = rentalStatus(items, rentals, today);
  const stock = thrift.filter((x) => x.status === 'tersedia');
  const count = (s: string) => repairs.filter((r) => r.status === s).length;
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/servis-sewa/servis">
          <Icon path={mdiPlus} /> {t('sr.rep.new')}
        </Link>
        <Link className="btn ghost" href="/servis-sewa/sewa">
          <Icon path={mdiPlus} /> {t('sr.rent.new')}
        </Link>
        <Link className="btn ghost" href="/servis-sewa/thrift">
          <Icon path={mdiPlus} /> {t('sr.th.new')}
        </Link>
      </div>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('sr.stat.repairs')}</span>
          <span className="stat-value">
            <Icon path={mdiToolboxOutline} /> {f.num(count('diterima') + count('dikerjakan'))}
          </span>
          <span className="muted">{t('sr.stat.ready', { n: count('selesai') })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sr.stat.rentOut')}</span>
          <span className="stat-value">
            <Icon path={mdiTent} /> {f.num(rs.out.length)}
          </span>
          <span className={rs.overdue.length ? 'minus' : 'muted'}>{rs.overdue.length ? t('rv.stat.overdue', { n: rs.overdue.length }) : t('sr.stat.upcoming', { n: rs.upcoming.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sr.stat.stock')}</span>
          <span className="stat-value">
            <Icon path={mdiHanger} /> {f.num(stock.length)}
          </span>
          <span className="muted">{t('sr.stat.stockValue', { amount: f.rp(stock.reduce((s, x) => s + x.price, 0)) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sr.stat.income', { month: f.monthYear(m.start) })}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(month.income)}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('sr.stat.saved', { year: y.year })}</span>
          <span className="stat-value">
            <Icon path={mdiLeaf} /> {f.num(year.savedKg, { maximumFractionDigits: 1 })} kg
          </span>
          <span className="muted">{t('sr.stat.savedHint', { r: year.repairs, s: year.sold + year.given })}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('sr.rep.board')}</h2>
          <Link href="/servis-sewa/servis">{t('sr.nav.repair')}</Link>
        </div>
        <div className="srv-board">
          {REPAIR_STATUSES.filter((s) => s !== 'diambil' && s !== 'batal').map((s) => (
            <div key={s}>
              <h3>
                {t('sr.status.' + s)} <span className="muted">({count(s)})</span>
              </h3>
              <ul>
                {repairs
                  .filter((r) => r.status === s)
                  .slice(0, 6)
                  .map((r) => (
                    <li key={r.id}>
                      <strong>{r.item}</strong>
                      <span className="muted small-print">
                        {r.customer} · {f.date(r.received)}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
