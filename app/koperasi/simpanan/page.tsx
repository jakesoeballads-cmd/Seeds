import Link from 'next/link';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { DeleteKop, SavingForm } from '@/components/koperasi/SavingForm';
import { monthRange, todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getKopMembers, getKopSavings, getKopSettings } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Setoran dan penarikan simpanan per bulan. */
export default async function KopSavingsPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const m = monthRange(sp.bulan, todayIn());
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [rows, members, settings] = await Promise.all([getKopSavings(supabase, user.id, m), getKopMembers(supabase, user.id), getKopSettings(supabase, user.id)]);
    data = { rows, members, settings };
  } catch {
    return null;
  }
  const names = new Map(data.members.map((x) => [x.id, x.name]));
  const sum = (d: string) => data.rows.filter((r) => r.direction === d).reduce((s, r) => s + r.amount, 0);
  return (
    <>
      <section className="card stack tight">
        <h2>{t('ko.sav.new')}</h2>
        {data.members.length === 0 ? <p className="muted">{t('rv.ev.noMembers')}</p> : <SavingForm userId={user.id} members={data.members.filter((x) => x.active)} settings={data.settings} />}
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <Link className="btn small ghost" href={`/koperasi/simpanan?bulan=${m.prev}`} aria-label={t('bs.rep.prev')}>
            <Icon path={mdiChevronLeft} />
          </Link>
          <h2>{f.monthYear(m.start)}</h2>
          <Link className="btn small ghost" href={`/koperasi/simpanan?bulan=${m.next}`} aria-label={t('bs.rep.next')}>
            <Icon path={mdiChevronRight} />
          </Link>
        </div>
        <p>
          {t('ko.dir.setor')} <strong className="plus">{f.rp(sum('setor'))}</strong> · {t('ko.dir.tarik')} <strong className="minus">{f.rp(sum('tarik'))}</strong>
        </p>
        {data.rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.rows.map((r) => (
              <li key={r.id}>
                <span className="stack tight">
                  <span>
                    <span className="muted">{f.date(r.date)}</span> · <Link href={`/koperasi/anggota/${r.member_id}`}>{names.get(r.member_id) ?? '—'}</Link> · {t('ko.kind.' + r.kind)}
                    {r.note && <span className="muted"> · {r.note}</span>}
                  </span>
                  <DeleteKop table="kop_savings" id={r.id} />
                </span>
                <span className="bank-amount">
                  <strong className={r.direction === 'setor' ? 'plus' : 'minus'}>
                    {r.direction === 'setor' ? '+' : '−'}
                    {f.rp(r.amount)}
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
