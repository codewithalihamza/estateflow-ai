import {
  CreateTextMessageBodySchema,
  InboxDetailResponseSchema,
  InboxListResponseSchema,
  StaffChangeDepartmentBodySchema,
  StaffDraftPatchBodySchema,
  StaffRejectDraftBodySchema,
  StaffRequestClarificationBodySchema,
  type CreateTextMessageBody,
  type Department,
  type DraftStatus,
  type InboxMessageDetail,
  type StaffDraftPatchBody,
} from '@estateflow/contracts';

import { env } from '@/config/env';

const base = env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');

function staffHeaders(extra?: HeadersInit): HeadersInit {
  return {
    'X-Staff-User-Id': env.NEXT_PUBLIC_STAFF_USER_ID,
    ...extra,
  };
}

async function parseJson<T>(response: Response, schema: { parse: (data: unknown) => T }): Promise<T> {
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: unknown }).message)
        : response.statusText;
    throw new Error(message || `Request failed (${response.status})`);
  }
  return schema.parse(data);
}

export type InboxFilters = {
  search?: string;
  department?: Department;
  draftStatus?: DraftStatus;
};

export async function fetchInboxList(filters: InboxFilters = {}) {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.department) params.set('department', filters.department);
  if (filters.draftStatus) params.set('draftStatus', filters.draftStatus);

  const url = `${base}/inbox${params.size ? `?${params}` : ''}`;
  const response = await fetch(url, { cache: 'no-store' });
  return parseJson(response, InboxListResponseSchema);
}

export async function fetchInboxMessage(id: string): Promise<InboxMessageDetail> {
  const response = await fetch(`${base}/inbox/${id}`, { cache: 'no-store' });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function createTextMessage(body: CreateTextMessageBody) {
  const payload = CreateTextMessageBodySchema.parse(body);
  const response = await fetch(`${base}/inbox/messages/text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson(response, InboxDetailResponseSchema);
  return data;
}

export async function uploadInboxFile(endpoint: 'image' | 'voice', file: File) {
  const form = new FormData();
  form.append('file', file);
  const path = endpoint === 'image' ? 'messages/image' : 'messages/voice';
  const response = await fetch(`${base}/inbox/${path}`, { method: 'POST', body: form });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function updateDraftStructuredRecord(messageId: string, body: StaffDraftPatchBody) {
  const payload = StaffDraftPatchBodySchema.parse(body);
  const response = await fetch(`${base}/inbox/${messageId}/draft`, {
    method: 'PATCH',
    headers: staffHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function changeDraftDepartment(messageId: string, department: Department) {
  const body = StaffChangeDepartmentBodySchema.parse({ department });
  const response = await fetch(`${base}/inbox/${messageId}/draft/department`, {
    method: 'PATCH',
    headers: staffHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function requestDraftClarification(messageId: string, question: string) {
  const body = StaffRequestClarificationBodySchema.parse({ question });
  const response = await fetch(`${base}/inbox/${messageId}/clarification`, {
    method: 'POST',
    headers: staffHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function approveMessage(messageId: string) {
  const response = await fetch(`${base}/inbox/${messageId}/approve`, {
    method: 'POST',
    headers: staffHeaders(),
  });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function rejectMessage(messageId: string, reason?: string) {
  const body = StaffRejectDraftBodySchema.parse({ reason });
  const response = await fetch(`${base}/inbox/${messageId}/reject`, {
    method: 'POST',
    headers: staffHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  return parseJson(response, InboxDetailResponseSchema);
}