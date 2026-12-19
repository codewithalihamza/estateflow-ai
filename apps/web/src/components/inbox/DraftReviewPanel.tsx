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

export function DraftReviewPanel({ message }: { message: InboxMessageDetail }) {
  const router = useRouter();
  const draft = message.draft;
  const [structuredJson, setStructuredJson] = useState(() =>
    JSON.stringify(draft?.structuredRecord ?? {}, null, 2),
  );
  const [department, setDepartment] = useState<Department>(draft?.department ?? 'finance');
  const [clarification, setClarification] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const missing = draft?.missingFields ?? [];
  const questions = draft?.clarificationQuestions ?? [];
  const conflicts = draft?.conflictingFields ?? [];
  const evidence = draft?.evidence ?? [];
  const lookups = draft?.businessLookups ?? [];
  const toolsUsed = draft?.toolCallsSummary ?? [];

  const confidenceLabel = useMemo(() => {
    if (draft?.extractionConfidence == null) return '—';
    return `${Math.round(draft.extractionConfidence * 100)}%`;
  }, [draft?.extractionConfidence]);

  if (!draft) {
    return (
      <section className="panel">
        <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Human review</h2>
        <p style={{ color: 'var(--muted)' }}>
          No draft yet. Status: {WORKFLOW_STATUS_LABELS.PROCESSING}
        </p>
      </section>
    );
  }

  const editable = draft.status === 'pending_approval';
  const workflowClass = workflowBadgeClass(draft.workflowStatus);

  async function runAction(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Human review &amp; approval</h2>
        <span className={`badge ${workflowClass}`}>{WORKFLOW_STATUS_LABELS[draft.workflowStatus]}</span>
      </div>

      <ul className="meta-list" style={{ marginTop: '0.75rem' }}>
        <li>
          <span>Department</span>
          <strong>{departmentLabel(draft.department)}</strong>
        </li>
        <li>
          <span>Record type</span>
          <strong>{draft.recordType}</strong>
        </li>
        <li>
          <span>Extraction confidence</span>
          <strong>{confidenceLabel}</strong>
        </li>
        <li>
          <span>Workflow</span>
          <strong>{WORKFLOW_STATUS_LABELS[draft.workflowStatus]}</strong>
        </li>
      </ul>

      {lookups.length > 0 ? (
        <div style={{ marginTop: '0.85rem' }}>
          <strong>Business lookup results</strong>
          <ul className="meta-list" style={{ marginTop: '0.35rem' }}>
            {lookups.map((row, index) => (
              <li key={`${row.tool ?? index}-${index}`}>
                <span>{String(row.tool ?? 'lookup')}</span>
                <strong>{String(row.status ?? '—')}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {toolsUsed.length > 0 ? (
        <p style={{ marginTop: '0.65rem', color: 'var(--muted)', fontSize: '0.9rem' }}>
          Tools used: {toolsUsed.join(', ')}
        </p>
      ) : null}

      {missing.length > 0 ? (
        <div className="warning-box" role="alert" style={{ marginTop: '0.85rem' }}>
          <strong>Missing information</strong>
          <ul>
            {missing.map((field) => (
              <li key={field}>{field}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {conflicts.length > 0 ? (
        <div className="warning-box" style={{ marginTop: '0.65rem' }}>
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
        <div className="warning-box" style={{ marginTop: '0.65rem' }}>
          <strong>Clarification questions</strong>
          <ul>
            {questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {evidence.length > 0 ? (
        <div style={{ marginTop: '0.85rem' }}>
          <strong>Evidence</strong>
          <ul>
            {evidence.map((row) => (
              <li key={`${row.field}-${row.quote.slice(0, 24)}`}>
                <span style={{ color: 'var(--muted)' }}>{row.field}: </span>
                {row.quote}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="field" style={{ marginTop: '0.85rem' }}>
        <label htmlFor="structured-record">Extracted fields (structured record JSON)</label>
        <textarea
          id="structured-record"
          value={structuredJson}
          onChange={(e) => setStructuredJson(e.target.value)}
          disabled={!editable || busy}
        />
      </div>

      {editable ? (
        <div className="field" style={{ marginTop: '0.65rem' }}>
          <label htmlFor="draft-department">Change department</label>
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
      ) : null}

      {editable ? (
        <div className="field" style={{ marginTop: '0.65rem' }}>
          <label htmlFor="clarification-question">Request clarification</label>
          <textarea
            id="clarification-question"
            value={clarification}
            onChange={(e) => setClarification(e.target.value)}
            disabled={busy}
            placeholder="What should the customer confirm?"
          />
        </div>
      ) : null}

      {editable ? (
        <div className="field" style={{ marginTop: '0.65rem' }}>
          <label htmlFor="reject-reason">Reject reason (optional)</label>
          <input
            id="reject-reason"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            disabled={busy}
          />
        </div>
      ) : null}

      {error ? <p className="error-text">{error}</p> : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}>
        {editable ? (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  const structuredRecord = JSON.parse(structuredJson) as StaffDraftPatchBody['structuredRecord'];
                  await updateDraftStructuredRecord(message.id, { structuredRecord });
                })
              }
            >
              Save field edits
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || department === draft.department}
              onClick={() => runAction(() => changeDraftDepartment(message.id, department))}
            >
              Change department
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || clarification.trim().length < 3}
              onClick={() =>
                runAction(async () => {
                  await requestDraftClarification(message.id, clarification.trim());
                  setClarification('');
                })
              }
            >
              Request clarification
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => runAction(() => approveMessage(message.id))}
            >
              Approve draft
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => runAction(() => rejectMessage(message.id, rejectReason || undefined))}
            >
              Reject draft
            </button>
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