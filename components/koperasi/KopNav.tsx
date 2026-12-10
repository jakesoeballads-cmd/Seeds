'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiAccountGroupOutline, mdiChartBar, mdiHandCoinOutline, mdiPiggyBankOutline, mdiStorefrontOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from '../Icon';
import { useI18n } from '../I18nProvider';

const TABS = [
  { href: '/koperasi', key: 'ko.nav.summary', icon: mdiViewDashboardOutline },
  { href: '/koperasi/anggota', key: 'ko.nav.members', icon: mdiAccountGroupOutline },
  { href: '/koperasi/simpanan', key: 'ko.nav.savings', icon: mdiPiggyBankOutline },
  { href: '/koperasi/pinjaman', key: 'ko.nav.loans', icon: mdiHandCoinOutline },
  { href: '/koperasi/usaha', key: 'ko.nav.business', icon: mdiStorefrontOutline },
  { href: '/koperasi/laporan', key: 'ko.nav.report', icon: mdiChartBar },
];

/** Tab menu Buku koperasi. */
export function KopNav() {
  const { t } = useI18n();
  const path = usePathname() ?? '';
  return (
    <nav className="bank-tabs" aria-label={t('ko.title')}>
      {TABS.map((x) => {
        const on = x.href === '/koperasi' ? path === x.href : path.startsWith(x.href);
        return (
          <Link key={x.href} href={x.href} aria-current={on ? 'page' : undefined}>
            <Icon path={x.icon} /> {t(x.key)}
          </Link>
        );
      })}
    </nav>
  );
}
