'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiBasketOutline, mdiChartBar, mdiShovel, mdiSprout, mdiViewDashboardOutline, mdiViewGridOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/kebun', key: 'kb.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/kebun/tanam', key: 'kb.nav.plant', icon: mdiSprout },
  { href: '/kebun/panen', key: 'kb.nav.harvest', icon: mdiBasketOutline },
  { href: '/kebun/perawatan', key: 'kb.nav.care', icon: mdiShovel },
  { href: '/kebun/bedeng', key: 'kb.nav.plots', icon: mdiViewGridOutline },
  { href: '/kebun/laporan', key: 'kb.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku kebun komunitas. */
export function KbNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('kb.title')}>
      {TABS.map((x) => {
        const on = x.href === '/kebun' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
