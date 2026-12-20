import type { Department, DraftStatus } from '@estateflow/contracts';
import { Suspense } from 'react';

import { ComposeMessage } from '@/components/inbox/ComposeMessage';
import { InboxFilters } from '@/components/inbox/InboxFilters';
import { InboxListView } from '@/components/inbox/InboxListView';
import { fetchInboxList } from '@/lib/api';

type PageProps = {
  searchParams: Promise<{
    search?: string;
    department?: string;
    draftStatus?: string;
  }>;
};

export default async function InboxPage({ searchParams }: PageProps) {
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

  return (
    <>
      <Suspense fallback={<div className="panel">Loading filters…</div>}>
        <InboxFilters
          initialSearch={filters.search ?? ''}
          initialDepartment={filters.department ?? ''}
          initialDraftStatus={filters.draftStatus ?? ''}
        />
      </Suspense>

      <div style={{ display: 'grid', gap: '1rem', marginBottom: '1rem' }}>
        <ComposeMessage />
      </div>

      {error ? (
        <p className="panel error-text">
          {error}. Check the API (`pnpm --filter @estateflow/api dev`), root `.env` (`DATABASE_URL`,
          `NEXT_PUBLIC_API_URL`), and run `pnpm db:migrate` if the schema changed.
        </p>
      ) : (
        <InboxListView items={items} />
      )}
    </>
  );
}