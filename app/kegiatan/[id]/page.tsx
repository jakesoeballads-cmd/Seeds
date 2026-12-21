import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProgressBar, when } from '@/components/ActivityBits';
import { AdminDeleteActivity } from '@/components/AdminDeleteActivity';
import { Gallery } from '@/components/Gallery';
import { DonateBox } from '@/components/DonateBox';
import { JoinBox } from '@/components/JoinBox';
import { ManageParticipants } from '@/components/ManageParticipants';
import { ShareBox } from '@/components/ShareBox';
import { isAdmin } from '@/lib/admin';
import { editDeadline, editLocked, hasEnded } from '@/lib/constants';
import { contactHref } from '@/lib/contact';
import { getActivity } from '@/lib/data';
import { getI18n } from '@/lib/i18n-server';
import { directionsUrl, embedUrl, openUrl } from '@/lib/maps';
import { photosOf } from '@/lib/scene';
import { SITE_URL } from '@/lib/supabase/config';
import { getUser } from '@/lib/supabase/server';
import type { Participant } from '@/lib/types';
import { getWallet } from '@/lib/wallet';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { mdiAccountGroup, mdiCalendar, mdiEmailOutline, mdiPhoneOutline, mdiMapMarker, mdiPencil, mdiSprout } from '@mdi/js';
import { Icon } from '@/components/Icon';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getActivity((await params).id);
  if (!a) return {};
  // Preview saat link dibagikan (WhatsApp dll): judul, lokasi + ringkasan, dan foto pertama kegiatan.
  const description = `${a.location_name} · ${a.description}`.slice(0, 160);
  const images = a.photos[0] ? [{ url: a.photos[0] }] : [{ url: '/og-image.png', width: 1200, height: 630 }];
  return {
    title: a.title,
    description,
    alternates: { canonical: `/kegiatan/${a.id}` },
    openGraph: { type: 'article', title: a.title, description, images, siteName: 'Benih' },
    twitter: { card: 'summary_large_image', title: a.title, description, images: images.map((i) => i.url) },
  };
}

const PARTICIPANT_COLUMNS = 'id, activity_id, user_id, role, status, agreed_benih, created_at, profile:profiles(full_name)';

