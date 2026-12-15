import Link from 'next/link';
import { mdiHandHeart, mdiPlus } from '@mdi/js';
import { getI18n } from '@/lib/i18n-server';
import { getNavData } from '@/lib/nav-data';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { AccountMenu } from './AccountMenu';
import { BottomNav } from './BottomNav';
import { Icon } from './Icon';
import { NavLinks } from './NavLinks';

export async function Nav() {
  const { t } = await getI18n();
  const nav = await getNavData();

  if (!nav) {
    return (
      <>
      <BottomNav userId={null} unread={0} />
      <nav className="main-nav">
        {PAYMENTS_ENABLED && (
          <Link className="pill" href="/masuk">
            <Icon path={mdiHandHeart} className="leaf" /> {t('nav.donate')}
          </Link>
        )}
        <NavLinks items={[{ href: '/cari', label: t('nav.search') }]} />
        <Link className="btn small" href="/masuk">{t('nav.login')}</Link>
      </nav>
      </>
    );
  }

  const { userId, unread, admin, name } = nav;

  return (
    <>
    <BottomNav userId={userId} unread={unread} />
    <nav className="main-nav">
      <NavLinks
        unread={unread}
        items={[
          { href: '/cari', label: t('nav.search') },
          { href: '/dashboard', label: t('nav.dashboard') },
          { href: '/pesan', label: t('nav.messages'), badge: true },
        ]}
      />
      <Link className="btn small aksen nav-cta" href="/buat">
        <Icon path={mdiPlus} /> {t('nav.create')}
      </Link>
      <AccountMenu name={name} userId={userId} admin={admin} />
    </nav>
    </>
  );
}
