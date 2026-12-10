import { RentalActions, RentalForm, RentItems } from '@/components/servis/Rentals';
import { DeleteRental } from '@/components/servis/Thrift';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { rentalStatus, type Rental } from '@/lib/servis-sewa';
import { getRentals, getRentItems } from '@/lib/servis-sewa-data';
import { getUser } from '@/lib/supabase/server';
import { addDays } from '@/lib/wisata-hijau';

export const dynamic = 'force-dynamic';

/** Sewa barang: form sewa, yang sedang keluar (telat ditandai), pesanan mendatang, yang kembali 30 hari terakhir, dan daftar barang. */
export default async function RentPage() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  let data;
  try {
    const [items, rentals] = await Promise.all([getRentItems(supabase, user.id), getRentals(supabase, user.id, addDays(today, -30))]);
    data = { items, rentals };
  } catch {
    return null;
  }
  const st = rentalStatus(data.items, data.rentals, today);
  const name = new Map(data.items.map((i) => [i.id, i.name]));
  const late = new Set(st.overdue.map((r) => r.id));
  const back = data.rentals.filter((r) => r.returned_date);
  const Row = ({ r }: { r: Rental }) => (
    <li>
      <span className="stack tight">
        <span>
          <strong>{name.get(r.item_id) ?? '—'}</strong> × {r.quantity} · {r.customer}
          {r.phone && <span className="muted"> · {r.phone}</span>}
        </span>
        <span className={late.has(r.id) ? 'minus small-print' : 'muted small-print'}>
          {f.date(r.start_date)} – {f.date(r.due_date)}
          {r.returned_date && ` · ${t('rv.loan.returnedOn', { date: f.date(r.returned_date) })}`}
          {late.has(r.id) && ` · ${t('rv.loan.late')}`}
          {r.deposit > 0 && ` · ${t(r.deposit_back ? 'sr.rent.depositBack' : 'sr.rent.depositHeld', { amount: f.rp(r.deposit) })}`}
          {r.note && ` · ${r.note}`}
        </span>
        <RentalActions r={r} />
        <DeleteRental id={r.id} />
      </span>
      <span className="bank-amount">
        <strong>{f.rp(r.total)}</strong>
        {r.total > 0 && <span className={r.paid ? 'plus small-print' : 'minus small-print'}>{t(r.paid ? 'sr.paid' : 'sr.unpaid')}</span>}
      </span>
    </li>
  );
  const List = ({ rows, empty }: { rows: Rental[]; empty?: string }) =>
    rows.length === 0 ? (
      empty ? <p className="muted">{empty}</p> : null
    ) : (
      <ul className="history bank-entries">
        {rows.map((r) => (
          <Row key={r.id} r={r} />
        ))}
      </ul>
    );
  return (
    <>
      <section className="card stack tight">
        <h2>{t('sr.rent.new')}</h2>
        {data.items.length === 0 ? <p className="muted">{t('rv.item.empty')}</p> : <RentalForm userId={user.id} items={data.items.filter((i) => i.active)} available={st.available} />}
        <h3>{t('sr.rent.out', { n: st.out.length })}</h3>
        <List rows={st.out} empty={t('sr.rent.none')} />
        {st.upcoming.length > 0 && (
          <>
            <h3>{t('sr.rent.upcoming', { n: st.upcoming.length })}</h3>
            <List rows={[...st.upcoming].reverse()} />
          </>
        )}
        {back.length > 0 && (
          <details>
            <summary className="bank-summary">{t('rv.loan.back', { n: back.length })}</summary>
            <List rows={back} />
          </details>
        )}
      </section>
      <RentItems userId={user.id} items={data.items} available={st.available} />
    </>
  );
}
