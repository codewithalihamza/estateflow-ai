import { z } from 'zod';

import { DepartmentSchema } from './departments';
import { InboundMessageSchema, StaffDraftSchema } from './inbox';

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

export const InboxListResponseSchema = z.object({
  items: z.array(InboundMessageSchema),
});

export type InboxListResponse = z.infer<typeof InboxListResponseSchema>;

export const DraftListResponseSchema = z.object({
  items: z.array(StaffDraftSchema),
});

export type DraftListResponse = z.infer<typeof DraftListResponseSchema>;