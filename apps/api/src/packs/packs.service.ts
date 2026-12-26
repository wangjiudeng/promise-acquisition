import { BadRequestException, Inject, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { IndustryPack } from '@pa/domain';
import {
  getPack,
  isBuiltinPack,
  listPacks,
  registerPack,
  unregisterPack,
  validatePack,
} from '@pa/domain';
import { LLM_PROVIDER } from '../providers/llm.provider';
import type { LlmProvider, PackInput } from '../providers/llm.provider';
import { StoreService } from '../store/store.service';

/**
 * 行业包仓库：内置包只读，用户包可增删改。
 *
 * 启动时把库里所有用户包注册进内存注册表，业务层继续用 getPack(id)，
 * 不用为了"包从哪来"改一遍诊断/内容/发布三条链路。
 */
@Injectable()
export class PacksService implements OnModuleInit {
  constructor(
    private readonly store: StoreService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
  ) {}

  onModuleInit() {
    for (const pack of this.store.allUserPacks()) {
      if (validatePack(pack).length === 0) registerPack(pack);
    }
  }

  /** 内置 + 我的，内置在前 */
  list() {
    return listPacks();
  }

  get(id: string): IndustryPack {
    if (!isBuiltinPack(id) && !this.store.ownsPack(id)) {
      throw new NotFoundException(`行业包不存在：${id}`);
    }
    return getPack(id);
  }

  /** 让模型起草一套，先不落库——用户看完、改完再存 */
  async generate(dto: PackInput): Promise<IndustryPack> {
    if (!dto?.industry || dto.industry.trim().length < 2) {
      throw new BadRequestException('行业名至少两个字，例如"口腔""二手车"');
    }
    return this.llm.generatePack({ industry: dto.industry.trim(), scene: dto.scene?.trim() });
  }

  create(input: IndustryPack): IndustryPack {
    const pack = this.normalize(input);
    if (!pack.id) pack.id = this.store.id('pk');
    this.check(pack);
    this.store.savePack(pack);
    registerPack(pack);
    return pack;
  }

  update(id: string, input: Partial<IndustryPack>): IndustryPack {
    if (isBuiltinPack(id)) throw new BadRequestException('内置包不能改，先"复制成我的包"');
    const current = this.get(id);
    const pack = this.normalize({ ...current, ...input, id });
    this.check(pack);
    this.store.savePack(pack);
    registerPack(pack);
    return pack;
  }

  remove(id: string): { ok: true } {
    if (isBuiltinPack(id)) throw new BadRequestException('内置包不能删');
    if (!this.store.deletePack(id)) throw new NotFoundException('这个包不在了');
    unregisterPack(id);
    return { ok: true };
  }

  /** 内置包改不动，但可以复制一份自己的再改 */
  copy(id: string): IndustryPack {
    const base = this.get(id);
    const pack = this.normalize({
      ...base,
      id: '',
      name: `${base.name}（我的）`,
    });
    pack.id = this.store.id('pk');
    this.check(pack);
    this.store.savePack(pack);
    registerPack(pack);
    return pack;
  }

  private normalize(input: IndustryPack): IndustryPack {
    const risks = (input.risks ?? []).map((r, i) => ({
      id: String(r.id || `r${i + 1}`).replace(/[^\w-]/g, '') || `r${i + 1}`,
      title: String(r.title ?? '').trim(),
      say: String(r.say ?? '').trim(),
      surface: String(r.surface ?? '').trim(),
      fear: String(r.fear ?? '').trim(),
      worst: String(r.worst ?? '').trim(),
      prior: {
        freq: clampNum(r.prior?.freq, 1, 5),
        impact: clampNum(r.prior?.impact, 1, 10),
      },
    }));

    const survey = (input.survey ?? []).map((q, i) => ({
      id: String(q.id || `q${i + 1}`),
      title: String(q.title ?? '').trim(),
      hint: q.hint ? String(q.hint) : undefined,
      type: q.type === 'choice' ? ('choice' as const) : ('text' as const),
      options: Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : undefined,
      required: q.required !== false,
    }));

    return {
      id: String(input.id ?? ''),
      name: String(input.name ?? '').trim(),
      version: String(input.version ?? '0.1.0'),
      status: input.status === 'ready' ? 'ready' : 'draft',
      survey,
      risks,
      contentTypes: input.contentTypes?.length
        ? input.contentTypes
        : (['观点', '案例', '流程', '答疑', '筛选'] as IndustryPack['contentTypes']),
    };
  }

  /** 体检不过就不许存：一个什么都不拦的包，等于把产品关掉 */
  private check(pack: IndustryPack) {
    const errors = validatePack(pack);
    if (errors.length) throw new BadRequestException(`包还没写全：${errors.slice(0, 4).join('；')}`);
    const ids = new Set(pack.risks.map((r) => r.id));
    if (ids.size !== pack.risks.length) throw new BadRequestException('风险 id 有重复');
    if (!pack.risks.some((r) => r.fear.length >= 6)) throw new BadRequestException('至少要有一条写实的"真正担心"');
  }
}

function clampNum(value: unknown, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}
