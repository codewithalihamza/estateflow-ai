import Link from 'next/link';

import './inbox.css';

export default function InboxLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="inbox-shell">
      <header className="inbox-header">
        <div>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.85rem' }}>
            <Link href="/inbox">EstateFlow AI</Link>
          </p>
          <h1>One Inbox</h1>
          <p>Review incoming text, voice, images, bank SMS, and email in one queue.</p>
        </div>
        <Link href="/inbox" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
          Inbox list
        </Link>
      </header>
      {children}
    </div>
  );
}