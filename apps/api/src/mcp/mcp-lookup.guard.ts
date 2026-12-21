import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { apiEnv } from '../config/env';

const MCP_API_KEY_HEADER = 'x-mcp-api-key';

@Injectable()
export class McpLookupGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!apiEnv.MCP_LOOKUP_API_KEY) {
      throw new ServiceUnavailableException(
        'MCP business lookups are disabled (set MCP_LOOKUP_API_KEY on the API)',
      );
    }

    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.header(MCP_API_KEY_HEADER);
    if (!provided || provided !== apiEnv.MCP_LOOKUP_API_KEY) {
      throw new UnauthorizedException('Invalid or missing MCP API key');
    }
    return true;
  }
}