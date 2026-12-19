import { z } from 'zod';

import { AgentDepartmentCodeSchema } from './departments';

export const RecordTypeSchema = z.enum([
  'PlotBooking',
  'PaymentRecord',
  'RecoveryCase',
  'Complaint',
  'Lead',
  'PossessionRequest',
]);

export type RecordType = z.infer<typeof RecordTypeSchema>;

const evidenceQuote = z.object({
  field: z.string().min(1),
  quote: z.string().min(1),
});

const fieldCorrectionSchema = z.object({
  field: z.string().min(1),
  priorValue: z.string().optional(),
  correctedValue: z.string().optional(),
  evidenceQuote: z.string().optional(),
});

const conflictingFieldSchema = z.object({
  field: z.string().min(1),
  values: z.array(z.string()).min(2),
  evidence: z.array(z.string()).default([]),
});

export const PlotBookingSchema = z.object({
  plotCode: z.string().optional(),
  block: z.string().optional(),
  sizeMarla: z.number().positive().optional(),
  customerName: z.string().optional(),
  phone: z.string().optional(),
  dealerName: z.string().optional(),
  corrections: z.array(fieldCorrectionSchema).default([]),
});

export const PaymentRecordSchema = z.object({
  plotCode: z.string().optional(),
  block: z.string().optional(),
  reportedPayment: z
    .object({
      amount: z.number().positive().optional(),
      currency: z.literal('PKR').default('PKR'),
      reference: z.string().optional(),
      channel: z.string().optional(),
    })
    .optional(),
  /** Only from read-only lookups or staff verification — never invented by the model. */
  verifiedPayment: z
    .object({
      amount: z.number().positive().optional(),
      currency: z.literal('PKR').default('PKR'),
      source: z.enum(['lookup', 'staff_verified']).optional(),
    })
    .optional(),
  paymentConfidence: z.enum(['reported_only', 'matched_lookup', 'unknown']).default('unknown'),
  installmentNumber: z.number().int().positive().optional(),
  corrections: z.array(fieldCorrectionSchema).default([]),
});

export const RecoveryCaseSchema = z.object({
  plotCode: z.string().optional(),
  ownerName: z.string().optional(),
  outstandingInstallmentCount: z.number().int().nonnegative().optional(),
  outstandingTotal: z.number().nonnegative().optional(),
});

export const ComplaintSchema = z.object({
  plotCode: z.string().optional(),
  customerName: z.string().optional(),
  category: z.string().optional(),
  description: z.string().optional(),
});

export const LeadSchema = z.object({
  customerName: z.string().optional(),
  phone: z.string().optional(),
  plotInterest: z.string().optional(),
  sizeMarla: z.number().positive().optional(),
  source: z.string().optional(),
});

export const PossessionRequestSchema = z.object({
  plotCode: z.string().optional(),
  customerName: z.string().optional(),
  requestedDate: z.string().optional(),
  notes: z.string().optional(),
});

export const StructuredRecordSchema = z.discriminatedUnion('recordType', [
  z.object({ recordType: z.literal('PlotBooking'), data: PlotBookingSchema }),
  z.object({ recordType: z.literal('PaymentRecord'), data: PaymentRecordSchema }),
  z.object({ recordType: z.literal('RecoveryCase'), data: RecoveryCaseSchema }),
  z.object({ recordType: z.literal('Complaint'), data: ComplaintSchema }),
  z.object({ recordType: z.literal('Lead'), data: LeadSchema }),
  z.object({ recordType: z.literal('PossessionRequest'), data: PossessionRequestSchema }),
]);

export const AgentExtractionResultSchema = z.object({
  department: AgentDepartmentCodeSchema,
  recordType: RecordTypeSchema,
  confidence: z.number().min(0).max(1),
  needsClarification: z.boolean(),
  followUpQuestion: z.string().optional(),
  missingFields: z.array(z.string()).default([]),
  conflictingFields: z.array(conflictingFieldSchema).default([]),
  evidence: z.array(evidenceQuote).default([]),
  structuredRecord: StructuredRecordSchema,
  toolCallsSummary: z.array(z.string()).default([]),
  reviewStatus: z.literal('PENDING_REVIEW'),
});

export type AgentExtractionResult = z.infer<typeof AgentExtractionResultSchema>;

export const NormalizedInboundMessageSchema = z.object({
  messageId: z.string().uuid(),
  channel: z.enum(['text', 'voice_note', 'image', 'bank_sms', 'email']),
  rawText: z.string().min(1),
  receivedAt: z.string().datetime(),
});

export type NormalizedInboundMessage = z.infer<typeof NormalizedInboundMessageSchema>;