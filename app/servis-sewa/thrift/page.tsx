import { ThriftActions, ThriftForm } from '@/components/servis/Thrift';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { THRIFT_CATEGORIES, type Thrift } from '@/lib/servis-sewa';
import { getThrift } from '@/lib/servis-sewa-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Thrift: tambah barang, stok tersedia per kategori dengan tombol jual/salurkan, dan yang keluar bulan ini. */
export default async function ThriftPage({ searchParams }: { searchParams: Promise<{ kategori?: string }> }) {
  const sp = await searchParams;
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const m = monthRange(null, todayIn());
  let data;
  try {
    data = await getThrift(supabase, user.id, m.start);
  } catch {
    return null;
  }
  const cat = (THRIFT_CATEGORIES as readonly string[]).includes(sp.kategori ?? '') ? sp.kategori : null;
  const all = data.filter((x) => x.status === 'tersedia');
  const stock = cat ? all.filter((x) => x.category === cat) : all;
  const out = data.filter((x) => x.status !== 'tersedia');
  const Row = ({ x }: { x: Thrift }) => (
    <li>
      <span className="stack tight">
        <span>
          <strong>{x.name}</strong> · {t('sr.cat.' + x.category)} · <span className="muted">{t('sr.src.' + x.source)}</span>
          {x.consignor && <span className="muted"> ({x.consignor})</span>}
        </span>
        <span className="muted small-print">
          {t('sr.th.in', { date: f.date(x.date_in) })}
          {x.sold_date && ` · ${t(x.status === 'terjual' ? 'sr.th.soldOn' : 'sr.th.givenOn', { date: f.date(x.sold_date) })}`}
          {x.source !== 'donasi' && x.cost > 0 && ` · ${t(x.source === 'titip' ? 'sr.th.consignorShare' : 'sr.th.cost')}: ${f.rp(x.cost)}`}
          {Number(x.weight_kg) > 0 && ` · ${f.num(Number(x.weight_kg))} kg`}
          {x.note && ` · ${x.note}`}
        </span>
        <ThriftActions x={x} />
      </span>
      <span className="bank-amount">
        <strong className={x.status === 'terjual' ? 'plus' : ''}>{x.status === 'terjual' ? f.rp(x.sold_price ?? 0) : x.status === 'disalurkan' ? t('sr.th.given') : f.rp(x.price)}</strong>
      </span>
    </li>
  );
  return (
    <>
      <details className="card" open={data.length === 0}>
        <summary className="bank-summary">{t('sr.th.new')}</summary>
        <ThriftForm userId={user.id} />
      </details>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('sr.th.stock', { n: all.length })}</h2>
          <span className="muted">{t('sr.stat.stockValue', { amount: f.rp(all.reduce((s, x) => s + x.price, 0)) })}</span>
        </div>
        <nav className="row" aria-label={t('rv.cash.category')}>
          <a className="chip" href="/servis-sewa/thrift" aria-current={!cat ? 'page' : undefined}>
            {t('rv.ev.all')}
          </a>
          {THRIFT_CATEGORIES.filter((c) => all.some((x) => x.category === c)).map((c) => (
            <a key={c} className="chip" href={`/servis-sewa/thrift?kategori=${c}`} aria-current={cat === c ? 'page' : undefined}>
              {t('sr.cat.' + c)} ({all.filter((x) => x.category === c).length})
            </a>
          ))}
        </nav>
        {stock.length === 0 ? (
          <p className="muted">{t('sr.th.empty')}</p>
        ) : (
          <ul className="history bank-entries">
            {stock.map((x) => (
              <Row key={x.id} x={x} />
            ))}
          </ul>
        )}
      </section>
      <section className="card stack tight">
        <h2>{t('sr.th.outMonth', { month: f.monthYear(m.start) })}</h2>
        {out.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {out.map((x) => (
              <Row key={x.id} x={x} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
