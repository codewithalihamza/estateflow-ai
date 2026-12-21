'use client';

import { WORKFLOW_STATUS_LABELS } from '@/lib/labels';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const AUTO_REFRESH_MS = 4_000;
const AUTO_REFRESH_MAX = 30;

export function DraftProcessingCard() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [autoAttempts, setAutoAttempts] = useState(0);

  useEffect(() => {
    if (autoAttempts >= AUTO_REFRESH_MAX) return;
    const timer = window.setTimeout(() => {
      router.refresh();
      setAutoAttempts((n) => n + 1);
    }, AUTO_REFRESH_MS);
    return () => window.clearTimeout(timer);
  }, [autoAttempts, router]);

  function onRefresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  }

  return (
    <section className="panel panel-elevated detail-review-panel">
      <h2 className="section-heading">Human review</h2>
      <div className="processing-card">
        <div className="processing-spinner" aria-hidden />
        <div>
          <p className="processing-title">Draft in progress</p>
          <p className="processing-lead">
            Classification and extraction usually finish within a few seconds. This page refreshes
            automatically while the draft is being prepared.
          </p>
          <span className="badge badge-processing">{WORKFLOW_STATUS_LABELS.PROCESSING}</span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: '1rem' }}
            disabled={refreshing}
            onClick={onRefresh}
          >
            {refreshing ? 'Refreshing…' : 'Refresh page'}
          </button>
        </div>
      </div>
    </section>
  );
}