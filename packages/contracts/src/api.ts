import { z } from 'zod';

import { DepartmentSchema } from './departments';
import {
  StaffChangeDepartmentBodySchema,
  StaffDraftPatchBodySchema,
  StaffRejectDraftBodySchema,
  StaffRequestClarificationBodySchema,
} from './draft-workflow';
import {
  CreateTextMessageBodySchema,
  InboundMessageSchema,
  InboxMessageDetailSchema,
  StaffDraftSchema,
} from './inbox';

export {
  StaffChangeDepartmentBodySchema,
  StaffDraftPatchBodySchema,
  StaffRejectDraftBodySchema,
  StaffRequestClarificationBodySchema,
};

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ListDepartmentsResponseSchema = z.object({
  departments: z.array(
    z.object({
      id: DepartmentSchema,
      label: z.string(),
    }),
  ),
});

export type ListDepartmentsResponse = z.infer<typeof ListDepartmentsResponseSchema>;

export const InboxListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  department: DepartmentSchema.optional(),
  draftStatus: z.enum(['pending_approval', 'approved', 'rejected']).optional(),
});

export type InboxListQuery = z.infer<typeof InboxListQuerySchema>;

export const InboxListResponseSchema = z.object({
  items: z.array(InboundMessageSchema),
});

export type InboxListResponse = z.infer<typeof InboxListResponseSchema>;

export const InboxDetailResponseSchema = InboxMessageDetailSchema;

export type InboxDetailResponse = z.infer<typeof InboxDetailResponseSchema>;

export const CreateTextMessageResponseSchema = z.object({
  message: InboxMessageDetailSchema,
});

export type CreateTextMessageResponse = z.infer<typeof CreateTextMessageResponseSchema>;

export { CreateTextMessageBodySchema };

export const DraftListResponseSchema = z.object({
  items: z.array(StaffDraftSchema),
});

export type DraftListResponse = z.infer<typeof DraftListResponseSchema>;