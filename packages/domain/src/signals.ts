import type { SignalItem, SignalKind, SignalSummary } from './types';

/**
 * 客源信号判定。
 *
 * 老板的本能是把播放量当成功。这里把"什么算咨询"写死：
 * 问面积、问工期、问报价、问增项责任、要合同才算；点赞关注不算。
 */

/** 同行：先排除，因为他也问价格 */
const PEER = /同行|我也是做|交流一下|渠道合作|加个微信聊|互相学习/;

/** 真问题：每一条都是"准备掏钱前的最后确认" */
const QUESTIONS: { kind: SignalKind; re: RegExp }[] = [
  { kind: '问增项责任', re: /增项|加钱|超支|谁负责|算不算|额外收/ },
  { kind: '问报价方式', re: /报价|多少钱|价格表|单价|怎么算|预算多少/ },
  { kind: '问开工时间', re: /开工|什么时候能|工期|排期|多久能|下个月/ },
  { kind: '问面积户型', re: /户型|几室|面积|\d+\s*平|平米|三居|两居/ },
  { kind: '要合同', re: /合同|条款|协议/ },
];

/** 只有认同，没有下一步 */
const EMPTY_PRAISE = /讲得真好|说得对|关注了|学习了|求资料|收藏了|涨知识|有道理/;

export function classifySignal(text: string): { valid: boolean; kind: SignalKind } {
  const t = (text ?? '').trim();
  if (!t) return { valid: false, kind: '无效' };
  if (PEER.test(t)) return { valid: false, kind: '同行' };
  for (const q of QUESTIONS) {
    if (q.re.test(t)) return { valid: true, kind: q.kind };
  }
  if (EMPTY_PRAISE.test(t)) return { valid: false, kind: '无效' };
  return { valid: false, kind: '无效' };
}

export function summarizeSignals(items: SignalItem[]): SignalSummary {
  const valid = items.filter((i) => i.valid);
  const byKind: Record<string, number> = {};
  for (const i of valid) byKind[i.kind] = (byKind[i.kind] ?? 0) + 1;

  const amplify = valid.length >= 3;

  let advice: string;
  if (items.length === 0) {
    advice = '还没有回填任何咨询原话。没有这一屏，前面全是主观判断。';
  } else if (amplify) {
    advice = `已有 ${valid.length} 条有效信号，可以进入放大：上数字人、上矩阵，把同一条承诺批量复制。`;
  } else if (valid.length > 0) {
    advice = `只有 ${valid.length} 条有效信号，还差 ${3 - valid.length} 条。先别放大，再发同一条承诺下的另一类内容。`;
  } else {
    advice = '零有效信号。不要换文案，回第 4 步换承诺——说明这条理由还没成立。';
  }

  return {
    total: items.length,
    valid: valid.length,
    invalid: items.length - valid.length,
    byKind,
    amplify,
    advice,
  };
}
