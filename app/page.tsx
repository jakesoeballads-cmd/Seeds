import Link from 'next/link';
import { NearbyActivities } from '@/components/NearbyActivities';
import { GlobeBinary } from '@/components/GlobeBinary';
import { Icon } from '@/components/Icon';
import { mdiAccountGroup, mdiArrowRight, mdiPlus } from '@mdi/js';
import { getUpcomingActivities } from '@/lib/data';
import { getI18n } from '@/lib/i18n-server';
import { getUser } from '@/lib/supabase/server';
import { TOOLS } from '@/lib/tools';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { t } = await getI18n();
  const [{ user }, { activities, error }] = await Promise.all([getUser(), getUpcomingActivities()]);
  // Bento organisasi: tiga buku pertama ditampilkan, sisanya diringkas dalam satu kartu.
  const shown = TOOLS.slice(0, 3);
  const rest = TOOLS.slice(3);

  return (
    <div className="stack home">
      <section className="home-hero">
        <div className="hero-copy">
          <h1>
            {t('home.heroA')} <em>{t('home.heroEm')}</em> {t('home.heroB')}
          </h1>
          <p>{t('home.welcomeText')}</p>
          <Link className="btn aksen lg" href={user ? '/buat' : '/daftar'}>
            <Icon path={user ? mdiPlus : mdiAccountGroup} />
            {user ? t('home.ctaCreate') : t('home.ctaJoin')}
          </Link>
        </div>
        <GlobeBinary points={activities.filter((a) => a.lat != null && a.lng != null).map((a) => [a.lat, a.lng])} />
      </section>

      <section aria-label={t('home.programs')}>
        {error && <p className="alert error">{t('err.loadActivities')}</p>}
        <NearbyActivities activities={activities} userId={user?.id ?? null} />
      </section>

      <section className="org-bento">
        <div className="bento lead">
          <div>
            <p className="eyebrow">{t('home.orgEyebrow')}</p>
            <h2>{t('home.orgTitle')}</h2>
            <p>{t('home.orgText')}</p>
          </div>
          <Link className="btn lg" href={user ? '/dashboard' : '/daftar'}>
            {user ? t('dash.toolsTitle') : t('home.orgCta')} <Icon path={mdiArrowRight} />
          </Link>
        </div>
        {shown.map((x) => (
          <div className="bento" key={x.key}>
            <span className="bento-ic"><Icon path={x.icon} /></span>
            <h3>{t(x.key + '.title')}</h3>
            <p>{t(x.key + '.dashCard')}</p>
          </div>
        ))}
        <div className="bento more">
          <h3>{t('home.moreBooks', { n: rest.length })}</h3>
          <p>{rest.map((x) => t(x.key + '.title')).join(' · ')}</p>
        </div>
      </section>
    </div>
  );
}
