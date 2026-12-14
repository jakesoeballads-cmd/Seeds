import Link from 'next/link';
import { mdiHandHeart, mdiPlus } from '@mdi/js';
import { getI18n } from '@/lib/i18n-server';
import { isAdmin } from '@/lib/admin';
import { getUnreadCount } from '@/lib/social';
import { getUser } from '@/lib/supabase/server';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { AccountMenu } from './AccountMenu';
import { BottomNav } from './BottomNav';
import { Icon } from './Icon';
import { NavLinks } from './NavLinks';

export async function Nav() {
  const { t } = await getI18n();
  const { supabase, user } = await getUser();

  if (!user) {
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

  const [unread, admin, { data: profile }] = await Promise.all([
    getUnreadCount(supabase),
    isAdmin(supabase),
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
  ]);
  const name = profile?.full_name || user.email?.split('@')[0] || '';

  return (
    <>
    <BottomNav userId={user.id} unread={unread} />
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
      <AccountMenu name={name} userId={user.id} admin={admin} />
    </nav>
    </>
  );
}
