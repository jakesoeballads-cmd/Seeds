import type { Restock, Sale } from '@/lib/toko-hijau';
import { getI18n } from '@/lib/i18n-server';
import { CancelEntry } from './CancelEntry';

type Row = { kind: 'sale'; s: Sale } | { kind: 'restock'; r: Restock };

/** Daftar penjualan (+) dan stok masuk, terbaru dulu. */
export async function TxList({ sales = [], restocks = [], limit }: { sales?: Sale[]; restocks?: Restock[]; limit?: number }) {
  const { t, f } = await getI18n();
  const rows: Row[] = [...sales.map((s) => ({ kind: 'sale' as const, s })), ...restocks.map((r) => ({ kind: 'restock' as const, r }))];
  const key = (x: Row) => (x.kind === 'sale' ? x.s.date + x.s.created_at : x.r.date + x.r.created_at);
  rows.sort((a, b) => key(b).localeCompare(key(a)));
  const shown = limit ? rows.slice(0, limit) : rows;
  if (shown.length === 0) return <p className="muted">{t('th.noEntries')}</p>;
  return (
    <ul className="history bank-entries">
      {shown.map((x) =>
        x.kind === 'sale' ? (
          <li key={'s' + x.s.id}>
            <span className="stack tight">
              <span>
                <span className="muted">{f.date(x.s.date)}</span> · <strong>{t('th.sale.one')}</strong> · {t('th.pay.' + x.s.method)}
              </span>
              <span className="muted small-print">
                {(x.s.items ?? []).map((it) => `${it.product_name} ${f.num(Number(it.quantity), { maximumFractionDigits: 2 })} ${t('th.unit.' + it.unit)}${it.own_container ? ' ♻' : ''}`).join(', ')}
                {x.s.note && ` · ${x.s.note}`}
              </span>
              <CancelEntry kind="sale" id={x.s.id} />
            </span>
            <span className="bank-amount">
              <strong className="plus">+{f.rp(x.s.total)}</strong>
            </span>
          </li>
        ) : (
          <li key={'r' + x.r.id}>
            <span className="stack tight">
              <span>
                <span className="muted">{f.date(x.r.date)}</span> · <strong>{t('th.stock.one')}</strong> · {x.r.product_name}
              </span>
              <span className="muted small-print">
                +{f.num(Number(x.r.quantity), { maximumFractionDigits: 2 })} {t('th.unit.' + x.r.unit)}
                {x.r.supplier_name && ` · ${x.r.supplier_name}`}
                {x.r.note && ` · ${x.r.note}`}
              </span>
              <CancelEntry kind="restock" id={x.r.id} />
            </span>
            <span className="bank-amount">{x.r.cost > 0 && <span className="muted">{f.rp(x.r.cost)}</span>}</span>
          </li>
        ),
      )}
    </ul>
  );
}
