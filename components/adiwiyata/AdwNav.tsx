'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiCalendarStarOutline, mdiChartBar, mdiClipboardTextOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/adiwiyata', key: 'aw.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/adiwiyata/kegiatan', key: 'aw.nav.activities', icon: mdiCalendarStarOutline },
  { href: '/adiwiyata/catatan', key: 'aw.nav.records', icon: mdiClipboardTextOutline },
  { href: '/adiwiyata/tim', key: 'aw.nav.team', icon: mdiAccountGroupOutline },
  { href: '/adiwiyata/laporan', key: 'aw.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku sekolah Adiwiyata. */
export function AdwNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('aw.title')}>
      {TABS.map((x) => {
        const on = x.href === '/adiwiyata' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