export default async function ActivityPage({ params }: Props) {
  const { id } = await params;
  const { t, f, lang } = await getI18n();
  const [a, { supabase, user }] = await Promise.all([getActivity(id), getUser()]);
  if (!a) notFound();
  const admin = user ? await isAdmin(supabase) : false;

  const own = !!user && user.id === a.owner_id;
  let myJoin: Participant | null = null;
  let participants: Participant[] = [];
  if (supabase && user) {
    if (own) {
      const { data } = await supabase.from('participants').select(PARTICIPANT_COLUMNS).eq('activity_id', a.id).order('created_at');
      participants = (data ?? []) as unknown as Participant[];
    } else {
      const { data } = await supabase.from('participants').select(PARTICIPANT_COLUMNS).eq('activity_id', a.id).eq('user_id', user.id).maybeSingle();
      myJoin = (data as unknown as Participant | null) ?? null;
    }
  }

  // Saldo hanya untuk kotak donasi (bukan pemilik kegiatan).
  const wallet = PAYMENTS_ENABLED && user && !own ? await getWallet(supabase, user.id) : null;

  const photos = photosOf(a);
  const shareUrl = `${SITE_URL}/kegiatan/${a.id}`;
  const full = a.max_participants != null && a.participant_count >= a.max_participants;
  const locked = own && editLocked(a);
  const deadline = editDeadline(a);
  // Dipasang admin atas nama penyelenggara: pendaftaran lewat kontak penyelenggara, bukan Benih.
  const contact = a.org_contact ?? null;
  const contactUrl = contact ? contactHref(contact) : null;

  return (
    <div className="program-layout">
      <article className="stack">
        <Gallery photos={photos} />
        <div className="stack tight">
          <span className="badge-pill detail-cat">{t('cat.' + a.category)}</span>
          <h1 className="detail-title">{a.title}</h1>
          <div className="detail-org">
            <span className="avatar" aria-hidden="true">{(a.org_name || '?').trim().charAt(0).toUpperCase()}</span>
            <span>
              {contact ? (
                <strong>{a.org_name}</strong>
              ) : (
                <Link className="org-link" href={`/member/${a.owner_id}`}>
                  <strong>{own ? t('me.you') : a.org_name}</strong>
                </Link>
              )}
              <br /><span className="muted">{t('org.' + a.org_type)}</span>
            </span>
          </div>
          {contact && <p className="muted" style={{ margin: 0 }}>{t('onBehalf.note')}</p>}
          <ul className="facts">
            <li><Icon path={mdiCalendar} /> {when(t, f, a, true)}</li>
            <li><Icon path={mdiMapMarker} /> {a.location_name}</li>
            <li>
              <Icon path={mdiAccountGroup} />{' '}
              {t('detail.participants', {
                n: a.max_participants ?? a.participant_count,
                count: f.num(a.participant_count) + (a.max_participants ? ' / ' + f.num(a.max_participants) : ''),
              })}
            </li>
          </ul>
          <p style={{ maxWidth: '70ch', whiteSpace: 'pre-line' }}>{a.description}</p>
          {PAYMENTS_ENABLED && (
            <div>
              <ProgressBar a={a} />
              <p className="muted" style={{ margin: 0 }}>
                <Icon path={mdiSprout} /> <strong>{f.num(a.collected_benih)}</strong>
                {a.target_benih ? ' / ' + f.num(a.target_benih) : ''} Benih
              </p>
            </div>
          )}
        </div>
        <section className="card stack tight loc-card">
          <h2>{t('loc.title')}</h2>
          <p className="muted"><Icon path={mdiMapMarker} /> {a.location_name}</p>
          <iframe
            className="map-embed"
            src={embedUrl(a.lat, a.lng, { lang })}
            title={t('loc.mapTitle')}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
          <div className="row">
            <a className="btn small ghost" href={openUrl(a.lat, a.lng)} target="_blank" rel="noopener noreferrer">
              {t('loc.open')}
            </a>
            <a className="btn small ghost" href={directionsUrl(a.lat, a.lng)} target="_blank" rel="noopener noreferrer">
              {t('loc.directions')}
            </a>
          </div>
        </section>
        {own && <ManageParticipants participants={participants} />}
      </article>
      <aside className="stack">
        <section className="card stack tight">
          <h2>{t('join.title')}</h2>
          {own ? (
            <>
              <p className="alert success">{t('join.own')}</p>
              <a className="btn" href="#kelola-peserta">
                <Icon path={mdiAccountGroup} /> {t('manage.open', { count: f.num(participants.length) })}
              </a>
              {locked ? (
                <>
                  <button className="btn ghost" type="button" disabled aria-describedby="edit-locked">
                    <Icon path={mdiPencil} /> {t('edit.btn')}
                  </button>
                  <p id="edit-locked" className="muted" style={{ margin: 0 }}>{t('edit.locked')}</p>
                </>
              ) : (
                <>
                  <Link className="btn ghost" href={`/kegiatan/${a.id}/ubah`}>
                    <Icon path={mdiPencil} /> {t('edit.btn')}
                  </Link>
                  <p className="muted" style={{ margin: 0 }}>
                    {t('edit.until', { when: f.date(deadline.date) + ' ' + f.hm(deadline.time) + ' WIB' })}
                  </p>
                </>
              )}
            </>
          ) : contact ? (
            <>
              <p className="muted">{t('onBehalf.join', { org: a.org_name })}</p>
              {contactUrl ? (
                <a className="btn" href={contactUrl} target="_blank" rel="noopener noreferrer">
                  <Icon path={mdiPhoneOutline} /> {t('onBehalf.contact')}
                </a>
              ) : (
                <p><strong>{contact}</strong></p>
              )}
            </>
          ) : !user ? (
            <>
              <p className="muted">{t('join.loginPrompt')}</p>
              <Link className="btn" href={`/masuk?next=/kegiatan/${a.id}`}>
                {t('join.loginBtn')}
              </Link>
            </>
          ) : hasEnded(a) && !myJoin ? (
            <p className="muted">{t('join.ended')}</p>
          ) : (
            <JoinBox activityId={a.id} join={myJoin} full={full} />
          )}
        </section>
        {!own && user && !contact && (
          <section className="card stack tight">
            <h2>{t('join.msgOrg')}</h2>
            <p className="muted">{t('msg.askOrg')}</p>
            <Link className="btn ghost" href={`/pesan/${a.owner_id}?tentang=${encodeURIComponent(a.title)}`}>
              <Icon path={mdiEmailOutline} /> {t('join.msgOrg')}
            </Link>
          </section>
        )}
        {PAYMENTS_ENABLED && !own && (
          <section className="card stack tight">
            <h2>{t('support.title')}</h2>
            {wallet ? (
              <DonateBox activityId={a.id} balance={wallet.balance} />
            ) : (
              <>
                <p className="muted">{t('donate.login')}</p>
                <Link className="btn" href={`/masuk?next=/kegiatan/${a.id}`}>
                  {t('join.loginBtn')}
                </Link>
              </>
            )}
          </section>
        )}
        <ShareBox title={a.title} url={shareUrl} />
        {!own && (
          <a
            className="report-link"
            href={`mailto:contribute@dareindo.com?subject=${encodeURIComponent(t('report.subjectActivity', { id: a.id }))}&body=${encodeURIComponent(shareUrl + '\n\n' + t('report.body'))}`}
          >
            {t('report.activity')}
          </a>
        )}
        {admin && (
          <section className="card stack tight">
            <h2>{t('admin.adminBox')}</h2>
            <div><AdminDeleteActivity id={a.id} title={a.title} after="/admin#kegiatan" /></div>
          </section>
        )}
      </aside>
    </div>
  );
}
