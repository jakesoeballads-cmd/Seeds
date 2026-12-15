import Link from 'next/link';
import { mdiAlertOutline, mdiFoodApple, mdiHumanGreetingVariant, mdiPlus, mdiRecycle, mdiSilverwareForkKnife } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { FB_CATEGORIES, stockByCategory, summarizeFb, urgent } from '@/lib/food-bank';
import { getFbDonors, getFbLedger, getFbRecipients } from '@/lib/food-bank-data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan: pangan yang harus segera disalurkan, angka tahun ini, stok per kategori, catatan terakhir. */
export default async function FbHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  let data;
  try {
    const [ledger, donors, recipients] = await Promise.all([getFbLedger(supabase, user.id), getFbDonors(supabase, user.id), getFbRecipients(supabase, user.id)]);
    data = { ...ledger, donors, recipients };
  } catch {
    return null;
  }
  const { ins, outs, donors, recipients } = data;
  if (ins.length === 0 && donors.length === 0 && recipients.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('fb.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/food-bank/mitra">{t('fb.start.partners')}</Link>
          </li>
          <li>
            <Link href="/food-bank/masuk">{t('fb.start.in')}</Link>
          </li>
          <li>
            <Link href="/food-bank/salur">{t('fb.start.out')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const today = todayIn();
  const y = yearRange(null, today);
  const stock = stockByCategory(ins, outs);
  const s = summarizeFb(y, ins, outs);
  const soon = urgent(ins, stock, today);
  const donorName = new Map(donors.map((d) => [d.id, d.name]));
  const recName = new Map(recipients.map((r) => [r.id, r.name]));
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  const recent = [...ins.slice(0, 6).map((x) => ({ k: 'in' as const, x })), ...outs.slice(0, 6).map((x) => ({ k: 'out' as const, x }))]
    .sort((a, b) => (a.x.date === b.x.date ? (a.x.created_at < b.x.created_at ? 1 : -1) : a.x.date < b.x.date ? 1 : -1))
    .slice(0, 8);
  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/food-bank/masuk">
          <Icon path={mdiPlus} /> {t('fb.in.new')}
        </Link>
        <Link className="btn ghost" href="/food-bank/salur">
          <Icon path={mdiPlus} /> {t('fb.out.new')}
        </Link>
      </div>
      {soon.length > 0 && (
        <section className="card stack tight fb-urgent">
          <div className="list-header">
            <h2>
              <Icon path={mdiAlertOutline} /> {t('fb.urgent')}
            </h2>
            <Link className="btn small" href="/food-bank/salur">
              {t('fb.out.new')}
            </Link>
          </div>
          <ul className="history bank-entries">
            {soon.map((x) => (
              <li key={x.id}>
                <span>
                  <strong>{t('fb.cat.' + x.category)}</strong> · {num(Number(x.kg))} kg
                  {x.donor_id && <span className="muted"> · {donorName.get(x.donor_id)}</span>}
                </span>
                <span className={x.best_before! < today ? 'minus small-print' : 'small-print'}>{t(x.best_before === today ? 'fb.bestToday' : x.best_before! < today ? 'fb.bestPast' : 'fb.bestTomorrow')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="bank-sub">{t('aw.thisYear', { year: y.year })}</h2>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('fb.stat.rescued')}</span>
          <span className="stat-value">
            <Icon path={mdiFoodApple} /> {num(s.rescued)} kg
          </span>
          <span className="muted">{t('fb.stat.pickups', { n: s.pickups, d: Object.keys(s.donors).length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('fb.stat.portions')}</span>
          <span className="stat-value">
            <Icon path={mdiSilverwareForkKnife} /> {f.num(s.portions)}
          </span>
          <span className="muted">{t('fb.stat.distributed', { kg: num(s.distributed) })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('fb.stat.people')}</span>
          <span className="stat-value">
            <Icon path={mdiHumanGreetingVariant} /> {f.num(s.people)}
          </span>
          <span className="muted">{t('fb.stat.recipients', { n: Object.keys(s.recipients).length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('fb.stat.diverted')}</span>
          <span className="stat-value">
            <Icon path={mdiRecycle} /> {s.divertedPct == null ? '—' : `${s.divertedPct}%`}
          </span>
          <span className="muted">{t('fb.stat.waste', { kg: num(s.wasteKg), b: num(s.waste.buang) })}</span>
        </div>
      </div>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('fb.stockTitle')}</h2>
          <Link href="/food-bank/salur">{t('fb.nav.out')}</Link>
        </div>
        <div className="kb-map">
          {FB_CATEGORIES.filter((c) => (stock[c] ?? 0) > 0).map((c) => (
            <div key={c} className="kb-plot on">
              <span className="small-print muted">{t('fb.cat.' + c)}</span>
              <strong className="lb-big">{num(stock[c])} kg</strong>
            </div>
          ))}
          {!FB_CATEGORIES.some((c) => (stock[c] ?? 0) > 0) && <p className="muted">{t('fb.stockEmpty')}</p>}
        </div>
      </section>
      <section className="card stack tight">
        <div className="list-header">
          <h2>{t('fb.recent')}</h2>
          <Link href="/food-bank/laporan">{t('fb.nav.report')}</Link>
        </div>
        <ul className="history bank-entries">
          {recent.map(({ k, x }) => (
            <li key={k + x.id}>
              <span>
                <span className="muted">{f.date(x.date)}</span> ·{' '}
                {k === 'in' ? (
                  <>
                    <span className="eco-badge fb-fate-in">{t('fb.in.badge')}</span> {x.donor_id ? donorName.get(x.donor_id) : ''}
                  </>
                ) : (
                  <>
                    <span className={`eco-badge fb-fate-${x.fate}`}>{t('fb.fate.' + x.fate)}</span> {x.recipient_id ? recName.get(x.recipient_id) : ''}
                  </>
                )}
                <span className="muted"> · {t('fb.cat.' + x.category)}</span>
              </span>
              <strong className={k === 'in' ? 'plus' : ''}>
                {k === 'in' ? '+' : '−'}
                {num(Number(x.kg))} kg
              </strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
