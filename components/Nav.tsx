import Link from 'next/link';
import { mdiHandHeart } from '@mdi/js';
import { getI18n } from '@/lib/i18n-server';
import { isAdmin, isDeveloper } from '@/lib/admin';
import { getUnreadCount } from '@/lib/social';
import { getUser } from '@/lib/supabase/server';
import { PAYMENTS_ENABLED } from '@/lib/features';
import { BottomNav } from './BottomNav';
import { Icon } from './Icon';
import { UnreadBadge } from './UnreadBadge';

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
        <Link className="navlink" href="/cari">{t('nav.search')}</Link>
        <Link className="navlink" href="/masuk">{t('nav.login')}</Link>
      </nav>
      </>
    );
  }

  const [unread, admin, dev] = await Promise.all([getUnreadCount(supabase), isAdmin(supabase), isDeveloper(supabase)]);

  return (
    <>
    <BottomNav userId={user.id} unread={unread} />
    <nav className="main-nav">
      <Link className="navlink" href="/cari">{t('nav.search')}</Link>
      <Link className="navlink" href="/dashboard">{t('nav.dashboard')}</Link>
      <Link className="navlink" href="/buat">{t('nav.create')}</Link>
      <Link className="navlink nav-badge" href="/pesan">
        {t('nav.messages')} <UnreadBadge initial={unread} />
      </Link>
      {(dev || admin) && <Link className="navlink" href="/jam-kerja">{t('nav.work')}</Link>}
      {admin && <Link className="navlink" href="/admin">{t('nav.admin')}</Link>}
      <form action="/keluar" method="post">
        <button className="navlink" type="submit">{t('nav.logout')}</button>
      </form>
    </nav>
    </>
  );
}
