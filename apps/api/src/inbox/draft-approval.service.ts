import {
  DraftStoredPayloadSchema,
  PaymentRecordSchema,
  type DraftStoredPayload,
} from '@estateflow/contracts';
import type { Prisma } from '@prisma/client';
import { BadRequestException, Injectable } from '@nestjs/common';

type TxClient = Prisma.TransactionClient;

@Injectable()
export class DraftApprovalService {
  /**
   * Commits staff-approved structured data to permanent tables (transactional).
   * Never called from the AI pipeline — staff approval only.
   */
  async commitApprovedRecord(
    tx: TxClient,
    draftId: string,
    payload: unknown,
    staffUserId: string,
  ) {
    const parsed = DraftStoredPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      throw new BadRequestException('Draft payload failed validation');
    }
    await this.writePermanentRecord(tx, draftId, parsed.data, staffUserId);
  }

  private async writePermanentRecord(
    tx: TxClient,
    draftId: string,
    payload: DraftStoredPayload,
    staffUserId: string,
  ) {
    const { recordType, structuredRecord } = payload;
    if (structuredRecord.recordType !== recordType) {
      throw new BadRequestException('recordType mismatch in draft payload');
    }

    switch (recordType) {
      case 'PaymentRecord':
        await this.commitPayment(tx, structuredRecord.data, staffUserId, payload);
        return;
      case 'PlotBooking':
      case 'RecoveryCase':
      case 'Complaint':
      case 'Lead':
      case 'PossessionRequest':
        await tx.auditLog.create({
          data: {
            action: 'business_record_confirmed',
            entityType: 'draft_records',
            entityId: draftId,
            userId: staffUserId,
            metadata: {
              recordType,
              structuredRecord,
            } as Prisma.InputJsonValue,
          },
        });
        return;
      default:
        assertNever(recordType);
    }
  }

  private async commitPayment(
    tx: TxClient,
    rawData: unknown,
    staffUserId: string,
    payload: DraftStoredPayload,
  ) {
    const data = PaymentRecordSchema.parse(rawData);
    const plotCode = data.plotCode?.trim();
    if (!plotCode) {
      throw new BadRequestException('Payment approval requires plotCode');
    }
    const amount = data.reportedPayment?.amount;
    if (!amount || amount <= 0) {
      throw new BadRequestException('Payment approval requires reportedPayment.amount');
    }

    const plot = await tx.plot.findUnique({ where: { code: plotCode } });
    if (!plot) {
      throw new BadRequestException(`Unknown plot code: ${plotCode}`);
    }

    let installmentId: string | undefined;
    if (data.installmentNumber) {
      const installment = await tx.installment.findUnique({
        where: {
          plotId_sequenceNo: { plotId: plot.id, sequenceNo: data.installmentNumber },
        },
      });
      installmentId = installment?.id;
    }

    const reference = data.reportedPayment?.reference ?? `STAFF-APPROVAL-${Date.now()}`;
    const payment = await tx.payment.create({
      data: {
        plotId: plot.id,
        installmentId,
        amount,
        paidAt: new Date(),
        reference,
      },
    });

    if (installmentId && data.installmentNumber) {
      await tx.installment.update({
        where: { id: installmentId },
        data: { status: 'paid' },
      });
    }

    await tx.auditLog.create({
      data: {
        action: 'payment_recorded',
        entityType: 'payments',
        entityId: payment.id,
        userId: staffUserId,
        metadata: {
          plotCode,
          amount,
          installmentNumber: data.installmentNumber ?? null,
          draftRecordType: payload.recordType,
        } as Prisma.InputJsonValue,
      },
    });
  }
}

function assertNever(value: never): never {
  throw new BadRequestException(`Unsupported record type: ${String(value)}`);
}