import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  BusinessToolResponseSchema,
  McpExecuteToolBodySchema,
  McpToolNameParamSchema,
  type BusinessToolResponse,
} from '@estateflow/contracts';

import { BusinessToolsService } from '../agent/business-tools.service';
import { McpLookupGuard } from './mcp-lookup.guard';

@Controller('mcp/tools')
@UseGuards(McpLookupGuard)
export class McpToolsController {
  constructor(private readonly businessTools: BusinessToolsService) {}

  @Post(':tool')
  async execute(
    @Param('tool') tool: string,
    @Body() body: unknown,
  ): Promise<BusinessToolResponse> {
    const toolParsed = McpToolNameParamSchema.safeParse({ tool });
    if (!toolParsed.success) {
      return {
        status: 'VALIDATION_ERROR',
        tool: tool || 'unknown',
        message: 'Tool is not an allowed read-only business lookup',
        issues: toolParsed.error.issues,
      };
    }

    const bodyParsed = McpExecuteToolBodySchema.safeParse(body ?? {});
    if (!bodyParsed.success) {
      return {
        status: 'VALIDATION_ERROR',
        tool: toolParsed.data.tool,
        message: 'Invalid request body',
        issues: bodyParsed.error.issues,
      };
    }

    const response = await this.businessTools.execute(
      toolParsed.data.tool,
      bodyParsed.data.arguments ?? {},
    );
    return BusinessToolResponseSchema.parse(response);
  }
}