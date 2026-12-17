import type { PromiseCard } from '@pa/domain';

/**
 * 已校准的承诺卡：只放"确实有人敢兑现"的版本，不放进来的走通用句式。
 *
 * 房产中介这一组和前两套的差别：使用者不是老板，是销售/中介本人。
 * 所以他承诺的不是"公司不加钱"，而是"我自己能兜住的那一部分"——
 * 佣金是他可支配的赔付池，带看时间、进度同步、清单交付是他可控的东西。
 * 写"公司保证"的承诺，他一句都不敢说出去，产品就废了。
 */
export type PromiseDraft = Omit<PromiseCard, 'id' | 'score' | 'gate'>;

const P: Record<string, PromiseDraft> = {
  'deng-xiu:budget-runaway': {
    riskId: '',
    result: '签约后施工增项不超过合同金额的 5%',
    acceptance: '开工前给你一份逐项报价单，每项写明品牌、型号、数量、单价；每一个增项必须你签字确认才施工',
    boundary: '仅限你没有主动变更需求、没有新增项目；水电改造按实测结算，但不超过报价的 10%',
    penalty: '超出 5% 的部分由公司承担，直接从尾款扣除',
    evidenceAnchor: '待提供',
  },

  'fang-chan:hide-defect': {
    riskId: '',
    result: '带看当场告诉你这套房的 3 处硬伤（漏水点、噪音源、产权是否干净）；漏说一处，佣金少收 2000 元',
    acceptance:
      '带看后我给你一张逐项核对清单，每项写明依据：物业维修记录、产调、同层邻居口述。你照着清单自己再核一遍，签字确认收到',
    boundary:
      '只限我查得到的：产调、物业记录、同层邻居。凶宅、法拍历史这类我查不到，我会当面说"我查不到"，不含在这条里',
    penalty: '漏说一处，佣金直接减免 2000 元，从服务费里扣，不用你开口要',
    evidenceAnchor: '待提供',
  },

  'fang-chan:price-trick': {
    riskId: '',
    result: '我报给你的就是业主的委托价，差价超过 5000 元的，双倍退给你',
    acceptance:
      '谈价时我当着你的面给业主打电话开免提；成交后把业主签的委托价单复印一份给你，你对着数字核对',
    boundary:
      '只限我独家或有书面委托的房源。几家中介同时在卖的，业主可能对不同人报不同价，这种情况我提前告诉你，并把这套房从这条承诺里划出去',
    penalty: '差价超过 5000 元的，双倍退还，从我的佣金里扣',
    evidenceAnchor: '待提供',
  },

  'fang-chan:fee-hidden': {
    riskId: '',
    result: '服务费在签约前一次报清，最多 3 项；签约后新增任何一项收费，都由我自己承担',
    acceptance:
      '签约前给你一张收费清单，逐项写明金额和收款方，和合同钉在一起；清单外的钱你不用付，付了我退你',
    boundary: '税费、评估费、银行收取的部分按国家规定实报实销，我单列出来，不算在服务费里',
    penalty: '清单外多收一分，这笔钱全额退你，另外我自己承担',
    evidenceAnchor: '待提供',
  },

  'fang-chan:vanish-after-deal': {
    riskId: '',
    result: '签约到交房全程我一个人对接，你找我超过 24 小时没回复，服务费按 200 元/天减免',
    acceptance:
      '签约当天给你一张流程表，写明网签、贷款面签、过户、交房各节点的日期和负责人；每完成一步我发你一条进度，你核对后回我一句',
    boundary:
      '银行审批、房管局排期的等待时间我控制不了，这段我只保证每个工作日同步一次进度，不保证提前',
    penalty: '超过 24 小时没回你，服务费按 200 元/天减免，直到你收到回复',
    evidenceAnchor: '待提供',
  },

  'fang-chan:push-wrong-house': {
    riskId: '',
    result: '第一次带看前先给你 3 套以内的对比表；只有 2 套符合你条件时，我不凑第 3 套',
    acceptance:
      '对比表上每套写明挂牌价、同户型近半年成交价、税费估算；你看完自己核对后划掉不要的，我只按你留下的带看',
    boundary: '成交价来自网签公开数据，滞后 1 到 2 个月；挂牌价是业主当前报价，谈不谈得下来我提前说清',
    penalty: '如果我第一套带你看的就是你划掉的房子，这次带看车费由我承担，另送你一次免费陪看',
    evidenceAnchor: '待提供',
  },

  'fang-chan:deposit-eaten': {
    riskId: '',
    result: '退租前 7 天，我陪你和业主逐项验收并当场算清押金；该退没退的，我免费帮你追到有结果',
    acceptance:
      '退租当天给你一张验收清单，逐项对照入住时的照片和合同附件，你和业主各签一份，金额当场写清',
    boundary: '只限我经手签约的租约。你自己私下和业主续的约、或提前退租违约的，我只能帮你沟通，不保证结果',
    penalty: '该退的押金我没帮你算清，中介费按 50% 退还',
    evidenceAnchor: '待提供',
  },
};

export function promiseFor(packId: string, packRiskId: string): PromiseDraft | null {
  return P[`${packId}:${packRiskId}`] ?? null;
}
