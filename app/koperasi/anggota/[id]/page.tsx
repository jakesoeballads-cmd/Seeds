import Link from 'next/link';
import { mdiArrowLeft, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { DeleteKop, SavingForm } from '@/components/koperasi/SavingForm';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { KOP_KINDS, loanStatus, savingBalances, wajibArrears, type KopMember } from '@/lib/koperasi';
import { getKopLoans, getKopRepayments, getKopSavings, getKopSettings } from '@/lib/koperasi-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Buku anggota: saldo per jenis simpanan, riwayat simpanan dengan saldo berjalan, dan pinjaman. Bisa dicetak. */
export default async function KopMemberBook({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const today = todayIn();
  let data;
  try {
    const [{ data: member }, savings, loans, repayments, settings, { data: profile }] = await Promise.all([
      supabase.from('kop_members').select('id, number, name, phone, address, joined, active').eq('owner_id', user.id).eq('id', id).maybeSingle(),
      getKopSavings(supabase, user.id, undefined, id),
      getKopLoans(supabase, user.id, id),
      getKopRepayments(supabase, user.id),
      getKopSettings(supabase, user.id),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { member: member as KopMember | null, savings, loans, repayments, settings, org: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  const m = data.member;
  if (!m) return <p className="muted">{t('rv.cert.notFound')}</p>;
  const bal = savingBalances(data.savings)[m.id] ?? { pokok: 0, wajib: 0, sukarela: 0, total: 0 };
  const due = wajibArrears(m, data.savings, today, data.settings.wajib);
  // saldo berjalan, dari yang terlama
  let run = 0;
  const rows = [...data.savings].reverse().map((r) => ({ r, after: (run += r.direction === 'setor' ? r.amount : -r.amount) })).reverse();

  return (
    <>
      <div className="row no-print">
        <Link className="btn small ghost" href="/koperasi/anggota">
          <Icon path={mdiArrowLeft} /> {t('ko.nav.members')}
        </Link>
        <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
      </div>
      <section className="card stack tight bank-report">
        <div className="print-only">
          <p>{data.org}</p>
        </div>
        <div className="list-header">
          <h2>
            {m.number && <span className="muted">{m.number} · </span>}
            {m.name}
          </h2>
          <span className="muted">
            {m.joined && t('ko.mem.since', { date: f.date(m.joined) })}
            {m.phone && ` · ${m.phone}`}
          </span>
        </div>
        {m.address && <p className="muted">{m.address}</p>}
        <div className="stats">
          {KOP_KINDS.map((k) => (
            <div className="stat" key={k}>
              <span className="stat-label">{t('ko.kind.' + k)}</span>
              <span className="stat-value">{f.rp(bal[k])}</span>
              {k === 'wajib' && due > 0 && <span className="minus">{t('ko.mem.wajibDue', { amount: f.rp(due) })}</span>}
            </div>
          ))}
          <div className="stat">
            <span className="stat-label">{t('bs.rep.total')}</span>
            <span className="stat-value">{f.rp(bal.total)}</span>
          </div>
        </div>

        <h3>{t('ko.nav.savings')}</h3>
        {rows.length === 0 ? (
          <p className="muted">{t('th.noEntries')}</p>
        ) : (
          <div className="table-wrap">
            <table className="table bank-table">
              <thead>
                <tr>
                  <th>{t('bs.date')}</th>
                  <th>{t('ko.sav.kind')}</th>
                  <th className="num">{t('ko.dir.setor')}</th>
                  <th className="num">{t('ko.dir.tarik')}</th>
                  <th className="num">{t('ko.sav.balance')}</th>
                  <th className="no-print" aria-label={t('bs.actions')} />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ r, after }) => (
                  <tr key={r.id}>
                    <td>{f.date(r.date)}</td>
                    <td>
                      {t('ko.kind.' + r.kind)}
                      {r.note && <span className="muted"> · {r.note}</span>}
                    </td>
                    <td className="num">{r.direction === 'setor' ? f.rp(r.amount) : ''}</td>
                    <td className="num">{r.direction === 'tarik' ? f.rp(r.amount) : ''}</td>
                    <td className="num">{f.rp(after)}</td>
                    <td className="no-print">
                      <DeleteKop table="kop_savings" id={r.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>{t('ko.nav.loans')}</h3>
        {data.loans.length === 0 ? (
          <p className="muted">{t('ko.loan.none')}</p>
        ) : (
          <ul className="history bank-entries">
            {data.loans.map((l) => {
              const s = loanStatus(l, data.repayments, today);
              return (
                <li key={l.id}>
                  <span className="stack tight">
                    <span>
                      <strong>{f.rp(l.principal)}</strong> · {f.date(l.date)} · {t('ko.loan.terms', { rate: f.num(Number(l.rate)), months: l.months })}
                      {l.purpose && <span className="muted"> · {l.purpose}</span>}
                    </span>
                    <span className="muted small-print">{t('ko.loan.paidOf', { paid: f.rp(s.paid), due: f.rp(s.due) })}</span>
                  </span>
                  <span className="bank-amount">
                    {s.done ? <span className="eco-badge">{t('ko.loan.done')}</span> : <strong className={s.arrears ? 'minus' : ''}>{f.rp(s.left)}</strong>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <details className="card no-print">
        <summary className="bank-summary">{t('ko.sav.new')}</summary>
        <SavingForm userId={user.id} members={[m]} settings={data.settings} member={m.id} />
      </details>
    </>
  );
}
