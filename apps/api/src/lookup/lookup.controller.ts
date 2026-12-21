import { Controller, Get, Param } from '@nestjs/common';

import { LookupService } from './lookup.service';

@Controller('lookups')
export class LookupController {
  constructor(private readonly lookupService: LookupService) {}

  @Get('plots/:code')
  getPlot(@Param('code') code: string) {
    return this.lookupService.getPlot(code);
  }

  @Get('owners/:id')
  getOwner(@Param('id') id: string) {
    return this.lookupService.getOwner(id);
  }

  @Get('dealers/:id')
  getDealer(@Param('id') id: string) {
    return this.lookupService.getDealer(id);
  }

  @Get('dues/plot/:code')
  getDues(@Param('code') code: string) {
    return this.lookupService.getDues(code);
  }
}