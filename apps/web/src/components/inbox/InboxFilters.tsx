'use client';

import type { Department, DraftStatus } from '@estateflow/contracts';
import { DEPARTMENT_LABELS, departments } from '@estateflow/contracts';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';

export type InboxFiltersProps = {
  /** SSR values from the page — keeps first paint aligned with the URL. */
  initialSearch?: string;
  initialDepartment?: Department | '';
  initialDraftStatus?: DraftStatus | '';
};

export function InboxFilters({
  initialSearch = '',
  initialDepartment = '',
  initialDraftStatus = '',
}: InboxFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const search = searchParams.get('search') ?? initialSearch;
  const department = (searchParams.get('department') ?? initialDepartment) as Department | '';
  const draftStatus = (searchParams.get('draftStatus') ?? initialDraftStatus) as DraftStatus | '';

  function update(params: Record<string, string>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(params)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    startTransition(() => {
      router.push(`/inbox?${next.toString()}`);
    });
  }

  return (
    <form
      className="filters panel"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        update({
          search: String(form.get('search') ?? ''),
          department: String(form.get('department') ?? ''),
          draftStatus: String(form.get('draftStatus') ?? ''),
        });
      }}
    >
      <div className="field">
        <label htmlFor="search">Search</label>
        <input id="search" name="search" defaultValue={search} placeholder="Plot, name, amount…" />
      </div>
      <div className="field">
        <label htmlFor="department">Department</label>
        <select id="department" name="department" defaultValue={department}>
          <option value="">All departments</option>
          {departments.map((id) => (
            <option key={id} value={id}>
              {DEPARTMENT_LABELS[id]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="draftStatus">Review status</label>
        <select id="draftStatus" name="draftStatus" defaultValue={draftStatus}>
          <option value="">Any review status</option>
          <option value="pending_approval">Pending review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      <button type="submit" className="btn btn-secondary" disabled={isPending}>
        {isPending ? 'Applying…' : 'Apply'}
      </button>
    </form>
  );
}