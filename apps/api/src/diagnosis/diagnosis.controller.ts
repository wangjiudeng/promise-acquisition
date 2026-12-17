import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { listPacks, getPack } from '@pa/domain';
import { DiagnosisService } from './diagnosis.service';
import type { CreateDiagnosisDto, EvidenceItemDto } from './diagnosis.service';

@Controller()
export class DiagnosisController {
  constructor(private readonly service: DiagnosisService) {}

  /** 行业包列表：手机端首页的行业选择就靠它 */
  @Get('packs')
  packs() {
    return listPacks();
  }

  @Get('packs/:id')
  pack(@Param('id') id: string) {
    return getPack(id);
  }

  @Post('diagnosis')
  create(@Body() dto: CreateDiagnosisDto) {
    return this.service.create(dto);
  }

  @Get('diagnosis')
  list() {
    return this.service.list();
  }

  @Get('diagnosis/:id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  @Post('diagnosis/:id/survey')
  survey(@Param('id') id: string, @Body() body: { answers: Record<string, string> }) {
    return this.service.submitSurvey(id, body?.answers ?? {});
  }

  @Post('diagnosis/:id/evidence')
  evidence(@Param('id') id: string, @Body() body: { items: EvidenceItemDto[] }) {
    return this.service.submitEvidence(id, body?.items ?? []);
  }

  @Post('diagnosis/:id/analyze')
  analyze(@Param('id') id: string) {
    return this.service.analyze(id);
  }

  @Get('diagnosis/:id/risks')
  risks(@Param('id') id: string) {
    return this.service.listRisks(id);
  }

  @Post('diagnosis/:id/promise')
  promise(@Param('id') id: string, @Body() body: { riskId: string }) {
    return this.service.createPromise(id, body?.riskId);
  }
}
