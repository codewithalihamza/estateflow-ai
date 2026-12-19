'use client';

import type { DraftStatus, InboxMessageDetail } from '@estateflow/contracts';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { approveMessage, rejectMessage, updateDraftExtracted } from '@/lib/api';
import { DRAFT_STATUS_LABELS, departmentLabel } from '@/lib/labels';

export function DraftReviewPanel({ message }: { message: InboxMessageDetail }) {
  const router = useRouter();
  const draft = message.draft;
  const [extractedJson, setExtractedJson] = useState(
    () => JSON.stringify(draft?.extracted ?? {}, null, 2),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const missing = draft?.missingFields ?? [];
  const questions = draft?.clarificationQuestions ?? [];

  const confidenceLabel = useMemo(() => {
    if (draft?.extractionConfidence == null) return '—';
    return `${Math.round(draft.extractionConfidence * 100)}%`;
  }, [draft?.extractionConfidence]);

  if (!draft) {
    return (
      <section className="panel">
        <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>AI extraction</h2>
        <p style={{ color: 'var(--muted)' }}>
          No draft yet. Processing may still be running for this message.
        </p>
      </section>
    );
  }

  async function saveExtracted() {
    setBusy(true);
    setError(null);
    try {
      const parsed = JSON.parse(extractedJson) as Record<string, unknown>;
      await updateDraftExtracted(message.id, parsed);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save extraction');
    } finally {
      setBusy(false);
    }
  }

  async function onApprove() {
    setBusy(true);
    setError(null);
    try {
      await approveMessage(message.id);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approve failed');
    } finally {
      setBusy(false);
    }
  }

  async function onReject() {
    setBusy(true);
    setError(null);
    try {
      await rejectMessage(message.id);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reject failed');
    } finally {
      setBusy(false);
    }
  }

  const statusClass =
    draft.status === 'approved'
      ? 'badge-approved'
      : draft.status === 'rejected'
        ? 'badge-rejected'
        : 'badge-pending';

  return (
    <section className="panel">
      <DraftPanelHeader
        draftStatus={draft.status}
        statusClass={statusClass}
        department={draft.department}
        confidenceLabel={confidenceLabel}
      />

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

      {questions.length > 0 ? (
        <div className="warning-box" style={{ marginTop: '0.65rem' }}>
          <strong>Clarification needed</strong>
          <ul>
            {questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="field" style={{ marginTop: '0.85rem' }}>
        <label htmlFor="extracted-json">Extracted record (JSON)</label>
        <textarea
          id="extracted-json"
          value={extractedJson}
          onChange={(e) => setExtractedJson(e.target.value)}
          disabled={draft.status !== 'pending_approval' || busy}
        />
      </div>

      {error ? <p className="error-text">{error}</p> : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}>
        {draft.status === 'pending_approval' ? (
          <>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={saveExtracted}>
              Save edits
            </button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={onApprove}>
              Approve
            </button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={onReject}>
              Reject
            </button>
          </>
        ) : (
          <span className={`badge ${statusClass}`}>{DRAFT_STATUS_LABELS[draft.status]}</span>
        )}
      </div>
    </section>
  );
}

function DraftPanelHeader({
  draftStatus,
  statusClass,
  department,
  confidenceLabel,
}: {
  draftStatus: DraftStatus;
  statusClass: string;
  department: NonNullable<InboxMessageDetail['draft']>['department'];
  confidenceLabel: string;
}) {
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>AI extracted record</h2>
        <span className={`badge ${statusClass}`}>{DRAFT_STATUS_LABELS[draftStatus]}</span>
      </div>
      <ul className="meta-list" style={{ marginTop: '0.75rem' }}>
        <li>
          <span>Department</span>
          <strong>{departmentLabel(department)}</strong>
        </li>
        <li>
          <span>Extraction confidence</span>
          <strong>{confidenceLabel}</strong>
        </li>
      </ul>
    </>
  );
}