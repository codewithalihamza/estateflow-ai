import {
  CreateTextMessageBodySchema,
  InboxDetailResponseSchema,
  InboxListResponseSchema,
  type CreateTextMessageBody,
  type Department,
  type DraftStatus,
  type InboxMessageDetail,
} from '@estateflow/contracts';

import { env } from '@/env';

const base = env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');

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

export async function updateDraftExtracted(messageId: string, extracted: Record<string, unknown>) {
  const response = await fetch(`${base}/inbox/${messageId}/draft`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ extracted }),
  });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function approveMessage(messageId: string) {
  const response = await fetch(`${base}/inbox/${messageId}/approve`, { method: 'POST' });
  return parseJson(response, InboxDetailResponseSchema);
}

export async function rejectMessage(messageId: string) {
  const response = await fetch(`${base}/inbox/${messageId}/reject`, { method: 'POST' });
  return parseJson(response, InboxDetailResponseSchema);
}