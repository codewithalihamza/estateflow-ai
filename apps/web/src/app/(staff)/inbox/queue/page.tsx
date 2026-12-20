import type { Department, DraftStatus } from '@estateflow/contracts';
import { Suspense } from 'react';

import { InboxFilters } from '@/components/inbox/InboxFilters';
import { InboxListView, inboxSummary } from '@/components/inbox/InboxListView';
import { fetchInboxList } from '@/lib/api';

type PageProps = {
  searchParams: Promise<{
    search?: string;
    department?: string;
    draftStatus?: string;
  }>;
};

function FiltersSkeleton() {
  return (
    <div className="panel" aria-busy="true" aria-label="Loading filters">
      <div className="skeleton" style={{ height: '4.5rem' }} />
    </div>
  );
}

export default async function InboxQueuePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = {
    search: params.search,
    department: params.department as Department | undefined,
    draftStatus: params.draftStatus as DraftStatus | undefined,
  };

  let items: Awaited<ReturnType<typeof fetchInboxList>>['items'] = [];
  let error: string | null = null;

  try {
    const data = await fetchInboxList(filters);
    items = data.items;
  } catch (err) {
    error = err instanceof Error ? err.message : 'Could not load inbox';
  }

  const summary = inboxSummary(items);
  const hasActiveFilters = Boolean(filters.search || filters.department || filters.draftStatus);

  return (
    <>
      <div className="page-intro">
        <h2 className="section-heading" style={{ margin: 0 }}>
          Message queue
        </h2>
        <p className="page-intro-lead">
          Triage incoming items by channel, department, and review status.
        </p>
      </div>

      {!error && items.length > 0 ? (
        <div className="stats-row" role="status" aria-label="Queue summary">
          <span className="stat-chip">
            <span>Showing</span>
            <strong>{summary.total}</strong>
          </span>
          {summary.pending > 0 ? (
            <span className="stat-chip stat-chip-pending">
              <span>Pending review</span>
              <strong>{summary.pending}</strong>
            </span>
          ) : null}
          {summary.approved > 0 ? (
            <span className="stat-chip">
              <span>Approved</span>
              <strong>{summary.approved}</strong>
            </span>
          ) : null}
          {hasActiveFilters ? (
            <span className="stat-chip">
              <span>Filters</span>
              <strong>active</strong>
            </span>
          ) : null}
        </div>
      ) : null}

      <Suspense fallback={<FiltersSkeleton />}>
        <InboxFilters
          initialSearch={filters.search ?? ''}
          initialDepartment={filters.department ?? ''}
          initialDraftStatus={filters.draftStatus ?? ''}
        />
      </Suspense>

      {error ? (
        <div className="error-banner" role="alert">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
            <path d="M12 8v5M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div>
            <strong style={{ display: 'block', marginBottom: '0.25rem' }}>Could not load inbox</strong>
            {error}. Check the API (`pnpm --filter @estateflow/api dev`), root `.env` (`DATABASE_URL`,
            `NEXT_PUBLIC_API_URL`), and run `pnpm db:migrate` if the schema changed.
          </div>
        </div>
      ) : (
        <section aria-label="Message queue">
          <InboxListView items={items} />
        </section>
      )}
    </>
  );
}