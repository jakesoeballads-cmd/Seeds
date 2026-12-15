import Link from 'next/link';
import { mdiPlus } from '@mdi/js';
import { getI18n } from '@/lib/i18n-server';
import { getNavData } from '@/lib/nav-data';
import { AccountMenu } from './AccountMenu';
import { Icon } from './Icon';
import { LangSelect } from './LangSelect';
import { Logo } from './Logo';
import { SideLinks } from './SideLinks';

/** Menu samping tetap untuk member yang sudah masuk (layar lebar). Buku kerja jadi menu utama. */
export async function Sidebar() {
  const nav = await getNavData();
  if (!nav) return null;
  const { t } = await getI18n();
  return (
    <aside className="sidebar" aria-label={t('bn.label')}>
      <Link className="brand" href="/" aria-label={t('brand.label')}>
        <Logo height={36} />
        <span className="wordmark">Benih</span>
      </Link>
      <Link className="btn aksen side-cta" href="/buat">
        <Icon path={mdiPlus} /> {t('nav.create')}
      </Link>
      <SideLinks
        unread={nav.unread}
        main={[
          { href: '/', label: t('bn.home'), icon: 'home' },
          { href: '/cari', label: t('nav.search'), icon: 'search' },
          { href: '/pesan', label: t('nav.messages'), icon: 'messages' },
          { href: '/dashboard', label: t('nav.dashboard'), icon: 'dashboard' },
        ]}
        booksTitle={t('dash.books')}
        books={nav.books.map((b) => ({ href: b.href, label: t(b.key + '.title'), path: b.icon }))}
        addBook={{ href: '/profil', label: t('nav.addBook') }}
      />
      <div className="side-foot">
        <AccountMenu name={nav.name} userId={nav.userId} admin={nav.admin} />
        <span className="side-name">{nav.name}</span>
        <LangSelect />
      </div>
    </aside>
  );
}
