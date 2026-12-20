import Link from 'next/link';

import { inboxSummary } from '@/components/inbox/InboxListView';
import { fetchInboxList } from '@/lib/api';

export default async function HomePage() {
  let pending = 0;
  let total = 0;
  let apiOk = true;

  try {
    const data = await fetchInboxList({});
    const summary = inboxSummary(data.items);
    pending = summary.pending;
    total = summary.total;
  } catch {
    apiOk = false;
  }

  return (
    <>
      <section className="hero-panel panel panel-elevated">
        <p className="page-section-title" style={{ marginBottom: '0.35rem' }}>
          Staff dashboard
        </p>
        <h2 className="hero-title">Everything inbound, one place to review</h2>
        <p className="hero-lead">
          Open the queue to triage messages, or simulate a new inbound item to test classification and extraction.
        </p>
        <div className="hero-actions">
          <Link href="/inbox/queue" className="btn btn-primary">
            Open queue
            {pending > 0 ? <span className="hero-badge">{pending} pending</span> : null}
          </Link>
          <Link href="/inbox/new" className="btn btn-secondary">
            New message
          </Link>
        </div>
        {!apiOk ? (
          <p className="error-text" style={{ marginTop: '1rem', marginBottom: 0 }}>
            API unreachable — run <code>pnpm dev</code> from the repo root and check `NEXT_PUBLIC_API_URL`.
          </p>
        ) : (
          <p className="hero-meta">
            {total === 0
              ? 'Queue is empty — add a test message to get started.'
              : `${total} message${total === 1 ? '' : 's'} in the system${pending > 0 ? ` · ${pending} awaiting review` : ''}.`}
          </p>
        )}
      </section>

      <div className="dashboard-grid">
        <Link href="/inbox/queue" className="dash-card panel">
          <span className="dash-card-icon" aria-hidden>
            <QueueGlyph />
          </span>
          <h3>Review queue</h3>
          <p>Filter by department and status, then open any message for human approval.</p>
          <span className="dash-card-cta">Go to queue →</span>
        </Link>
        <Link href="/inbox/new" className="dash-card panel">
          <span className="dash-card-icon" aria-hidden>
            <PlusGlyph />
          </span>
          <h3>Simulate inbound</h3>
          <p>Submit text, bank SMS, email, images, or voice — same pipeline as production channels.</p>
          <span className="dash-card-cta">Compose →</span>
        </Link>
        <article className="dash-card panel dash-card-muted">
          <span className="dash-card-icon" aria-hidden>
            <ShieldGlyph />
          </span>
          <h3>Staff-owned approvals</h3>
          <p>AI drafts structured records; your team edits, clarifies, approves, or rejects before anything is final.</p>
        </article>
      </div>
    </>
  );
}

function QueueGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="m4 8 8 5 8-5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function PlusGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ShieldGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}