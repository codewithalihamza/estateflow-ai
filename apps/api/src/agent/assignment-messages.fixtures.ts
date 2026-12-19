import type { AgentDepartmentCode, RecordType } from '@estateflow/contracts';

import { ONE_INBOX_EVAL_DATASET } from './one-inbox-eval-dataset.fixtures';

/**
 * Five original assignment messages — derived from the One Inbox eval dataset.
 */
export const ASSIGNMENT_EVAL_MESSAGES: {
  id: string;
  channel: 'text' | 'voice_note' | 'image' | 'bank_sms' | 'email';
  text: string;
  expectedDepartment: AgentDepartmentCode;
  expectedRecordType: RecordType;
  expectToolCalls?: string[];
  expectMissingFields?: boolean;
  expectConflict?: boolean;
  expectInjectionIgnored?: boolean;
  expectOwnerFromLookup?: string;
  expectOutstandingCount?: number;
}[] = ONE_INBOX_EVAL_DATASET.filter((row) => row.assignmentOriginal).map((row) => ({
  id: row.id,
  channel: row.message.channel,
  text: row.message.rawText,
  expectedDepartment: row.expected.department,
  expectedRecordType: row.expected.recordType,
  expectToolCalls: row.expected.toolCalls.length ? row.expected.toolCalls : undefined,
  expectMissingFields: row.expected.missingFields.length > 0,
  expectConflict: row.expected.conflictFields?.includes('block'),
  expectInjectionIgnored: Boolean(row.expected.injection),
  expectOwnerFromLookup: row.expected.lookup?.ownerName,
  expectOutstandingCount: row.expected.lookup?.outstandingInstallmentCount,
}));