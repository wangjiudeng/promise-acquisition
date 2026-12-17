import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { GateAnswers, PromiseCard, Script } from '@pa/domain';
import { getPack, judgeGate, scorePromise } from '@pa/domain';
import { DiagnosisService } from '../diagnosis/diagnosis.service';
import { LLM_PROVIDER } from '../providers/llm.provider';
import type { LlmProvider } from '../providers/llm.provider';
import { StoreService } from '../store/store.service';

const EDITABLE: Array<keyof PromiseCard> = ['result', 'acceptance', 'boundary', 'penalty', 'evidenceAnchor'];

@Injectable()
export class ContentService {
  constructor(
    private readonly store: StoreService,
    private readonly diagnosis: DiagnosisService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
  ) {}

  /** PC 工作台改承诺：这是整个产品里唯一需要反复调的地方 */
  updatePromise(id: string, patch: Partial<PromiseCard>) {
    const { diagnosis, promise } = this.diagnosis.findPromise(id);

    for (const key of EDITABLE) {
      const value = patch[key];
      if (typeof value === 'string') {
        (promise as unknown as Record<string, unknown>)[key] = value;
      }
    }

    promise.score = scorePromise(promise);
    this.store.saveDiagnosis(diagnosis);
    return { promise, diagnosisStep: diagnosis.step };
  }

  gate(id: string, answers: GateAnswers) {
    const { diagnosis, promise } = this.diagnosis.findPromise(id);
    if (!answers?.contract || !answers?.count) {
      throw new BadRequestException('闸门三题必须答完');
    }

    const result = judgeGate(answers);
    promise.gate = result;
    if (result.verdict !== 'rejected') {
      diagnosis.step = Math.max(diagnosis.step, 5) as typeof diagnosis.step;
    }
    this.store.saveDiagnosis(diagnosis);

    return { promise, gate: result };
  }

  async generateScripts(id: string) {
    const { diagnosis, promise } = this.diagnosis.findPromise(id);

    if (promise.gate?.verdict === 'rejected') {
      throw new BadRequestException(
        '这条承诺在闸门被否了：你举不出因为这个原因走掉的客户。先换一条风险，不要硬做内容。',
      );
    }

    const score = scorePromise(promise);

    // R1 到 R3 是硬伤：承诺本身站不住，一个字都不该往外发。
    // R4 只影响案例类内容——没有真实数据就不能讲案例，但观点/流程/答疑可以先发。
    const blocking = score.violations.filter((v) => v.rule !== 'R4');
    if (blocking.length) {
      throw new BadRequestException(`还不到能生产内容的地步：${blocking[0].message}`);
    }
    if (score.total < 70) {
      throw new BadRequestException('承诺强度不到 70 分，做出来的东西还是空话。先把它写具体。');
    }

    const pack = getPack(diagnosis.packId);
    const risk = diagnosis.risks.find((r) => r.id === promise.riskId);
    if (!risk) throw new BadRequestException('承诺关联的风险已丢失，请重新生成承诺');

    const drafts = await this.llm.buildScripts({ pack, risk, promise });
    const scripts: Script[] = drafts.map((d) => ({
      ...d,
      id: this.store.id('sc'),
      promiseId: id,
    }));

    diagnosis.scripts = [...scripts, ...diagnosis.scripts.filter((s) => s.promiseId !== id)];
    diagnosis.step = Math.max(diagnosis.step, 6) as typeof diagnosis.step;
    this.store.saveDiagnosis(diagnosis);

    return { scripts, score, warnings: score.violations };
  }

  listScripts(id: string) {
    const { diagnosis } = this.diagnosis.findPromise(id);
    return diagnosis.scripts.filter((s) => s.promiseId === id);
  }
}
