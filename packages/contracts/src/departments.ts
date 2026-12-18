import { z } from 'zod';

/** Operational departments that classify inbound real-estate communications. */
export const DepartmentSchema = z.enum([
  'sales',
  'finance',
  'recovery',
  'customer_service_and_complaints',
  'marketing_and_leads',
  'file_transfer_and_possession',
]);

export type Department = z.infer<typeof DepartmentSchema>;

export const DEPARTMENT_LABELS: Record<Department, string> = {
  sales: 'Sales',
  finance: 'Finance',
  recovery: 'Recovery',
  customer_service_and_complaints: 'Customer Service and Complaints',
  marketing_and_leads: 'Marketing and Leads',
  file_transfer_and_possession: 'File Transfer and Possession',
};

export const departments = DepartmentSchema.options;