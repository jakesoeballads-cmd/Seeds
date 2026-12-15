'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiBroom, mdiChartBar, mdiClipboardCheckOutline, mdiMapMarkerOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/sungai-pantai', key: 'sg.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/sungai-pantai/aksi', key: 'sg.nav.cleanups', icon: mdiBroom },
  { href: '/sungai-pantai/pantau', key: 'sg.nav.checks', icon: mdiClipboardCheckOutline },
  { href: '/sungai-pantai/lokasi', key: 'sg.nav.sites', icon: mdiMapMarkerOutline },
  { href: '/sungai-pantai/laporan', key: 'sg.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku sungai & pantai. */
export function SgNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('sg.title')}>
      {TABS.map((x) => {
        const on = x.href === '/sungai-pantai' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
