import { notFound } from 'next/navigation';

import { AttachmentPreview } from '@/components/inbox/AttachmentPreview';
import { DraftReviewPanel } from '@/components/inbox/DraftReviewPanel';
import { MessageDetailHeader } from '@/components/inbox/MessageDetailHeader';
import { fetchInboxMessage } from '@/lib/api';
import { PROCESSING_LABELS, WORKFLOW_STATUS_LABELS } from '@/lib/labels';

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

  const workflowClass =
    message.draft?.workflowStatus === 'APPROVED'
      ? 'badge-approved'
      : message.draft?.workflowStatus === 'REJECTED'
        ? 'badge-rejected'
        : message.draft?.workflowStatus === 'NEEDS_CLARIFICATION' ||
            message.draft?.workflowStatus === 'PENDING_REVIEW'
          ? 'badge-pending'
          : 'badge-processing';

  const confidencePct =
    message.classification?.confidence != null
      ? Math.round(message.classification.confidence * 100)
      : null;

  return (
    <div className="detail-page">
      <MessageDetailHeader message={message} workflowBadge={workflowBadge} workflowClass={workflowClass} />

      <div className="detail-grid">
        <section className="panel panel-elevated detail-source-panel">
          <h3 className="review-section-title">Inbound source</h3>
          <p className="field-hint" style={{ marginTop: 0 }}>
            Original customer content — use this as ground truth when reviewing the AI draft.
          </p>

          {confidencePct != null ? (
            <div className="classification-strip">
              <span className="classification-strip-label">AI classification confidence</span>
              <span className="confidence-meter">
                <strong>{confidencePct}%</strong>
                <span className="confidence-meter-track confidence-meter-track-wide">
                  <span
                    className="confidence-meter-fill"
                    style={{ width: `${confidencePct}%`, display: 'block', height: '100%' }}
                  />
                </span>
              </span>
            </div>
          ) : null}

          <div className="content-block">
            <h2>Message text</h2>
            <p className="raw-text">{message.rawText || '—'}</p>
          </div>

          <div className="content-block">
            <h2>Attachments</h2>
            <AttachmentPreview attachments={message.attachments} />
          </div>
        </section>

        <div id="review" className="detail-review-col">
          <DraftReviewPanel message={message} />
        </div>
      </div>
    </div>
  );
}