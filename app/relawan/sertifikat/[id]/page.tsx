import Link from 'next/link';
import { mdiArrowLeft, mdiPrinterOutline } from '@mdi/js';
import { PrintButton } from '@/components/bank/PrintButton';
import { Icon } from '@/components/Icon';
import { yearRange } from '@/lib/adiwiyata';
import { todayIn } from '@/lib/bank-sampah';
import { getI18n } from '@/lib/i18n-server';
import { getRvEvents } from '@/lib/relawan-data';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Sertifikat jam relawan satu anggota untuk satu tahun, siap cetak. Hanya untuk pemilik buku. */
export default async function CertificatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tahun?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const today = todayIn();
  const y = yearRange(sp.tahun, today);
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  if (!user || !supabase || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  let data;
  try {
    const [{ data: member }, events, { data: profile }] = await Promise.all([
      supabase.from('rv_members').select('id, name, role').eq('owner_id', user.id).eq('id', id).maybeSingle(),
      getRvEvents(supabase, user.id, y),
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    ]);
    data = { member, events, org: (profile?.full_name as string | undefined) ?? '' };
  } catch {
    return null;
  }
  if (!data.member) return <p className="muted">{t('rv.cert.notFound')}</p>;
  const mine = data.events
    .map((e) => ({ e, a: (e.attendance ?? []).find((a) => a.member_id === id) }))
    .filter((x) => x.a)
    .reverse();
  const hours = mine.reduce((s, x) => s + Number(x.a!.hours), 0);
  const num = (n: number) => f.num(n, { maximumFractionDigits: 1 });
  return (
    <>
      <div className="row no-print">
        <Link className="btn small ghost" href="/relawan/anggota">
          <Icon path={mdiArrowLeft} /> {t('rv.nav.members')}
        </Link>
        <Link className="btn small ghost" href={`/relawan/sertifikat/${id}?tahun=${y.year - 1}`}>
          {y.year - 1}
        </Link>
        <Link className="btn small ghost" href={`/relawan/sertifikat/${id}?tahun=${y.year + 1}`}>
          {y.year + 1}
        </Link>
        <PrintButton label={t('bs.rep.print')} icon={mdiPrinterOutline} />
      </div>
      <section className="card rv-cert">
        <p className="rv-cert-kicker">{t('rv.cert.kicker')}</p>
        <h2>{t('rv.cert.title')}</h2>
        <p>{t('rv.cert.given')}</p>
        <p className="rv-cert-name">{data.member.name as string}</p>
        <p>{t('rv.cert.body', { org: data.org || '—', year: y.year })}</p>
        <p className="rv-cert-hours">{t('rv.hoursN', { n: num(hours) })}</p>
        <p className="muted">{t('rv.cert.events', { n: mine.length })}</p>
        {mine.length > 0 && (
          <table className="table bank-table rv-cert-table">
            <tbody>
              {mine.map(({ e, a }) => (
                <tr key={e.id}>
                  <td>{f.date(e.date)}</td>
                  <td>{e.title}</td>
                  <td className="num">{num(Number(a!.hours))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="rv-cert-sign">
          <span>{t('rv.cert.issued', { date: f.date(today) })}</span>
          <span className="rv-cert-line">{data.org}</span>
        </div>
        <p className="muted small-print">{t('rv.cert.note')}</p>
      </section>
    </>
  );
}
