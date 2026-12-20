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

export function InboxListView({ items }: { items: InboundMessage[] }) {
  if (items.length === 0) {
    return (
      <p className="panel" style={{ color: 'var(--muted)' }}>
        No messages match your filters. Submit a new message or adjust filters.
      </p>
    );
  }

  return (
    <>
      <table className="message-table panel">
        <thead>
          <tr>
            <th>Received</th>
            <th>Channel</th>
            <th>Preview</th>
            <th>Department</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>{formatReceivedAt(item.receivedAt)}</td>
              <td>
                <span className="badge badge-channel">{CHANNEL_LABELS[item.channel]}</span>
              </td>
              <td>
                <Link className="message-link" href={`/inbox/${item.id}`}>
                  {item.rawPreview ?? 'Open message'}
                </Link>
              </td>
              <td>{departmentLabel(item.classification?.department)}</td>
              <td>{statusBadge(item)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="cards">
        {items.map((item) => (
          <Link key={item.id} href={`/inbox/${item.id}`} className="card-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span className="badge badge-channel">{CHANNEL_LABELS[item.channel]}</span>
              {statusBadge(item)}
            </div>
            <p style={{ margin: '0.65rem 0 0.35rem' }}>{item.rawPreview}</p>
            <small style={{ color: 'var(--muted)' }}>
              {departmentLabel(item.classification?.department)} ·{' '}
              {formatReceivedAt(item.receivedAt)}
            </small>
          </Link>
        ))}
      </div>
    </>
  );
}