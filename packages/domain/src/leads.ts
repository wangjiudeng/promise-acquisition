/**
 * 线索台账：从"有人问"到"成交"的那一段。
 *
 * 为什么单独一张表，而不是并进 signals：
 * 信号回答"这条内容有没有人接话"，线索回答"接话的人最后成没成"。
 * 前者决定这条内容要不要加量，后者决定这个人要不要继续做这行生意。
 * 混在一起，就会变成只统计播放量的那种虚荣指标。
 */

export const LEAD_STAGES = ['咨询', '留资', '加微', '带看', '成交', '流失'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export interface Lead {
  id: string;
  /** 从哪条脚本来的，可以是空：老客户转介绍也算线索 */
  scriptId?: string;
  /** 客户问的原话 */
  question: string;
  stage: LeadStage;
  /** 抖音 / 小红书 / 视频号 / 朋友介绍 */
  source?: string;
  /** 备注：预算、片区、什么时候约看 */
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/** 下一格：让"推进"是一个动作，而不是一次复盘 */
export function nextStage(stage: LeadStage): LeadStage {
  const i = LEAD_STAGES.indexOf(stage);
  return LEAD_STAGES[Math.min(i + 1, LEAD_STAGES.length - 2)] as LeadStage;
}

export interface LeadSummary {
  total: number;
  byStage: Record<LeadStage, number>;
  /** 留资 ÷ 咨询，问具体房源/税费的比例 */
  contactRate: number;
  /** 带看 ÷ 留资 */
  visitRate: number;
  /** 成交 ÷ 带看 */
  dealRate: number;
  byScript: Array<{ scriptId: string; total: number; visits: number; deals: number }>;
  advice: string;
}

const rate = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function summarizeLeads(leads: Lead[]): LeadSummary {
  const byStage = Object.fromEntries(LEAD_STAGES.map((s) => [s, 0])) as Record<LeadStage, number>;
  const perScript = new Map<string, { total: number; visits: number; deals: number }>();

  for (const lead of leads) {
    byStage[lead.stage] += 1;
    if (!lead.scriptId) continue;
    const cur = perScript.get(lead.scriptId) ?? { total: 0, visits: 0, deals: 0 };
    cur.total += 1;
    if (lead.stage === '带看' || lead.stage === '成交') cur.visits += 1;
    if (lead.stage === '成交') cur.deals += 1;
    perScript.set(lead.scriptId, cur);
  }

  const total = leads.length;
  const asked = byStage['咨询'] + byStage['留资'] + byStage['加微'] + byStage['带看'] + byStage['成交'];
  const contacted = byStage['留资'] + byStage['加微'] + byStage['带看'] + byStage['成交'];
  const visited = byStage['带看'] + byStage['成交'];
  const dealt = byStage['成交'];

  return {
    total,
    byStage,
    contactRate: rate(contacted, asked),
    visitRate: rate(visited, contacted),
    dealRate: rate(dealt, visited),
    byScript: Array.from(perScript.entries())
      .map(([scriptId, v]) => ({ scriptId, ...v }))
      .sort((a, b) => b.deals - a.deals || b.visits - a.visits || b.total - a.total),
    advice: advise({ total, byStage, visitRate: rate(visited, contacted), dealRate: rate(dealt, visited) }),
  };
}

function advise(input: {
  total: number;
  byStage: Record<LeadStage, number>;
  visitRate: number;
  dealRate: number;
}): string {
  const { total, byStage } = input;

  if (total === 0) {
    return '还没有线索。先在"信号"里把评论回填起来——有人问具体房源、税费，再记一条到这里。';
  }
  if (byStage['成交'] > 0 && byStage['带看'] + byStage['成交'] >= 3 && input.visitRate >= 34) {
    return '带看到成交这一段是通的。现在最该做的是把带来成交的那条内容换个开头重拍，而不是开发新题材。';
  }
  if (byStage['带看'] + byStage['成交'] === 0 && byStage['留资'] + byStage['加微'] >= 3) {
    return '有人在问，但一个都没约出来。问题不在内容，在约看那一句话——下次直接给两个时间、两个小区，别问"要不要看看"。';
  }
  if (byStage['留资'] + byStage['加微'] === 0 && byStage['咨询'] >= 5) {
    return '问的人不少，但都是随口一问。内容里缺一个具体的下一步：让他在评论区打小区名，你才好接。';
  }
  if (byStage['带看'] >= 3 && byStage['成交'] === 0) {
    return '带看了但没成，回去翻承诺卡：客户最后卡在哪一条，是不是你承诺的东西没做到，或者根本没提。';
  }
  return '线索还少，先别下结论。把每条都记全来源和问的问题，凑到 10 条再回头看转化率。';
}
