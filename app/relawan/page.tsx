import Link from 'next/link';
import { mdiAccountGroupOutline, mdiCashMultiple, mdiClockOutline, mdiPlus, mdiTent } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { EventList } from '@/components/relawan/EventList';
import { yearRange } from '@/lib/adiwiyata';
import { addDays } from '@/lib/wisata-hijau';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { hoursByMember, itemStatus } from '@/lib/relawan';
import { getRvBalance, getRvEvents, getRvItems, getRvLoans, getRvMembers } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan komunitas: anggota, jam relawan tahun ini, saldo kas, alat dipinjam, relawan teraktif, kegiatan terakhir. */
export default async function RvHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const y = yearRange(null, today);
  let data;
  try {
    const [members, events, items, loans, balance] = await Promise.all([
      getRvMembers(supabase, user.id),
      getRvEvents(supabase, user.id, y),
      getRvItems(supabase, user.id),
      getRvLoans(supabase, user.id, addDays(today, -30)),
      getRvBalance(supabase, user.id),
    ]);
    data = { members, events, items, loans, balance };
  } catch {
    return null;
  }
  const { members, events, items, loans, balance } = data;
  if (members.length === 0 && events.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('rv.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/relawan/anggota">{t('rv.start.members')}</Link>
          </li>
          <li>
            <Link href="/relawan/kegiatan">{t('rv.start.event')}</Link>
          </li>
          <li>
            <Link href="/relawan/alat">{t('rv.start.items')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const active = members.filter((m) => m.active);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const top = hoursByMember(events).slice(0, 5);
  const totalHours = top.length ? hoursByMember(events).reduce((s, r) => s + r.hours, 0) : 0;
  const st = itemStatus(items, loans, today);
  const out = loans.filter((l) => !l.returned_date).reduce((s, l) => s + l.quantity, 0);

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/relawan/kegiatan">
          <Icon path={mdiPlus} /> {t('rv.ev.new')}
        </Link>
        <Link className="btn ghost" href="/relawan/kas">
          <Icon path={mdiPlus} /> {t('rv.cash.new')}
        </Link>
      </div>
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('rv.stat.members')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountGroupOutline} /> {f.num(active.length)}
          </span>
          <span className="muted">{t('rv.stat.events', { n: events.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('rv.stat.hours')}</span>
          <span className="stat-value">
            <Icon path={mdiClockOutline} /> {f.num(totalHours, { maximumFractionDigits: 1 })}
          </span>
          <span className="muted">{t('rv.stat.hoursHint')}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('rv.stat.balance')}</span>
          <span className="stat-value">
            <Icon path={mdiCashMultiple} /> {f.rp(balance)}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('rv.stat.items')}</span>
          <span className="stat-value">
            <Icon path={mdiTent} /> {f.num(out)}
          </span>
          <span className={st.overdue.length ? 'minus' : 'muted'}>{st.overdue.length ? t('rv.stat.overdue', { n: st.overdue.length }) : t('rv.stat.itemsHint')}</span>
        </div>
      </div>
      {top.length > 0 && (
        <section className="card stack tight">
          <h2>{t('rv.top')}</h2>
          <ol className="rv-top">
            {top.map((r) => (
              <li key={r.member_id}>
                <span>{names.get(r.member_id) ?? '—'}</span>
                <span className="muted">
                  {t('rv.hoursN', { n: f.num(r.hours, { maximumFractionDigits: 1 }) })} · {t('rv.stat.events', { n: r.events })}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('rv.recent')}</h2>
          <Link href="/relawan/laporan">{t('rv.nav.report')}</Link>
        </div>
        <EventList rows={events.slice(0, 5)} names={names} actions={false} />
      </section>
    </>
  );
}
