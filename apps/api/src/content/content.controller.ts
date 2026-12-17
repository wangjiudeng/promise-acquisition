import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import type { GateAnswers, PromiseCard } from '@pa/domain';
import { ContentService } from './content.service';

@Controller('promises')
export class ContentController {
  constructor(private readonly service: ContentService) {}

  @Patch(':id')
  update(@Param('id') id: string, @Body() patch: Partial<PromiseCard>) {
    return this.service.updatePromise(id, patch);
  }

  @Post(':id/gate')
  gate(@Param('id') id: string, @Body() answers: GateAnswers) {
    return this.service.gate(id, answers);
  }

  @Post(':id/scripts')
  generate(@Param('id') id: string) {
    return this.service.generateScripts(id);
  }

  @Get(':id/scripts')
  list(@Param('id') id: string) {
    return this.service.listScripts(id);
  }
}
