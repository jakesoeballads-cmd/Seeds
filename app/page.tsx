import Link from 'next/link';
import { NearbyActivities } from '@/components/NearbyActivities';
import { when } from '@/components/ActivityBits';
import { Icon } from '@/components/Icon';
import { mdiAccountGroup, mdiArrowRight, mdiCalendar, mdiMagnify, mdiMapMarker, mdiPlusCircle } from '@mdi/js';
import { CATEGORIES } from '@/lib/constants';
import { getUpcomingActivities } from '@/lib/data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { TOOLS } from '@/lib/tools';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { t, f } = await getI18n();
  const [{ user }, { activities, error }] = await Promise.all([getUser(), getUpcomingActivities()]);
  const next = activities[0];
  // Pita berjalan: kategori kegiatan dan buku kerja organisasi. Diulang dua kali supaya geraknya tanpa jeda.
  const ticker = [...CATEGORIES.map((c) => t('cat.' + c)), ...TOOLS.map((x) => t(x.key + '.title'))];

  return (
    <div className="stack home">
      <section className="hx full-bleed">
        <div className="hx-inner">
          <div className="hx-text">
            <p className="eyebrow">{t('home.eyebrow')}</p>
            <h1>
              {t('home.heroA')} <em>{t('home.heroEm')}</em> {t('home.heroB')}
            </h1>
            <p className="hx-lead">{t('home.welcomeText')}</p>
            <div className="row">
              <Link className="btn aksen lg" href={user ? '/buat' : '/daftar'}>
                <Icon path={user ? mdiPlusCircle : mdiAccountGroup} />
                {user ? t('home.ctaCreate') : t('home.ctaJoin')}
              </Link>
              <Link className="btn lg hx-ghost" href="/#cari">
                <Icon path={mdiMagnify} />
                {t('feat1.t')}
              </Link>
            </div>
          </div>
          <div className="hx-art">
            {/* Foto Unsplash (Unsplash License), sama dengan kartu aksi. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hx-arch" src="/img/aksi/buat.webp" alt="" width={600} height={900} fetchPriority="high" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hx-round" src="/img/aksi/ikuti.webp" alt="" width={900} height={515} />
            {next && (
              <Link className="hx-next" href={`/kegiatan/${next.id}`}>
                <span className="eyebrow">{t('home.next')}</span>
                <strong>{next.title}</strong>
                <span><Icon path={mdiCalendar} /> {when(t, f, next)}</span>
                <span><Icon path={mdiMapMarker} /> {next.location_name}</span>
              </Link>
            )}
          </div>
        </div>
        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            {[...ticker, ...ticker].map((x, i) => (
              <span key={i}>{x}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="steps">
        <p className="eyebrow">{t('home.stepsEyebrow')}</p>
        <h2>{t('home.stepsTitle')}</h2>
        <ol>
          <li>
            <h3>{t('home.step1')}</h3>
            <p>{t('home.nearText')}</p>
            <Link href="/#cari">{t('feat1.t')} <Icon path={mdiArrowRight} /></Link>
          </li>
          <li>
            <h3>{t('feat1.t')}</h3>
            <p>{t('feat1.d')}</p>
            <Link href={user ? '/cari' : '/daftar'}>{user ? t('nav.explore') : t('home.ctaJoin')} <Icon path={mdiArrowRight} /></Link>
          </li>
          <li>
            <h3>{t('feat3.t')}</h3>
            <p>{t('feat3.d')}</p>
            <Link href="/buat">{t('home.ctaCreate')} <Icon path={mdiArrowRight} /></Link>
          </li>
        </ol>
      </section>

      <section className="stack">
        <div>
          <p className="eyebrow">{t('home.nearTitle')}</p>
          <h2 className="section-title">{t('home.programs')}</h2>
        </div>
        {error && <p className="alert error">{t('err.loadActivities')}</p>}
        <NearbyActivities activities={activities} userId={user?.id ?? null} />
      </section>

      <section className="org-band full-bleed">
        <div className="org-inner">
          <div>
            <p className="eyebrow">{t('home.orgEyebrow')}</p>
            <h2>{t('home.orgTitle')}</h2>
            <p>{t('home.orgText')}</p>
            <Link className="btn lg org-cta" href={user ? '/profil' : '/daftar'}>
              {user ? t('dash.toolsTitle') : t('home.orgCta')} <Icon path={mdiArrowRight} />
            </Link>
          </div>
          <ul className="org-tools">
            {TOOLS.map((x) => (
              <li key={x.key}>
                <Icon path={x.icon} /> {t(x.key + '.title')}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <blockquote className="home-quote">{t('home.tagline')}</blockquote>
    </div>
  );
}
