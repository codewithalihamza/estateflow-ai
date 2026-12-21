import {
  BusinessToolArgsSchemas,
  BusinessToolResponseSchema,
  type BusinessToolName,
  type BusinessToolResponse,
} from '@estateflow/contracts';
import {
  lookupDuesByPlotCode,
  lookupOwnerById,
  lookupPaymentHistoryByPlotCode,
  lookupPlotByCode,
  searchDealersByQuery,
  searchPlotsByQuery,
} from '@estateflow/db';
import { Injectable, Logger } from '@nestjs/common';

import { toolArgumentsContainSqlInjection } from './guards/tool-args-guard';

@Injectable()
export class BusinessToolsService {
  private readonly logger = new Logger(BusinessToolsService.name);

  async execute(name: string, rawArgs: unknown): Promise<BusinessToolResponse> {
    if (!isBusinessToolName(name)) {
      return {
        status: 'VALIDATION_ERROR',
        tool: name,
        message: `Unknown tool: ${name}`,
        issues: [],
      };
    }

    if (toolArgumentsContainSqlInjection(rawArgs)) {
      return {
        status: 'VALIDATION_ERROR',
        tool: name,
        message: 'Tool arguments rejected (suspicious SQL-like content)',
        issues: [{ path: [], message: 'sql_injection_pattern' }],
      };
    }

    let response: BusinessToolResponse;
    switch (name) {
      case 'search_plot': {
        const parsed = BusinessToolArgsSchemas.search_plot.safeParse(rawArgs ?? {});
        if (!parsed.success) {
          response = validationError(name, parsed.error.issues);
          break;
        }
        response = await this.searchPlot(name, parsed.data);
        break;
      }
      case 'get_plot_details': {
        const parsed = BusinessToolArgsSchemas.get_plot_details.safeParse(rawArgs ?? {});
        if (!parsed.success) {
          response = validationError(name, parsed.error.issues);
          break;
        }
        response = await this.getPlotDetails(name, parsed.data);
        break;
      }
      case 'get_owner': {
        const parsed = BusinessToolArgsSchemas.get_owner.safeParse(rawArgs ?? {});
        if (!parsed.success) {
          response = validationError(name, parsed.error.issues);
          break;
        }
        response = await this.getOwner(name, parsed.data);
        break;
      }
      case 'search_dealer': {
        const parsed = BusinessToolArgsSchemas.search_dealer.safeParse(rawArgs ?? {});
        if (!parsed.success) {
          response = validationError(name, parsed.error.issues);
          break;
        }
        response = await this.searchDealer(name, parsed.data);
        break;
      }
      case 'get_installment_dues': {
        const parsed = BusinessToolArgsSchemas.get_installment_dues.safeParse(rawArgs ?? {});
        if (!parsed.success) {
          response = validationError(name, parsed.error.issues);
          break;
        }
        response = await this.getInstallmentDues(name, parsed.data);
        break;
      }
      case 'get_payment_history': {
        const parsed = BusinessToolArgsSchemas.get_payment_history.safeParse(rawArgs ?? {});
        if (!parsed.success) {
          response = validationError(name, parsed.error.issues);
          break;
        }
        response = await this.getPaymentHistory(name, parsed.data);
        break;
      }
      default:
        response = {
          status: 'VALIDATION_ERROR',
          tool: name,
          message: 'Unhandled tool',
          issues: [],
        };
    }

    this.logExecution(name, rawArgs, response);
    return response;
  }

  /** JSON string for OpenAI tool channel compatibility. */
  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    const result = await this.execute(name, args);
    return JSON.stringify(result);
  }

  private async searchPlot(
    tool: 'search_plot',
    args: { query: string; limit: number },
  ): Promise<BusinessToolResponse> {
    const result = await searchPlotsByQuery(args.query, args.limit);
    if (!result.found) {
      return {
        status: 'NOT_FOUND',
        tool,
        message: `No plots matched query "${args.query}"`,
      };
    }
    return { status: 'OK', tool, data: { plots: result.plots } };
  }

  private async getPlotDetails(
    tool: 'get_plot_details',
    args: { plotCode: string },
  ): Promise<BusinessToolResponse> {
    const result = await lookupPlotByCode(args.plotCode);
    if (!result.found || !result.plot) {
      return {
        status: 'NOT_FOUND',
        tool,
        message: `Plot not found: ${args.plotCode}`,
      };
    }
    return {
      status: 'OK',
      tool,
      data: {
        id: result.plot.id,
        code: result.plot.code,
        sizeMarla: result.plot.sizeMarla,
        owner: result.plot.owner,
        customer: result.plot.customer,
        dealer: result.plot.dealer,
      },
    };
  }

  private async getOwner(
    tool: 'get_owner',
    args: { ownerId: string },
  ): Promise<BusinessToolResponse> {
    const result = await lookupOwnerById(args.ownerId);
    if (!result.found || !result.owner) {
      return {
        status: 'NOT_FOUND',
        tool,
        message: `Owner not found: ${args.ownerId}`,
      };
    }
    return {
      status: 'OK',
      tool,
      data: {
        id: result.owner.id,
        fullName: result.owner.fullName,
        phone: result.owner.phone,
        plots: result.owner.plots,
      },
    };
  }

  private async searchDealer(
    tool: 'search_dealer',
    args: { query: string; limit: number },
  ): Promise<BusinessToolResponse> {
    const result = await searchDealersByQuery(args.query, args.limit);
    if (!result.found) {
      return {
        status: 'NOT_FOUND',
        tool,
        message: `No dealers matched query "${args.query}"`,
      };
    }
    return { status: 'OK', tool, data: { dealers: result.dealers } };
  }

  private async getInstallmentDues(
    tool: 'get_installment_dues',
    args: { plotCode: string },
  ): Promise<BusinessToolResponse> {
    const result = await lookupDuesByPlotCode(args.plotCode);
    if (!result.found) {
      return {
        status: 'NOT_FOUND',
        tool,
        message: `Plot not found: ${args.plotCode}`,
      };
    }
    return {
      status: 'OK',
      tool,
      data: {
        plotCode: result.plotCode,
        outstandingTotal: result.outstandingTotal,
        installments: result.installments,
      },
    };
  }

  private async getPaymentHistory(
    tool: 'get_payment_history',
    args: { plotCode: string },
  ): Promise<BusinessToolResponse> {
    const result = await lookupPaymentHistoryByPlotCode(args.plotCode);
    if (!result.found) {
      return {
        status: 'NOT_FOUND',
        tool,
        message: `Plot not found: ${args.plotCode}`,
      };
    }
    return {
      status: 'OK',
      tool,
      data: {
        plotCode: result.plotCode,
        payments: result.payments,
      },
    };
  }

  private logExecution(tool: string, args: unknown, response: BusinessToolResponse) {
    const outcome = response.status;
    this.logger.log(
      `tool=${tool} outcome=${outcome} args=${JSON.stringify(args)}`,
    );
    if (outcome === 'NOT_FOUND') {
      this.logger.debug(`tool=${tool} not_found_message=${response.message}`);
    }
    BusinessToolResponseSchema.parse(response);
  }
}

function validationError(tool: BusinessToolName, issues: unknown[]): BusinessToolResponse {
  return {
    status: 'VALIDATION_ERROR',
    tool,
    message: 'Invalid tool arguments',
    issues,
  };
}

function isBusinessToolName(value: string): value is BusinessToolName {
  return (
    value === 'search_plot' ||
    value === 'get_plot_details' ||
    value === 'get_owner' ||
    value === 'search_dealer' ||
    value === 'get_installment_dues' ||
    value === 'get_payment_history'
  );
}