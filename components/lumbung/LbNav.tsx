'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiChartBar, mdiHandCoinOutline, mdiSwapVertical, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/lumbung', key: 'lb.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/lumbung/mutasi', key: 'lb.nav.moves', icon: mdiSwapVertical },
  { href: '/lumbung/pinjaman', key: 'lb.nav.loans', icon: mdiHandCoinOutline },
  { href: '/lumbung/anggota', key: 'lb.nav.members', icon: mdiAccountGroupOutline },
  { href: '/lumbung/laporan', key: 'lb.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku lumbung pangan. */
export function LbNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('lb.title')}>
      {TABS.map((x) => {
        const on = x.href === '/lumbung' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
