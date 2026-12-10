import { RepairActions, RepairForm } from '@/components/servis/Repairs';
import { addDays } from '@/lib/wisata-hijau';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { warrantyUntil, type Repair } from '@/lib/servis-sewa';
import { getRepairs, REPAIR_COLS } from '@/lib/servis-sewa-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Order servis: form terima/ubah, yang sedang berjalan, dan riwayat 90 hari. ?ubah=<id> membuka form ubah. */
export default async function RepairsPage({ searchParams }: { searchParams: Promise<{ ubah?: string }> }) {
  const sp = await searchParams;
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  let editing: Repair | null = null;
  try {
    data = await getRepairs(supabase, user.id, addDays(today, -90));
    if (sp.ubah && /^[0-9a-f-]{36}$/i.test(sp.ubah)) {
      const { data: one } = await supabase.from('srv_repairs').select(REPAIR_COLS).eq('owner_id', user.id).eq('id', sp.ubah).maybeSingle();
      editing = (one as Repair | null) ?? null;
    }
  } catch {
    return null;
  }
  const active = data.filter((r) => r.status === 'diterima' || r.status === 'dikerjakan' || r.status === 'selesai');
  const past = data.filter((r) => r.status === 'diambil' || r.status === 'batal');
  const Row = ({ r }: { r: Repair }) => {
    const w = warrantyUntil(r);
    return (
      <li>
        <span className="stack tight">
          <span>
            <span className={`eco-badge srv-${r.status}`}>{t('sr.status.' + r.status)}</span> <strong>{r.item}</strong> · {r.customer}
            {r.phone && <span className="muted"> · {r.phone}</span>}
          </span>
          <span className="muted small-print">
            {t('sr.cat.' + r.category)} · {t('sr.rep.in', { date: f.date(r.received) })}
            {r.done_date && ` · ${t('sr.rep.doneOn', { date: f.date(r.done_date) })}`}
            {r.picked_date && ` · ${t('sr.rep.pickedOn', { date: f.date(r.picked_date) })}`}
            {w && ` · ${t(w >= today ? 'sr.rep.warrantyTo' : 'sr.rep.warrantyEnded', { date: f.date(w) })}`}
          </span>
          {r.problem && <span className="small-print">{r.problem}</span>}
          <RepairActions r={r} />
        </span>
        <span className="bank-amount">
          <strong>{r.price ? f.rp(r.price) : r.estimate ? `± ${f.rp(r.estimate)}` : t('sr.free')}</strong>
          {r.price > 0 && <span className={r.paid ? 'plus small-print' : 'minus small-print'}>{t(r.paid ? 'sr.paid' : 'sr.unpaid')}</span>}
        </span>
      </li>
    );
  };
  return (
    <>
      <details className="card" open={!!editing || data.length === 0}>
        <summary className="bank-summary">{editing ? t('sr.rep.edit') : t('sr.rep.new')}</summary>
        <RepairForm key={editing?.id ?? 'baru'} userId={user.id} repair={editing ?? undefined} />
      </details>
      <section className="card stack tight">
        <h2>{t('sr.rep.active', { n: active.length })}</h2>
        {active.length === 0 ? (
          <p className="muted">{t('sr.rep.none')}</p>
        ) : (
          <ul className="history bank-entries">
            {active.map((r) => (
              <Row key={r.id} r={r} />
            ))}
          </ul>
        )}
        {past.length > 0 && (
          <details>
            <summary className="bank-summary">{t('sr.rep.past', { n: past.length })}</summary>
            <ul className="history bank-entries">
              {past.map((r) => (
                <Row key={r.id} r={r} />
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  );
}
