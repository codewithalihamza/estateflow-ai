import {
  DEPARTMENT_LABELS,
  type Department,
  type DraftStatus,
  type InboundChannel,
  type InboxProcessingStatus,
} from '@estateflow/contracts';

export const CHANNEL_LABELS: Record<InboundChannel, string> = {
  text: 'Text',
  voice_note: 'Voice note',
  image: 'Image',
  bank_sms: 'Bank SMS',
  email: 'Email',
};

export const PROCESSING_LABELS: Record<InboxProcessingStatus, string> = {
  received: 'Received',
  processing: 'Processing',
  draft_ready: 'Draft ready',
  archived: 'Archived',
};

export const DRAFT_STATUS_LABELS: Record<DraftStatus, string> = {
  pending_approval: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function departmentLabel(id?: Department) {
  return id ? DEPARTMENT_LABELS[id] : 'Unclassified';
}