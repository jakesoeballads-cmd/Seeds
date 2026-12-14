import Link from 'next/link';
import { Features } from '@/components/Features';
import { NearbyActivities } from '@/components/NearbyActivities';
import { PlayOnView } from '@/components/PlayOnView';
import { Icon } from '@/components/Icon';
import { mdiAccountGroup, mdiMagnify, mdiPlusCircle } from '@mdi/js';
import { getUpcomingActivities } from '@/lib/data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { t, f } = await getI18n();
  const [{ user }, { activities, error }] = await Promise.all([getUser(), getUpcomingActivities()]);

  return (
    <div className="stack">
      {/* Hero editorial: judul serif di kiri, foto kegiatan di kanan (disembunyikan di HP kecil). */}
      <section className="hero-ed">
        <div className="hero-ed-text">
          <h1>{t('home.welcomeTitle')}</h1>
          <p>{t('home.welcomeText')}</p>
          <div className="row">
            <Link className="btn aksen lg" href={user ? '/buat' : '/daftar'}>
              <Icon path={user ? mdiPlusCircle : mdiAccountGroup} />
              {user ? t('home.ctaCreate') : t('home.ctaJoin')}
            </Link>
            <Link className="btn ghost lg" href="/#cari">
              <Icon path={mdiMagnify} />
              {t('feat1.t')}
            </Link>
          </div>
          <p className="hero-ed-tagline">{t('home.tagline')}</p>
        </div>
        <div className="hero-ed-photos" aria-hidden="true">
          {/* Foto Unsplash (Unsplash License), sama dengan kartu aksi. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/aksi/buat.webp" alt="" width={600} height={900} fetchPriority="high" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/aksi/ikuti.webp" alt="" width={900} height={515} />
        </div>
      </section>
      <PlayOnView className="band full-bleed">
        <div className="inner">
          <h2>{t('home.nearTitle')}</h2>
          <p className="welcome-text">{t('home.nearText')}</p>
          <Features t={t} />
        </div>
      </PlayOnView>
      <h2 style={{ margin: '16px 0 0' }}>{t('home.programs')}</h2>
      {error && <p className="alert error">{t('err.loadActivities')}</p>}
      <NearbyActivities activities={activities} userId={user?.id ?? null} />
    </div>
  );
}
