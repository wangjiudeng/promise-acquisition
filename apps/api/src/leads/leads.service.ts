import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { LEAD_STAGES, summarizeLeads } from '@pa/domain';
import type { Lead, LeadStage } from '@pa/domain';
import { StoreService } from '../store/store.service';

export interface CreateLeadDto {
  scriptId?: string;
  question: string;
  stage?: LeadStage;
  source?: string;
  note?: string;
}

export interface UpdateLeadDto {
  stage?: LeadStage;
  question?: string;
  note?: string;
  scriptId?: string;
}

/**
 * 线索台账。
 *
 * 只有一条硬规则：客户问的必须是原话。写成"有意向"三个字，
 * 三个月后回看，你自己都不知道当时他到底问的是税费还是学区。
 */
@Injectable()
export class LeadsService {
  constructor(private readonly store: StoreService) {}

  create(dto: CreateLeadDto) {
    const question = (dto.question ?? '').trim();
    if (question.length < 2) throw new BadRequestException('写下客户问的原话，哪怕只有一句');

    const stage = (dto.stage ?? '咨询') as LeadStage;
    if (!LEAD_STAGES.includes(stage)) throw new BadRequestException(`阶段不合法：${stage}`);

    const now = this.store.now();
    const lead: Lead = {
      id: this.store.id('ld'),
      scriptId: dto.scriptId || undefined,
      question,
      stage,
      source: (dto.source ?? '').trim() || undefined,
      note: (dto.note ?? '').trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    return this.store.saveLead(lead);
  }

  update(id: string, dto: UpdateLeadDto) {
    const lead = this.store.getLead(id);
    if (!lead) throw new NotFoundException('这条线索不在了');

    if (dto.stage) {
      if (!LEAD_STAGES.includes(dto.stage)) throw new BadRequestException(`阶段不合法：${dto.stage}`);
      lead.stage = dto.stage;
    }
    if (typeof dto.question === 'string' && dto.question.trim().length >= 2) {
      lead.question = dto.question.trim();
    }
    if (typeof dto.note === 'string') lead.note = dto.note.trim() || undefined;
    if (typeof dto.scriptId === 'string') lead.scriptId = dto.scriptId || undefined;

    lead.updatedAt = this.store.now();
    return this.store.saveLead(lead);
  }

  remove(id: string) {
    if (!this.store.deleteLead(id)) throw new NotFoundException('这条线索不在了');
    return { ok: true };
  }

  list() {
    return this.store.listLeads();
  }

  summary() {
    return summarizeLeads(this.store.listLeads());
  }
}
