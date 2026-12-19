import { z } from 'zod';

import { DepartmentSchema, type Department } from '../departments';

/** Agent-facing department codes (assignment nomenclature). */
export const AgentDepartmentCodeSchema = z.enum([
  'SALES',
  'FINANCE',
  'RECOVERY',
  'CUSTOMER_SERVICE_COMPLAINTS',
  'MARKETING_LEADS',
  'FILE_TRANSFER_POSSESSION',
]);

export type AgentDepartmentCode = z.infer<typeof AgentDepartmentCodeSchema>;

export const AGENT_DEPARTMENT_TO_SLUG: Record<AgentDepartmentCode, Department> = {
  SALES: 'sales',
  FINANCE: 'finance',
  RECOVERY: 'recovery',
  CUSTOMER_SERVICE_COMPLAINTS: 'customer_service_and_complaints',
  MARKETING_LEADS: 'marketing_and_leads',
  FILE_TRANSFER_POSSESSION: 'file_transfer_and_possession',
};

export const SLUG_TO_AGENT_DEPARTMENT: Record<Department, AgentDepartmentCode> = {
  sales: 'SALES',
  finance: 'FINANCE',
  recovery: 'RECOVERY',
  customer_service_and_complaints: 'CUSTOMER_SERVICE_COMPLAINTS',
  marketing_and_leads: 'MARKETING_LEADS',
  file_transfer_and_possession: 'FILE_TRANSFER_POSSESSION',
};

export function agentDepartmentToSlug(code: AgentDepartmentCode): Department {
  return AGENT_DEPARTMENT_TO_SLUG[code];
}

export function slugToAgentDepartment(slug: Department): AgentDepartmentCode {
  return SLUG_TO_AGENT_DEPARTMENT[slug];
}

/** Validates runtime slug alignment with persisted departments. */
export function isPersistedDepartment(slug: string): slug is Department {
  return DepartmentSchema.safeParse(slug).success;
}