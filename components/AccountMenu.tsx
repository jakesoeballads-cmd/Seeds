'use client';

import * as Menu from '@radix-ui/react-dropdown-menu';
import Link from 'next/link';
import { mdiAccountCircleOutline, mdiLogout, mdiPencil, mdiShieldAccountOutline, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from './Icon';
import { useI18n } from './I18nProvider';

/** Menu akun di kanan atas: tombol inisial yang membuka daftar halaman pribadi dan tombol keluar. */
export function AccountMenu({ name, userId, admin }: { name: string; userId: string; admin: boolean }) {
  const { t } = useI18n();
  const item = (href: string, icon: string, label: string) => (
    <Menu.Item asChild className="menu-item">
      <Link href={href}>
        <span className="menu-label"><Icon path={icon} /> {label}</span>
      </Link>
    </Menu.Item>
  );
  return (
    <>
      {/* Form keluar di luar Portal agar tetap ada saat menu ditutup. */}
      <form id="logout-form" action="/keluar" method="post" hidden />
      <Menu.Root modal={false}>
        <Menu.Trigger className="account-btn" aria-label={t('nav.account')} title={name}>
          <span className="avatar sm" aria-hidden="true">{(name.trim().charAt(0) || '?').toUpperCase()}</span>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu" align="end" sideOffset={8}>
            <Menu.Label className="menu-head">{name}</Menu.Label>
            <Menu.Separator className="menu-sep" />
            {item('/dashboard', mdiViewDashboardOutline, t('nav.dashboard'))}
            {item('/profil', mdiPencil, t('member.edit'))}
            {item(`/member/${userId}`, mdiAccountCircleOutline, t('profile.viewPublic'))}
            {admin && item('/admin', mdiShieldAccountOutline, t('nav.admin'))}
            <Menu.Separator className="menu-sep" />
            {/* Radix menutup menu (dan melepas tombol dari DOM) sebelum klik sempat mengirim form,
                jadi form dikirim langsung saat item dipilih. */}
            <Menu.Item
              asChild
              className="menu-item"
              onSelect={() => (document.getElementById('logout-form') as HTMLFormElement | null)?.requestSubmit()}
            >
              <button type="button">
                <span className="menu-label"><Icon path={mdiLogout} /> {t('nav.logout')}</span>
              </button>
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </>
  );
}
