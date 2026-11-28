import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProgressBar, when } from '@/components/ActivityBits';
import { Avatar } from '@/components/Avatar';
import { POINTS, VOLUNTEER_BADGES, badgeInfo } from '@/lib/constants';
import { getI18n } from '@/lib/i18n-server';
import { getMember, isContact } from '@/lib/social';
import { ContactButton } from '@/components/ContactButton';
import { getUser } from '@/lib/supabase/server';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { mdiAccountPlusOutline, mdiEmailOutline, mdiHandshake, mdiLock, mdiMapMarker, mdiSprout, mdiTree } from '@mdi/js';
import { Icon } from '@/components/Icon';
import { SECTOR_ICONS } from '@/components/EntityBits';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getI18n();
  const { supabase } = await getUser();
  const res = await getMember(supabase, (await params).id);
  return { title: res?.member.full_name || t('member.title') };
}

/** Profil publik member. Saldo Benih tidak pernah ditampilkan di sini. */
export default async function MemberPage({ params }: Props) {
  const { id } = await params;
  const { t, f } = await getI18n();
  const { supabase, user } = await getUser();
  const res = await getMember(supabase, id);
  if (!res) notFound();
  const { member: m, activities } = res;

  const isOwner = !!user && user.id === m.id;
  const saved = !isOwner && !m.locked && user ? await isContact(supabase, user.id, m.id) : false;
  const name = m.full_name || (supabase ? t('member.title') : t('member.sampleName'));
  const points = m.attended * POINTS;
  const vb = badgeInfo(VOLUNTEER_BADGES, points);
  const dmPath = `/pesan/${m.id}`;

  return (
    <div className="stack">
      <section className="profile-head">
        <Avatar name={name} src={m.avatar_url} large />
        <div>
          <h1>
            {name}
            {m.is_private && (
              <>
                {' '}
                <span title={t('member.lockedTitle')} aria-label={t('member.lockedTitle')}><Icon path={mdiLock} /></span>
              </>
            )}
          </h1>
          {!m.locked && (
            <>
              {m.member_type && <span className="member-type">{t('mt.' + m.member_type)}</span>}
              {(m.entity_sector || m.entity_fields.length > 0) && (
                <p className="profile-entity">
                  {m.entity_sector && (
                    <Link className="member-type" href={`/cari?sektor=${m.entity_sector}`}>
                      <Icon path={SECTOR_ICONS[m.entity_sector]} /> {t('es.' + m.entity_sector)}
                    </Link>
                  )}
                  <span className="field-tags">
                    {m.entity_fields.map((k) => (
                      <Link key={k} href={`/cari?bidang=${k}`}>
                        <span>{t('ef.' + k)}</span>
                      </Link>
                    ))}
                  </span>
                </p>
              )}
              <p className="muted">
                {m.city && <><Icon path={mdiMapMarker} /> {m.city} · </>}
                {m.created_at ? t('member.since', { date: f.date(m.created_at) }) : t('member.sample')}
              </p>
              {m.bio && <p className="bio">{m.bio}</p>}
            </>
          )}
          {!isOwner && !m.locked && supabase && (
            <div className="row">
              <Link className="btn small" href={user ? dmPath : `/masuk?next=${encodeURIComponent(dmPath)}`}>
                <Icon path={mdiEmailOutline} /> {t('member.send')}
              </Link>
              {user ? (
                <ContactButton me={user.id} other={m.id} saved={saved} />
              ) : (
                <Link className="btn small contact-add" href={`/masuk?next=${encodeURIComponent('/member/' + m.id)}`}>
                  <Icon path={mdiAccountPlusOutline} /> {t('contact.add')}
                </Link>
              )}
            </div>
          )}
          {!isOwner && (
            <a
              className="report-link"
              href={`mailto:contribute@dareindo.com?subject=${encodeURIComponent(t('report.subjectMember', { id: m.id }))}&body=${encodeURIComponent(t('report.body'))}`}
            >
              {t('report.member')}
            </a>
          )}
          {isOwner && (
            <>
              <div className="row">
                <Link className="btn small" href="/profil">{t('member.edit')}</Link>
                <Link className="btn small ghost" href="/dashboard">{t('nav.dashboard')}</Link>
              </div>
              {m.is_private && <p className="alert info">{t('member.ownLocked')}</p>}
            </>
          )}
        </div>
      </section>

      {m.locked ? (
        <section className="card narrow locked stack tight">
          <p className="lock-big" aria-hidden="true"><Icon path={mdiLock} /></p>
          <h2>{t('member.lockedTitle')}</h2>
          <p className="muted">{t('member.lockedText')}</p>
          <Link className="btn" href="/">{t('member.backHome')}</Link>
        </section>
      ) : (
        <>
          <div className="stats">
            <div className="stat">
              <span className="stat-label">{t('dash.points')}</span>
              <span className="stat-value"><Icon path={mdiHandshake} /> {f.num(points)}</span>
              {vb.current ? (
                <span className="badge-pill">
                  <span className="coin" aria-hidden="true">{vb.current.icon}</span> {t(vb.current.key)}
                </span>
              ) : (
                <span className="muted">{t('badge.none')}</span>
              )}
            </div>
            <div className="stat">
              <span className="stat-label">{t('member.organized')}</span>
              <span className="stat-value"><Icon path={mdiTree} /> {f.num(activities.length)}</span>
            </div>
          </div>
          <section className="card stack tight">
            <h2>{t('member.activities')}</h2>
            {activities.length === 0 ? (
              <p className="muted">{t('member.noActivities')}</p>
            ) : (
              <ul className="activity-list">
                {activities.map((a) => (
                  <li key={a.id}>
                    <Link href={`/kegiatan/${a.id}`}>
                      <strong>{a.title}</strong>
                    </Link>
                    <span className="muted">
                      {when(t, f, a)} · {a.location_name}
                    </span>
                    <span className="muted">
                      {t('by', { name: a.org_name })} · <span className="org-type">{t('org.' + a.org_type)}</span>
                      {PAYMENTS_ENABLED && (
                        <>
                          {' · '}<Icon path={mdiSprout} /> {f.num(a.collected_benih)}
                          {a.target_benih ? ' / ' + f.num(a.target_benih) : ''} Benih
                        </>
                      )}
                    </span>
                    <ProgressBar a={a} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
