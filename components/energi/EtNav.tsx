'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiChartBar, mdiLightningBolt, mdiSolarPanel, mdiViewDashboardOutline, mdiWrenchOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/energi', key: 'et.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/energi/produksi', key: 'et.nav.readings', icon: mdiLightningBolt },
  { href: '/energi/perawatan', key: 'et.nav.maint', icon: mdiWrenchOutline },
  { href: '/energi/unit', key: 'et.nav.units', icon: mdiSolarPanel },
  { href: '/energi/laporan', key: 'et.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku energi terbarukan. */
export function EtNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('et.title')}>
      {TABS.map((x) => {
        const on = x.href === '/energi' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
