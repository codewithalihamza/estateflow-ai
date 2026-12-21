import Link from 'next/link';

import { StaffNav } from './StaffNav';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="inbox-shell">
      <header className="inbox-header">
        <div className="inbox-brand">
          <Link href="/" className="brand-link">
            <span className="brand-mark" aria-hidden>
              EF
            </span>
            <div>
              <span className="brand-eyebrow">EstateFlow AI</span>
              <h1>One Inbox</h1>
            </div>
          </Link>
          <p className="inbox-tagline">
            Text, voice, images, bank SMS, and email — classified, extracted, and ready for staff review.
          </p>
        </div>
        <StaffNav />
      </header>
      <main className="inbox-main">{children}</main>
    </div>
  );
}