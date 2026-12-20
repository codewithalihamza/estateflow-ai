import Link from 'next/link';

import { ComposeMessage } from '@/components/inbox/ComposeMessage';

export default function NewMessagePage() {
  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/inbox/queue">Queue</Link>
        <span aria-hidden>/</span>
        <span>New message</span>
      </nav>
      <div className="page-intro" style={{ marginBottom: '0.25rem' }}>
        <h2 className="section-heading" style={{ margin: 0 }}>
          Simulate inbound message
        </h2>
        <p className="page-intro-lead">
          Test the full pipeline — submission creates a real inbox item and AI draft for staff review.
        </p>
      </div>
      <ComposeMessage />
    </>
  );
}