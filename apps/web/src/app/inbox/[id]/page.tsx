import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AttachmentPreview } from '@/components/inbox/AttachmentPreview';
import { DraftReviewPanel } from '@/components/inbox/DraftReviewPanel';
import { fetchInboxMessage } from '@/lib/api';
import { formatReceivedAt } from '@/lib/format';
import {
  CHANNEL_LABELS,
  PROCESSING_LABELS,
  WORKFLOW_STATUS_LABELS,
  departmentLabel,
} from '@/lib/labels';

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function InboxDetailPage({ params }: PageProps) {
  const { id } = await params;

  let message;
  try {
    message = await fetchInboxMessage(id);
  } catch {
    notFound();
  }

  const workflowBadge = message.draft?.workflowStatus
    ? WORKFLOW_STATUS_LABELS[message.draft.workflowStatus]
  : message.processingStatus === 'processing' || message.processingStatus === 'received'
      ? WORKFLOW_STATUS_LABELS.PROCESSING
      : PROCESSING_LABELS[message.processingStatus];

  return (
    <>
      <p style={{ marginBottom: '1rem' }}>
        <Link href="/inbox">← Back to inbox</Link>
      </p>

      <div className="detail-grid">
        <section className="panel">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <span className="badge badge-channel">{CHANNEL_LABELS[message.channel]}</span>
            <span className="badge badge-processing">{PROCESSING_LABELS[message.processingStatus]}</span>
            <span
              className={`badge ${
                message.draft?.workflowStatus === 'APPROVED'
                  ? 'badge-approved'
                  : message.draft?.workflowStatus === 'REJECTED'
                    ? 'badge-rejected'
                    : message.draft?.workflowStatus === 'NEEDS_CLARIFICATION'
                      ? 'badge-pending'
                      : message.draft?.workflowStatus === 'PENDING_REVIEW'
                        ? 'badge-pending'
                        : 'badge-processing'
              }`}
            >
              {workflowBadge}
            </span>
          </div>

          <ul className="meta-list">
            <li>
              <span>Received</span>
              <strong>{formatReceivedAt(message.receivedAt)}</strong>
            </li>
            <li>
              <span>Department</span>
              <strong>{departmentLabel(message.classification?.department)}</strong>
            </li>
            <li>
              <span>Classification confidence</span>
              <strong>
                {message.classification?.confidence != null
                  ? `${Math.round(message.classification.confidence * 100)}%`
                  : '—'}
              </strong>
            </li>
          </ul>

          <h2 style={{ fontSize: '1.05rem', margin: '1rem 0 0.5rem' }}>Original message</h2>
          <p className="raw-text">{message.rawText}</p>

          <h2 style={{ fontSize: '1.05rem', margin: '1rem 0 0.5rem' }}>Attachments</h2>
          <AttachmentPreview attachments={message.attachments} />
        </section>

        <DraftReviewPanel message={message} />
      </div>
    </>
  );
}