'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiWeatherPartlyRainy, mdiChartBar, mdiChartLine, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/proklim', key: 'pk.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/proklim/aksi', key: 'pk.nav.actions', icon: mdiWeatherPartlyRainy },
  { href: '/proklim/capaian', key: 'pk.nav.outputs', icon: mdiChartLine },
  { href: '/proklim/kelompok', key: 'pk.nav.groups', icon: mdiAccountGroupOutline },
  { href: '/proklim/laporan', key: 'pk.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku kampung iklim. */
export function PkNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('pk.title')}>
      {TABS.map((x) => {
        const on = x.href === '/proklim' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
