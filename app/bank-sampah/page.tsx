import Link from 'next/link';
import { mdiAccountGroupOutline, mdiCashMultiple, mdiPiggyBankOutline, mdiScaleBalance, mdiPlus, mdiTagOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { buildLedger, monthRange, summarize, todayIn } from '@/lib/bank-sampah';
import { getBalances, getCustomers, getDeposits, getPayouts, getRecent, getTypes } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { EntryList } from '@/components/bank/EntryList';

export const dynamic = 'force-dynamic';

/** Ringkasan bank sampah: angka bulan ini, saldo tabungan, dan transaksi terakhir. */
export default async function BankHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const month = monthRange(null, todayIn());
  let data;
  try {
    const [types, customers, balances, deposits, payouts, recent] = await Promise.all([
      getTypes(supabase, user.id),
      getCustomers(supabase, user.id),
      getBalances(supabase, user.id),
      getDeposits(supabase, user.id, month),
      getPayouts(supabase, user.id, month),
      getRecent(supabase, user.id, 10),
    ]);
    data = { types, customers, balances, deposits, payouts, recent };
  } catch {
    return null; // Tabel belum ada: pesannya ditampilkan oleh layout.
  }
  const { types, customers, balances, deposits, payouts, recent } = data;
  const sum = summarize(deposits, payouts);
  const saved = balances.reduce((s, b) => s + Number(b.balance), 0);
  const names = new Map(customers.map((c) => [c.id, `${c.code} · ${c.name}`]));
  const rows = buildLedger(recent.deposits, recent.payouts).reverse().slice(0, 10);
  const units = Object.entries(sum.byUnit);

  if (types.length === 0 || customers.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('bs.start.title')}</h2>
        <p>{t('bs.start.text')}</p>
        <ol className="bank-steps">
          <li className={types.length ? 'done' : ''}>
            <Link href="/bank-sampah/jenis">{t('bs.start.types')}</Link>
          </li>
          <li className={customers.length ? 'done' : ''}>
            <Link href="/bank-sampah/nasabah">{t('bs.start.customers')}</Link>
          </li>
          <li>{t('bs.start.deposit')}</li>
        </ol>
      </section>
    );
  }

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/bank-sampah/setoran">
          <Icon path={mdiPlus} /> {t('bs.nav.deposit')}
        </Link>
        <Link className="btn ghost" href="/bank-sampah/nasabah">
          <Icon path={mdiAccountGroupOutline} /> {t('bs.cust.add')}
        </Link>
        <Link className="btn ghost" href="/bank-sampah/jenis">
          <Icon path={mdiTagOutline} /> {t('bs.nav.types')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('bs.thisMonth', { month: f.monthYear(month.start) })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('bs.stat.weight')}</span>
          <span className="stat-value">
            <Icon path={mdiScaleBalance} /> {f.num(sum.byUnit.kg ?? 0, { maximumFractionDigits: 1 })} kg
          </span>
          {units.filter(([u]) => u !== 'kg').map(([u, q]) => (
            <span key={u} className="muted">+ {f.num(q, { maximumFractionDigits: 2 })} {t('bs.unit.' + u)}</span>
          ))}
        </div>
        <div className="stat">
          <span className="stat-label">{t('bs.stat.deposits')}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(sum.depositTotal)}
          </span>
          <span className="muted">{t('bs.stat.depositCount', { n: sum.depositCount, c: sum.activeCustomers })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('bs.stat.savings')}</span>
          <span className="stat-value">
            <Icon path={mdiPiggyBankOutline} /> {f.rp(saved)}
          </span>
          <span className="muted">{t('bs.stat.customers', { n: customers.filter((c) => c.active).length })}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('bs.recent')}</h2>
          <Link href="/bank-sampah/laporan">{t('bs.nav.report')}</Link>
        </div>
        <EntryList rows={rows} names={names} showBalance={false} />
      </section>
    </>
  );
}
