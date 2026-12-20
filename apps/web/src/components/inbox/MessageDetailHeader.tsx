import type { InboxMessageDetail } from '@estateflow/contracts';
import Link from 'next/link';

import { formatReceivedAt } from '@/lib/format';
import {
  CHANNEL_LABELS,
  DRAFT_STATUS_LABELS,
  PROCESSING_LABELS,
  departmentLabel,
} from '@/lib/labels';

type Props = {
  message: InboxMessageDetail;
  workflowBadge: string;
  workflowClass: string;
};

export function MessageDetailHeader({ message, workflowBadge, workflowClass }: Props) {
  const preview =
    message.rawText.trim().split('\n')[0]?.slice(0, 120) ||
    (message.attachments.length > 0
      ? `${message.attachments.length} attachment(s)`
      : 'Message');

  const draftLabel = message.draft?.status ? DRAFT_STATUS_LABELS[message.draft.status] : null;

  return (
    <header className="detail-page-header">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/inbox/queue">← Back to queue</Link>
      </nav>

      <div className="detail-title-row">
        <div>
          <p className="page-section-title" style={{ marginBottom: '0.35rem' }}>
            {CHANNEL_LABELS[message.channel]} · {formatReceivedAt(message.receivedAt)}
          </p>
          <h2 className="detail-title">{preview}</h2>
          <p className="detail-subtitle">
            {departmentLabel(message.classification?.department)}
            <span className="detail-id" title={message.id}>
              · {message.id.slice(0, 8)}…
            </span>
          </p>
        </div>
        <div className="detail-header-actions">
          <div className="detail-status-strip" role="status">
            <span className="badge badge-processing">{PROCESSING_LABELS[message.processingStatus]}</span>
            <span className={`badge ${workflowClass}`}>{workflowBadge}</span>
            {draftLabel ? <span className="badge badge-channel">{draftLabel}</span> : null}
          </div>
          <a href="#review" className="btn btn-secondary skip-to-review">
            Jump to review
          </a>
        </div>
      </div>
    </header>
  );
}