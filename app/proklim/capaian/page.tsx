import { DeleteRow } from '@/components/adiwiyata/DeleteRow';
import { OutputForm } from '@/components/proklim/OutputForm';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { PK_INDICATORS, PK_UNIT, summarizePk } from '@/lib/proklim';
import { getPkOutputs } from '@/lib/proklim-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Capaian angka tahun ini: total per indikator dan daftar catatan. */
export default async function OutputsPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const y = yearRange(null, todayIn());
  let rows;
  try {
    rows = await getPkOutputs(supabase, user.id, y);
  } catch {
    return null;
  }
  const s = summarizePk([], rows);
  const shown = PK_INDICATORS.filter((k) => s.totals[k] != null);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('pk.out.new')}</h2>
        <OutputForm userId={user.id} />
      </section>
      <section className="card stack tight">
        <h2>{t('pk.out.year', { year: y.year })}</h2>
        {shown.length > 0 && (
          <div className="stats pk-totals">
            {shown.map((k) => (
              <div key={k} className="stat">
                <span className="stat-label">{t('pk.ind.' + k)}</span>
                <span className="stat-value">
                  {f.num(s.totals[k], { maximumFractionDigits: 1 })} <small>{PK_UNIT[k]}</small>
                </span>
              </div>
            ))}
          </div>
        )}
        {rows.length === 0 ? (
          <p className="muted">{t('aw.rec.none')}</p>
        ) : (
          <ul className="history bank-entries">
            {rows.map((r) => (
              <li key={r.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(r.date)}</span> · {t('pk.ind.' + r.indicator)}
                    {r.location && <span className="muted"> · {r.location}</span>}
                    {r.note && <span className="muted"> · {r.note}</span>}
                  </span>
                  <DeleteRow table="pk_outputs" id={r.id} />
                </span>
                <span className="bank-amount">
                  <strong>
                    {f.num(Number(r.quantity), { maximumFractionDigits: 2 })} {PK_UNIT[r.indicator]}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
