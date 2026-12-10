import Link from 'next/link';
import { mdiMagnify } from '@mdi/js';
import { CustomerForm } from '@/components/bank/CustomerForm';
import { Icon } from '@/components/Icon';
import { cleanSearch, nextCode } from '@/lib/bank-sampah';
import { getBalances, getCustomers } from '@/lib/bank-sampah-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Daftar nasabah dengan saldo tabungan, pencarian, dan form tambah nasabah. */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; semua?: string }> }) {
  const sp = await searchParams;
  const q = cleanSearch(String(sp.q ?? '')).toLowerCase();
  const all = sp.semua === '1';
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let customers, balances;
  try {
    [customers, balances] = await Promise.all([getCustomers(supabase, user.id), getBalances(supabase, user.id)]);
  } catch {
    return null;
  }
  const bal = new Map(balances.map((b) => [b.customer_id, b]));
  const inactive = customers.filter((c) => !c.active).length;
  const shown = customers.filter(
    (c) => (all || c.active) && (!q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.phone.includes(q)),
  );

  return (
    <>
      <details className="card" open={customers.length === 0}>
        <summary className="bank-summary">{t('bs.cust.add')}</summary>
        <CustomerForm userId={user.id} suggestedCode={nextCode(customers.map((c) => c.code))} />
      </details>

      <section className="card stack tight">
        <form className="search-bar" role="search">
          <input name="q" defaultValue={q} placeholder={t('bs.cust.search')} aria-label={t('bs.cust.search')} />
          {all && <input type="hidden" name="semua" value="1" />}
          <button className="btn">
            <Icon path={mdiMagnify} /> {t('bs.searchBtn')}
          </button>
        </form>
        <p className="muted">
          {t('bs.cust.count', { n: shown.length })}
          {inactive > 0 && (
            <>
              {' · '}
              <Link href={all ? '/bank-sampah/nasabah' : '/bank-sampah/nasabah?semua=1'}>
                {all ? t('bs.cust.hideInactive') : t('bs.cust.showInactive', { n: inactive })}
              </Link>
            </>
          )}
        </p>
        {shown.length === 0 ? (
          <p className="muted">{customers.length ? t('bs.cust.noMatch') : t('bs.cust.empty')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('bs.cust.code')}</th>
                  <th>{t('bs.cust.name')}</th>
                  <th className="num">{t('bs.balance')}</th>
                  <th>{t('bs.cust.last')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const b = bal.get(c.id);
                  return (
                    <tr key={c.id} className={c.active ? '' : 'inactive'}>
                      <td>{c.code}</td>
                      <td>
                        <Link href={`/bank-sampah/nasabah/${c.id}`}>{c.name}</Link>
                        {c.phone && (
                          <>
                            <br />
                            <span className="muted">{c.phone}</span>
                          </>
                        )}
                      </td>
                      <td className="num">
                        <strong>{f.rp(Number(b?.balance ?? 0))}</strong>
                      </td>
                      <td>{b?.last_date ? f.date(b.last_date) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
