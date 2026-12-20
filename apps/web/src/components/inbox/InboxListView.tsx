import type { InboundMessage } from '@estateflow/contracts';
import Link from 'next/link';

import { formatReceivedAt } from '@/lib/format';
import {
  CHANNEL_LABELS,
  DRAFT_STATUS_LABELS,
  PROCESSING_LABELS,
  departmentLabel,
} from '@/lib/labels';

function statusBadge(message: InboundMessage) {
  if (message.draftStatus === 'pending_approval') {
    return <span className="badge badge-pending">{DRAFT_STATUS_LABELS.pending_approval}</span>;
  }
  if (message.draftStatus === 'approved') {
    return <span className="badge badge-approved">{DRAFT_STATUS_LABELS.approved}</span>;
  }
  if (message.draftStatus === 'rejected') {
    return <span className="badge badge-rejected">{DRAFT_STATUS_LABELS.rejected}</span>;
  }
  return (
    <span className="badge badge-processing">
      {PROCESSING_LABELS[message.processingStatus]}
    </span>
  );
}

function confidenceCell(confidence: number | undefined | null) {
  if (confidence == null) {
    return <span style={{ color: 'var(--muted)' }}>—</span>;
  }
  const pct = Math.round(confidence * 100);
  return (
    <div>
      <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{pct}%</span>
      <div className="confidence-bar" title={`${pct}% classification confidence`}>
        <div className="confidence-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function inboxSummary(items: InboundMessage[]) {
  const pending = items.filter((i) => i.draftStatus === 'pending_approval').length;
  const approved = items.filter((i) => i.draftStatus === 'approved').length;
  return { total: items.length, pending, approved };
}

export function InboxListView({ items }: { items: InboundMessage[] }) {
  if (items.length === 0) {
    return (
      <div className="panel empty-state">
        <div className="empty-state-icon" aria-hidden>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path d="m4 8 8 5 8-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
        <h3>No messages in this view</h3>
        <p>
          <Link href="/inbox/new">Submit a test message</Link>, or clear filters to see the full queue.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="message-table-wrap">
        <table className="message-table">
          <thead>
            <tr>
              <th>Received</th>
              <th>Channel</th>
              <th>Preview</th>
              <th>Department</th>
              <th>Confidence</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                  {formatReceivedAt(item.receivedAt)}
                </td>
                <td>
                  <span className="badge badge-channel">{CHANNEL_LABELS[item.channel]}</span>
                </td>
                <td>
                  <Link className="row-link" href={`/inbox/${item.id}`}>
                    <span className="preview-text">{item.rawPreview ?? 'Open message'}</span>
                  </Link>
                </td>
                <td style={{ fontSize: '0.875rem' }}>{departmentLabel(item.classification?.department)}</td>
                <td>{confidenceCell(item.classification?.confidence)}</td>
                <td>{statusBadge(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="cards">
        {items.map((item) => (
          <Link key={item.id} href={`/inbox/${item.id}`} className="card-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="badge badge-channel">{CHANNEL_LABELS[item.channel]}</span>
              {statusBadge(item)}
            </div>
            <p style={{ margin: '0.65rem 0 0.35rem', lineHeight: 1.45 }}>{item.rawPreview}</p>
            <small style={{ color: 'var(--muted)' }}>
              {departmentLabel(item.classification?.department)} · {formatReceivedAt(item.receivedAt)}
            </small>
          </Link>
        ))}
      </div>
    </>
  );
}