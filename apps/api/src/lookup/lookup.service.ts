import {
  lookupDealerById,
  lookupDuesByPlotCode,
  lookupOwnerById,
  lookupPlotByCode,
} from '@estateflow/db';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class LookupService {
  async getPlot(plotCode: string) {
    const result = await lookupPlotByCode(plotCode);
    if (!result.found) {
      throw new NotFoundException(`Plot not found: ${plotCode}`);
    }
    return result.plot;
  }

  async getOwner(ownerId: string) {
    const result = await lookupOwnerById(ownerId);
    if (!result.found) {
      throw new NotFoundException(`Owner not found: ${ownerId}`);
    }
    return result.owner;
  }

  async getDealer(dealerId: string) {
    const result = await lookupDealerById(dealerId);
    if (!result.found) {
      throw new NotFoundException(`Dealer not found: ${dealerId}`);
    }
    return result.dealer;
  }

  async getDues(plotCode: string): Promise<{
    plotCode: string;
    outstandingTotal: string;
    installments: {
      id: string;
      sequenceNo: number;
      dueDate: string;
      amount: string;
      status: string;
    }[];
  }> {
    const result = await lookupDuesByPlotCode(plotCode);
    if (!result.found) {
      throw new NotFoundException(`Plot not found: ${plotCode}`);
    }
    return {
      plotCode: result.plotCode ?? plotCode,
      outstandingTotal: result.outstandingTotal,
      installments: result.installments.map((row) => ({
        ...row,
        status: String(row.status),
      })),
    };
  }
}