'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UnreadBadge } from './UnreadBadge';

/** Tautan menu atas; tautan halaman yang sedang dibuka diberi aria-current. */
export function NavLinks({ items, unread }: { items: { href: string; label: string; badge?: boolean }[]; unread?: number }) {
  const path = usePathname() ?? '/';
  return items.map((x) => (
    <Link
      key={x.href}
      className={x.badge ? 'navlink nav-badge' : 'navlink'}
      href={x.href}
      aria-current={path === x.href || path.startsWith(x.href + '/') ? 'page' : undefined}
    >
      {x.label}
      {x.badge && <UnreadBadge initial={unread ?? 0} />}
    </Link>
  ));
}
