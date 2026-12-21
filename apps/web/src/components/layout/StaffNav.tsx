'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type NavItem = {
  href: string;
  label: string;
  match: 'exact' | 'queue' | 'prefix';
  icon: React.ReactNode;
};

const items: NavItem[] = [
  {
    href: '/',
    label: 'Home',
    match: 'exact',
    icon: <HomeIcon />,
  },
  {
    href: '/inbox/queue',
    label: 'Queue',
    match: 'queue',
    icon: <QueueIcon />,
  },
  {
    href: '/inbox/new',
    label: 'New message',
    match: 'prefix',
    icon: <ComposeIcon />,
  },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.match === 'exact') return pathname === '/';
  if (item.match === 'queue') {
    return (
      pathname === '/inbox/queue' ||
      (pathname.startsWith('/inbox/') &&
        !pathname.startsWith('/inbox/new') &&
        pathname !== '/inbox')
    );
  }
  return pathname.startsWith(item.href);
}

export function StaffNav() {
  const pathname = usePathname() ?? '/';

  return (
    <nav className="inbox-nav" aria-label="Main">
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-pill ${active ? 'nav-pill-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function HomeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function QueueIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path d="m4 8 8 5 8-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function ComposeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}