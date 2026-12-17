import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  Diagnosis,
  Evidence,
  EvidenceType,
  IndustryPack,
  PromiseCard,
  Risk,
} from '@pa/domain';
import { EVIDENCE_TYPES, getPack, scorePromise } from '@pa/domain';
import { LLM_PROVIDER } from '../providers/llm.provider';
import type { LlmProvider } from '../providers/llm.provider';
import { StoreService } from '../store/store.service';

export interface CreateDiagnosisDto {
  industryId: string;
  city?: string;
  ticket?: string;
  lead?: string;
}

export interface EvidenceItemDto {
  type: EvidenceType;
  text: string;
  speaker?: string;
  riskId?: string;
}

/** 中文二元组，用于把一句聊天归到某条风险上 */
function bigrams(input: string): Set<string> {
  const t = (input ?? '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
  const out = new Set<string>();
  for (let i = 0; i < t.length - 1; i += 1) out.add(t.slice(i, i + 2));
  return out;
}

function overlap(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const g of a) if (b.has(g)) n += 1;
  return n;
}

@Injectable()
export class DiagnosisService {
  constructor(
    private readonly store: StoreService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
  ) {}

  private require(id: string): Diagnosis {
    const d = this.store.diagnoses.get(id);
    if (!d) throw new NotFoundException(`诊断不存在：${id}`);
    return d;
  }

  private buildRisks(pack: IndustryPack): Risk[] {
    return pack.risks.map((r) => ({
      id: this.store.id('rk'),
      packRiskId: r.id,
      title: r.title,
      say: r.say,
      surface: r.surface,
      fear: r.fear,
      worst: r.worst,
      status: 'hypothesis',
      evidenceIds: [],
      freq: r.prior.freq,
      impact: r.prior.impact,
      score: Math.min(100, Math.round(r.prior.freq * 6 + r.prior.impact * 3.2)),
    }));
  }

  private view(d: Diagnosis) {
    const pack = getPack(d.packId);
    return {
      ...d,
      pack: {
        id: pack.id,
        name: pack.name,
        status: pack.status,
        contentTypes: pack.contentTypes,
        survey: pack.survey,
      },
    };
  }

  create(dto: CreateDiagnosisDto) {
    const pack = getPack(dto.industryId);
    const diagnosis: Diagnosis = {
      id: this.store.id('dg'),
      packId: pack.id,
      city: dto.city ?? '',
      ticket: dto.ticket ?? '',
      lead: dto.lead ?? '',
      step: 1,
      answers: {},
      evidence: [],
      risks: this.buildRisks(pack),
      promises: [],
      scripts: [],
      createdAt: this.store.now(),
    };
    this.store.diagnoses.set(diagnosis.id, diagnosis);
    return this.view(diagnosis);
  }

  get(id: string) {
    return this.view(this.require(id));
  }

  /** PC 工作台要的是"有哪些单子"，不是全部内容 */
  list() {
    return [...this.store.diagnoses.values()]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .map((d) => {
        const pack = getPack(d.packId);
        return {
          id: d.id,
          packId: d.packId,
          packName: pack.name,
          city: d.city,
          step: d.step,
          createdAt: d.createdAt,
          verifiedRisks: d.risks.filter((r) => r.status === 'verified').length,
          promises: d.promises.length,
          scripts: d.scripts.length,
          topRisk: d.risks[0]?.title ?? '',
          promise: d.promises[0] ?? null,
        };
      });
  }

  submitSurvey(id: string, answers: Record<string, string>) {
    const d = this.require(id);
    d.answers = { ...d.answers, ...answers };
    d.step = Math.max(d.step, 2) as Diagnosis['step'];
    return this.view(d);
  }

  submitEvidence(id: string, items: EvidenceItemDto[]) {
    const d = this.require(id);
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('证据列表为空');
    }

    const added: Evidence[] = [];

    for (const item of items) {
      const type = item.type;
      if (!EVIDENCE_TYPES.includes(type)) {
        throw new BadRequestException(`证据类型不合法：${type}`);
      }
      const text = (item.text ?? '').trim();
      if (text.length < 4) continue;

      // 没指定 riskId 时，用二元组重合度自动归类；重合太少宁可不归，
      // 也不要硬塞，硬塞出来的结论就是我们自己最反对的那种幻觉
      let riskId = item.riskId;
      if (!riskId) {
        const grams = bigrams(text);
        let best: { id: string; n: number } | null = null;
        for (const risk of d.risks) {
          const n = overlap(grams, bigrams(`${risk.say}${risk.surface}${risk.fear}${risk.worst}`));
          if (!best || n > best.n) best = { id: risk.id, n };
        }
        if (best && best.n >= 3) riskId = best.id;
      }

      const evidence: Evidence = {
        id: this.store.id('ev'),
        type,
        speaker: item.speaker,
        quote: text,
        riskId,
      };
      d.evidence.push(evidence);
      added.push(evidence);
    }

    d.step = Math.max(d.step, 3) as Diagnosis['step'];
    return { diagnosis: this.view(d), added };
  }

  async analyze(id: string) {
    const d = this.require(id);
    if (Object.keys(d.answers).length === 0) {
      throw new BadRequestException('先填问卷，再分析。没有问卷的结论等于瞎猜。');
    }
    const pack = getPack(d.packId);

    // 每次分析都从包的先验重新起算，避免反复点击把分数越叠越高
    const base = d.risks.map((risk) => {
      const prior = pack.risks.find((r) => r.id === risk.packRiskId);
      return {
        ...risk,
        freq: prior?.prior.freq ?? 1,
        impact: prior?.prior.impact ?? 5,
        evidenceIds: [],
      };
    });

    const risks = await this.llm.analyze({
      pack,
      answers: d.answers,
      evidence: d.evidence,
      risks: base,
    });

    d.risks = risks;
    d.step = 4;
    return this.view(d);
  }

  listRisks(id: string) {
    const d = this.require(id);
    return d.risks.map((risk) => ({
      ...risk,
      evidence: d.evidence.filter((e) => e.riskId === risk.id),
    }));
  }

  async createPromise(id: string, riskId: string) {
    const d = this.require(id);
    const risk = d.risks.find((r) => r.id === riskId);
    if (!risk) throw new NotFoundException(`风险不存在：${riskId}`);

    const pack = getPack(d.packId);
    const draft = await this.llm.buildPromise({
      pack,
      risk,
      evidence: d.evidence.filter((e) => e.riskId === risk.id),
    });

    const promise: PromiseCard = {
      ...draft,
      id: this.store.id('pm'),
      riskId: risk.id,
      score: scorePromise(draft),
    };

    d.promises = [promise, ...d.promises.filter((p) => p.riskId !== risk.id)];
    d.step = Math.max(d.step, 4) as Diagnosis['step'];
    return promise;
  }

  findPromise(promiseId: string): { diagnosis: Diagnosis; promise: PromiseCard } {
    for (const d of this.store.diagnoses.values()) {
      const promise = d.promises.find((p) => p.id === promiseId);
      if (promise) return { diagnosis: d, promise };
    }
    throw new NotFoundException(`承诺不存在：${promiseId}`);
  }
}
