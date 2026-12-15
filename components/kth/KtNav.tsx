'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiBeehiveOutline, mdiCalendarCheckOutline, mdiChartBar, mdiTreeOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/kth', key: 'kt.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/kth/tanam', key: 'kt.nav.plant', icon: mdiTreeOutline },
  { href: '/kth/hasil', key: 'kt.nav.yield', icon: mdiBeehiveOutline },
  { href: '/kth/kegiatan', key: 'kt.nav.act', icon: mdiCalendarCheckOutline },
  { href: '/kth/anggota', key: 'kt.nav.members', icon: mdiAccountGroupOutline },
  { href: '/kth/laporan', key: 'kt.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku KTH & agroforestri. */
export function KtNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('kt.title')}>
      {TABS.map((x) => {
        const on = x.href === '/kth' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
