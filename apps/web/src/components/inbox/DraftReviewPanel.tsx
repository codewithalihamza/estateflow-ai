'use client';

import {
  departments,
  type Department,
  type InboxMessageDetail,
  type ReviewWorkflowStatus,
  type StaffDraftPatchBody,
} from '@estateflow/contracts';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import {
  approveMessage,
  changeDraftDepartment,
  rejectMessage,
  requestDraftClarification,
  updateDraftStructuredRecord,
} from '@/lib/api';
import {
  DRAFT_STATUS_LABELS,
  WORKFLOW_STATUS_LABELS,
  departmentLabel,
} from '@/lib/labels';

import { DraftProcessingCard } from './DraftProcessingCard';

type Draft = NonNullable<InboxMessageDetail['draft']>;

export function DraftReviewPanel({ message }: { message: InboxMessageDetail }) {
  if (!message.draft) {
    return <DraftProcessingCard />;
  }
  return <DraftReviewForm message={message} draft={message.draft} />;
}

function DraftReviewForm({ message, draft }: { message: InboxMessageDetail; draft: Draft }) {
  const router = useRouter();
  const [structuredJson, setStructuredJson] = useState(() =>
    JSON.stringify(draft.structuredRecord ?? {}, null, 2),
  );
  const [department, setDepartment] = useState<Department>(draft.department);
  const [clarification, setClarification] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const missing = draft.missingFields ?? [];
  const questions = draft.clarificationQuestions ?? [];
  const conflicts = draft.conflictingFields ?? [];
  const evidence = draft.evidence ?? [];
  const lookups = draft.businessLookups ?? [];
  const toolsUsed = draft.toolCallsSummary ?? [];

  const confidenceLabel = useMemo(() => {
    if (draft.extractionConfidence == null) return '—';
    return `${Math.round(draft.extractionConfidence * 100)}%`;
  }, [draft.extractionConfidence]);

  const editable = draft.status === 'pending_approval';
  const workflowClass = workflowBadgeClass(draft.workflowStatus);
  const extractionPct =
    draft.extractionConfidence != null ? Math.round(draft.extractionConfidence * 100) : null;
  const hasAlerts = missing.length > 0 || conflicts.length > 0 || questions.length > 0;

  async function runAction(label: string, action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await action();
      setSuccess(label);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={`panel panel-elevated detail-review-panel ${busy ? 'panel-busy' : ''}`}
      aria-busy={busy}
    >
      <div className="review-panel-head">
        <div>
          <h2 className="section-heading" style={{ margin: 0 }}>
            Staff review
          </h2>
          <p className="review-panel-lead">
            {editable
              ? 'Edit extracted fields, then approve or reject. Nothing is final until you confirm.'
              : 'This draft has been closed. Fields are read-only.'}
          </p>
        </div>
        <span className={`badge ${workflowClass}`}>{WORKFLOW_STATUS_LABELS[draft.workflowStatus]}</span>
      </div>

      <dl className="review-summary-grid">
        <div>
          <dt>Department</dt>
          <dd>{departmentLabel(draft.department)}</dd>
        </div>
        <div>
          <dt>Record type</dt>
          <dd>{draft.recordType}</dd>
        </div>
        <div>
          <dt>Extraction confidence</dt>
          <dd>
            {extractionPct != null ? (
              <span className="confidence-meter">
                {confidenceLabel}
                <span className="confidence-meter-track">
                  <span
                    className="confidence-meter-fill"
                    style={{ width: `${extractionPct}%`, display: 'block', height: '100%' }}
                  />
                </span>
              </span>
            ) : (
              confidenceLabel
            )}
          </dd>
        </div>
      </dl>

      {hasAlerts ? (
        <div className="review-section">
          <h3 className="review-section-title review-section-title-alert">Needs your attention</h3>
          <div className="alert-stack">
            {missing.length > 0 ? (
              <div className="warning-box" role="alert">
                <strong>Missing information</strong>
                <ul>
                  {missing.map((field) => (
                    <li key={field}>{field}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {conflicts.length > 0 ? (
              <div className="warning-box">
                <strong>Conflicting information</strong>
                <ul>
                  {conflicts.map((row) => (
                    <li key={row.field}>
                      {row.field}: {row.values.join(' vs ')}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {questions.length > 0 ? (
              <div className="warning-box">
                <strong>Suggested clarification</strong>
                <ul>
                  {questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {lookups.length > 0 || toolsUsed.length > 0 ? (
        <div className="review-section">
          <h3 className="review-section-title">Business lookups</h3>
          <div className="info-block">
            {lookups.length > 0 ? (
              <ul className="lookup-list">
                {lookups.map((row, index) => (
                  <li key={`${String(row.tool ?? index)}-${index}`}>
                    <span>{String(row.tool ?? 'lookup')}</span>
                    <strong>{String(row.status ?? '—')}</strong>
                  </li>
                ))}
              </ul>
            ) : null}
            {toolsUsed.length > 0 ? <p className="tools-used-line">Tools: {toolsUsed.join(', ')}</p> : null}
          </div>
        </div>
      ) : null}

      {evidence.length > 0 ? (
        <div className="review-section">
          <h3 className="review-section-title">Evidence from message</h3>
          <ul className="evidence-list">
            {evidence.map((row) => (
              <li key={`${row.field}-${row.quote.slice(0, 24)}`}>
                <span className="evidence-field">{row.field}</span>
                <blockquote>{row.quote}</blockquote>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="review-section">
        <h3 className="review-section-title">Structured record</h3>
        <p className="field-hint">JSON extracted by AI — edit before approval. Invalid JSON cannot be saved.</p>
        <div className="field" style={{ marginTop: '0.5rem' }}>
          <label htmlFor="structured-record" className="sr-only">
            Extracted fields
          </label>
          <textarea
            id="structured-record"
            className="code-textarea"
            value={structuredJson}
            onChange={(e) => setStructuredJson(e.target.value)}
            disabled={!editable || busy}
            spellCheck={false}
          />
        </div>
      </div>

      {editable ? (
        <div className="review-section">
          <button
            type="button"
            className="btn btn-ghost advanced-toggle"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((open) => !open)}
          >
            {showAdvanced ? 'Hide' : 'Show'} routing &amp; clarification options
          </button>
          {showAdvanced ? (
            <div className="advanced-fields">
              <div className="field">
                <label htmlFor="draft-department">Route to department</label>
                <select
                  id="draft-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as Department)}
                  disabled={busy}
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {departmentLabel(dept)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="clarification-question">Clarification question for customer</label>
                <textarea
                  id="clarification-question"
                  value={clarification}
                  onChange={(e) => setClarification(e.target.value)}
                  disabled={busy}
                  placeholder="What should the customer confirm?"
                  rows={3}
                />
              </div>
              <div className="field">
                <label htmlFor="reject-reason">Reject reason (optional)</label>
                <input
                  id="reject-reason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  disabled={busy}
                  placeholder="Short note for audit log"
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {success ? (
        <p className="success-banner" role="status">
          {success}
        </p>
      ) : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}

      <div className="action-bar review-action-bar">
        {editable ? (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() =>
                runAction('Saved field edits.', async () => {
                  let structuredRecord: StaffDraftPatchBody['structuredRecord'];
                  try {
                    structuredRecord = JSON.parse(structuredJson) as StaffDraftPatchBody['structuredRecord'];
                  } catch {
                    throw new Error('Structured record is not valid JSON');
                  }
                  await updateDraftStructuredRecord(message.id, { structuredRecord });
                })
              }
            >
              Save edits
            </button>
            {showAdvanced ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy || department === draft.department}
                  onClick={() =>
                    runAction('Department updated.', () => changeDraftDepartment(message.id, department))
                  }
                >
                  Apply department
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy || clarification.trim().length < 3}
                  onClick={() =>
                    runAction('Clarification requested.', async () => {
                      await requestDraftClarification(message.id, clarification.trim());
                      setClarification('');
                    })
                  }
                >
                  Send clarification
                </button>
              </>
            ) : null}
            <div className="action-bar-primary">
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={() =>
                  runAction('Draft rejected.', () => rejectMessage(message.id, rejectReason || undefined))
                }
              >
                Reject
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runAction('Draft approved.', () => approveMessage(message.id))}
              >
                Approve draft
              </button>
            </div>
          </>
        ) : (
          <span className={`badge ${statusClass(draft.status)}`}>{DRAFT_STATUS_LABELS[draft.status]}</span>
        )}
      </div>
    </section>
  );
}

function workflowBadgeClass(status: ReviewWorkflowStatus) {
  switch (status) {
    case 'APPROVED':
      return 'badge-approved';
    case 'REJECTED':
      return 'badge-rejected';
    case 'NEEDS_CLARIFICATION':
      return 'badge-pending';
    case 'PENDING_REVIEW':
      return 'badge-pending';
    default:
      return 'badge-processing';
  }
}

function statusClass(status: 'pending_approval' | 'approved' | 'rejected') {
  if (status === 'approved') return 'badge-approved';
  if (status === 'rejected') return 'badge-rejected';
  return 'badge-pending';
}