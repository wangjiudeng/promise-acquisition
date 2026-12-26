import type { IndustryPack, PromiseCard, Risk } from '@pa/domain';
import { DENGXIU_BUDGET_SCRIPTS, FANGCHAN_HIDEDEFECT_SCRIPTS, TYPE_TEMPLATES } from './fixtures';
import { promiseFor } from './promises';
import { draftPack } from './pack-gen';
import type {
  AnalyzeInput,
  LlmProvider,
  PackInput,
  PromiseInput,
  ScriptDraft,
  ScriptInput,
} from './llm.provider';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * 假模型：不调任何外部服务，全部按规则和模板产出。
 *
 * 它的作用不是"像 AI"，是把数据结构、字段约束和流程顺序先定死。
 * 真模型接进来时，只要输出能通过同样的规则校验，前端一行都不用改。
 */
export class MockLlmProvider implements LlmProvider {
  readonly name = 'mock';

  async generatePack(input: PackInput): Promise<IndustryPack> {
    return draftPack(input.industry, input.scene);
  }

  async analyze(input: AnalyzeInput): Promise<Risk[]> {
    const { risks, evidence, answers } = input;

    // 问卷答得太敷衍时，全部降级为待验证，不允许给出高置信结论
    const answerCount = Object.values(answers ?? {}).filter((v) => (v ?? '').trim().length > 1).length;
    const tooThin = answerCount < 3;

    return risks
      .map((risk) => {
        const hits = evidence.filter((e) => e.riskId === risk.id);
        const verified = hits.length > 0;

        // 频次：先验 + 真实证据条数；影响：行业包里的先验权重
        const freq = risk.freq + hits.length;
        const raw = freq * 6 + risk.impact * 3.2 + (verified ? 12 : 0);
        const score = clamp(Math.round(tooThin ? raw * 0.6 : raw), 5, 100);

        return {
          ...risk,
          status: (verified && !tooThin ? 'verified' : 'hypothesis') as Risk['status'],
          evidenceIds: hits.map((e) => e.id),
          freq,
          score,
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  async buildPromise(input: PromiseInput): Promise<PromiseCard> {
    const { pack, risk } = input;

    // 已校准的承诺卡（有人真的敢兑现、也真的赔得起）优先
    const calibrated = promiseFor(pack.id, risk.packRiskId);
    if (calibrated) {
      return { ...calibrated, id: '', riskId: risk.id };
    }

    // 通用句式：还没沉淀专属承诺的行业包先用它，够跑流程，不够上线
    return {
      id: '',
      riskId: risk.id,
      result: `${risk.title}：签约后这一项不超过合同金额的 5%`,
      acceptance: '项目启动前给你一份逐项清单，每一项变动都要你签字确认才执行',
      boundary: '仅限你没有主动变更需求；特殊情况按实测结算，但不超过报价的 10%',
      penalty: '超出 5% 的部分由公司承担，直接从尾款扣除',
      evidenceAnchor: '待提供',
    };
  }

  async buildScripts(input: ScriptInput): Promise<ScriptDraft[]> {
    const { pack, risk, promise } = input;
    const key = `${pack.id}:${risk.packRiskId}`;

    // 已经验证过能带来咨询的脚本，直接复用
    if (key === 'deng-xiu:budget-runaway') {
      return DENGXIU_BUDGET_SCRIPTS;
    }
    if (key === 'fang-chan:hide-defect') {
      return FANGCHAN_HIDEDEFECT_SCRIPTS;
    }

    const types = Object.keys(TYPE_TEMPLATES) as Array<keyof typeof TYPE_TEMPLATES>;
    const fill = (tpl: string) =>
      tpl.replaceAll('{title}', risk.title).replaceAll('{surface}', risk.surface).replaceAll('{fear}', risk.fear).replaceAll('{promise}', promise.result);

    return types.flatMap((type) =>
      [0, 1, 2].map((i) => ({
        type,
        hook: i === 0 ? fill(TYPE_TEMPLATES[type].hook) : `${fill(TYPE_TEMPLATES[type].hook)}（角度 ${i + 1}）`,
        body: fill(TYPE_TEMPLATES[type].body),
        cta: fill(TYPE_TEMPLATES[type].cta),
        ...(type === '案例' ? { needsData: '需要你提供：真实客户的签约价与结算价' } : {}),
      })),
    );
  }
}
