import { Injectable } from '@nestjs/common';
import { ContentService } from '../content/content.service';
import { DiagnosisService } from '../diagnosis/diagnosis.service';

/**
 * 一键造一条走完全程的诊断。
 *
 * PC 工作台的尴尬在于：它管的是一批，可库里一条都没有。
 * 这个接口不是为了好看，是为了让人三秒内看到"批量"长什么样。
 */
@Injectable()
export class DemoService {
  constructor(
    private readonly diagnosis: DiagnosisService,
    private readonly content: ContentService,
  ) {}

  async seed() {
    const d = this.diagnosis.create({
      industryId: 'deng-xiu',
      city: '合肥',
      ticket: '15-25 万',
      lead: '抖音',
    });

    this.diagnosis.submitSurvey(d.id, {
      q1: '客户总说再看看、回去和家里比比价、先问问老婆',
      q2: '量房到报价',
      q3: '签合同前一晚',
      q4: '说我们量房仔细、报价单一项一项写得清楚',
      q5: '结算多出好几项，客户觉得被算计',
      q6: '不敢承诺一口价，怕自己兜不住',
    });

    this.diagnosis.submitEvidence(d.id, [
      {
        type: '未成交',
        speaker: '客户',
        text: '你们这个报价八万，到时候结算会不会又变成十几万？我最怕这个增项。',
      },
      {
        type: '未成交',
        speaker: '客户',
        text: '上次找的队就是这么加钱的，预算超了一半，我这次真不敢签。',
      },
      {
        type: '已成交',
        speaker: '客户',
        text: '我选你们就是因为报价单一项一项写着，看着心里有底。',
      },
      {
        type: '争议',
        speaker: '客户',
        text: '合同上没写增项怎么算，现在你们说这是必须加的，我不认。',
      },
    ]);

    const analyzed = await this.diagnosis.analyze(d.id);
    const risk =
      analyzed.risks.find((r) => r.status === 'verified') ?? analyzed.risks[0];

    const promise = await this.diagnosis.createPromise(d.id, risk.id);
    this.content.updatePromise(promise.id, {
      evidenceAnchor: '去年 37 户里 34 户结算没超过 5%，报价单随时可以拿给你看',
    });
    this.content.gate(promise.id, {
      contract: '敢，马上能加',
      penalty: '超出 5% 的部分从尾款扣',
      count: '3 个以上',
    });
    const { scripts } = await this.content.generateScripts(promise.id);

    return { diagnosis: this.diagnosis.get(d.id), promise, scripts };
  }
}
