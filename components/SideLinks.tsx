'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { mdiHomeOutline, mdiMagnify, mdiMessageTextOutline, mdiPlus, mdiViewDashboardOutline } from '@mdi/js';
import { Icon } from './Icon';
import { UnreadBadge } from './UnreadBadge';

const ICONS = { home: mdiHomeOutline, search: mdiMagnify, messages: mdiMessageTextOutline, dashboard: mdiViewDashboardOutline };
type Item = { href: string; label: string };

export function SideLinks({ main, books, booksTitle, addBook, unread }: {
  main: (Item & { icon: keyof typeof ICONS })[];
  books: (Item & { path: string })[];
  booksTitle: string;
  addBook: Item;
  unread: number;
}) {
  const path = usePathname() ?? '/';
  const on = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));
  const cur = (href: string) => (on(href) ? ({ 'aria-current': 'page' } as const) : {});
  return (
    <nav className="side-nav">
      {main.map((x) => (
        <Link key={x.href} href={x.href} {...cur(x.href)}>
          <Icon path={ICONS[x.icon]} /> {x.label}
          {x.icon === 'messages' && <UnreadBadge initial={unread} />}
        </Link>
      ))}
      <p className="side-title">{booksTitle}</p>
      {books.map((x) => (
        <Link key={x.href} href={x.href} {...cur(x.href)}>
          <Icon path={x.path} /> {x.label}
        </Link>
      ))}
      <Link className="side-add" href={addBook.href}>
        <Icon path={mdiPlus} /> {addBook.label}
      </Link>
    </nav>
  );
}
