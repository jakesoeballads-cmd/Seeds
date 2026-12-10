import Link from 'next/link';
import { mdiAccountGroupOutline, mdiAlertOutline, mdiHandCoinOutline, mdiPiggyBankOutline, mdiPlus, mdiStorefrontOutline } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { computeShu, loanStatus, savingTotals } from '@/lib/koperasi';
import { getKopLedger, getKopLoans, getKopMembers, getKopRepayments, getKopSavings, getKopSettings } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Ringkasan koperasi: anggota, total simpanan, pinjaman beredar dan tunggakan, perkiraan SHU tahun berjalan. */
export default async function KopHome() {
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase) return null;
  const today = todayIn();
  const y = yearRange(null, today);
  let data;
  try {
    const [members, savings, loans, repayments, ledger, settings] = await Promise.all([
      getKopMembers(supabase, user.id),
      getKopSavings(supabase, user.id),
      getKopLoans(supabase, user.id),
      getKopRepayments(supabase, user.id),
      getKopLedger(supabase, user.id, y),
      getKopSettings(supabase, user.id),
    ]);
    data = { members, savings, loans, repayments, ledger, settings };
  } catch {
    return null;
  }
  const { members, savings, loans, repayments, ledger, settings } = data;
  if (members.length === 0) {
    return (
      <section className="card stack tight">
        <h2>{t('ko.start.title')}</h2>
        <p>{t('rv.start.text')}</p>
        <ol className="bank-steps">
          <li>
            <Link href="/koperasi/laporan#pengaturan">{t('ko.start.settings')}</Link>
          </li>
          <li>
            <Link href="/koperasi/anggota">{t('ko.start.members')}</Link>
          </li>
          <li>
            <Link href="/koperasi/simpanan">{t('ko.start.savings')}</Link>
          </li>
          <li>
            <Link href="/koperasi/usaha">{t('ko.start.business')}</Link>
          </li>
        </ol>
      </section>
    );
  }
  const names = new Map(members.map((m) => [m.id, m.name]));
  const tot = savingTotals(savings);
  const open = loans.map((l) => ({ l, s: loanStatus(l, repayments, today) })).filter((x) => !x.s.done);
  const outstanding = open.reduce((s, x) => s + x.s.left, 0);
  const late = open.filter((x) => x.s.arrears > 0);
  const shu = computeShu(y, settings, ledger, loans, repayments, savings);

  return (
    <>
      <div className="row">
        <Link className="btn aksen" href="/koperasi/simpanan">
          <Icon path={mdiPlus} /> {t('ko.sav.new')}
        </Link>
        <Link className="btn ghost" href="/koperasi/pinjaman">
          <Icon path={mdiPlus} /> {t('ko.loan.new')}
        </Link>
        <Link className="btn ghost" href="/koperasi/usaha">
          <Icon path={mdiPlus} /> {t('ko.led.new')}
        </Link>
      </div>
      <div className="stats">
        <div className="stat">
          <span className="stat-label">{t('rv.stat.members')}</span>
          <span className="stat-value">
            <Icon path={mdiAccountGroupOutline} /> {f.num(members.filter((m) => m.active).length)}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('ko.stat.savings')}</span>
          <span className="stat-value">
            <Icon path={mdiPiggyBankOutline} /> {f.rp(tot.total)}
          </span>
          <span className="muted small">
            {t('ko.kind.pokok')} {f.rp(tot.pokok)} · {t('ko.kind.wajib')} {f.rp(tot.wajib)} · {t('ko.kind.sukarela')} {f.rp(tot.sukarela)}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('ko.stat.loans')}</span>
          <span className="stat-value">
            <Icon path={mdiHandCoinOutline} /> {f.rp(outstanding)}
          </span>
          <span className={late.length ? 'minus' : 'muted'}>{late.length ? t('ko.stat.late', { n: late.length }) : t('ko.stat.loansN', { n: open.length })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t('ko.stat.shu', { year: y.year })}</span>
          <span className="stat-value">
            <Icon path={mdiStorefrontOutline} /> {f.rp(shu.shu)}
          </span>
          <span className="muted">{t('ko.stat.shuHint')}</span>
        </div>
      </div>
      {late.length > 0 && (
        <section className="card stack tight">
          <h2>
            <Icon path={mdiAlertOutline} /> {t('ko.late.title')}
          </h2>
          <ul className="history bank-entries">
            {late.map(({ l, s }) => (
              <li key={l.id}>
                <span>
                  <Link href={`/koperasi/anggota/${l.member_id}`}>{names.get(l.member_id) ?? '—'}</Link>
                  <span className="muted"> · {t('ko.loan.of', { amount: f.rp(l.principal), date: f.date(l.date) })}</span>
                </span>
                <strong className="minus">{f.rp(s.arrears)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
