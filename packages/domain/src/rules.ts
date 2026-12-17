import type {
  PromiseCard,
  PromiseScore,
  RuleViolation,
  ScoreDimension,
} from './types';

/**
 * 承诺校验规则引擎。
 *
 * 设计原则：四要素不靠提示词自觉，靠硬规则卡。任一条不过直接打回，
 * 不进入人工确认环节，也不允许生成内容。
 */

/** 无边界词：出现即说明这不是承诺，是表态 */
const VAGUE_WORDS = [
  '绝不',
  '保证',
  '绝对',
  '诚信',
  '良心',
  '放心',
  '满意为止',
  '负责到底',
  '不用操心',
  '妥妥',
  '百分之百',
  '100%',
];

/** 可量化的痕迹：数字 + 单位 */
const HAS_NUMBER = /[0-9０-９]|百分之/;
const HAS_UNIT = /(%|％|天|日|周|个月|月|年|元|万|项|个|次|米|平|小时|工作日)/;

/** 验收动作 */
const ACCEPT_ACTIONS = [
  '核对',
  '对照',
  '签字',
  '确认',
  '验收',
  '检查',
  '逐项',
  '清单',
  '报价单',
  '合同',
];

/** 验收的空话 */
const FAKE_ACCEPT = ['满意为准', '满意为止', '客户说了算', '感觉满意'];

/** 后果动作 */
const PENALTY_ACTIONS = ['承担', '赔偿', '扣除', '返工', '退款', '退还', '赔付', '减免', '免收'];

/** 后果的空话 */
const FAKE_PENALTY = ['负责到底', '一定解决', '绝不推卸'];

/** 证据锚点的空值 */
const EMPTY_ANCHOR = ['', '无', '暂无', '待提供', '待你提供', '待补充', '待定', '没有'];

function has(list: string[], text: string): boolean {
  return list.some((w) => text.includes(w));
}

function hitVague(text: string): string | null {
  return VAGUE_WORDS.find((w) => text.includes(w)) ?? null;
}

/**
 * 校验一张承诺卡，返回违规项。
 * 违规项非空即不允许生成内容。
 */
export function validatePromise(card: PromiseCard): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const result = card.result ?? '';
  const acceptance = card.acceptance ?? '';
  const penalty = card.penalty ?? '';
  const anchor = (card.evidenceAnchor ?? '').trim();

  // R1 可量化边界
  const vague = hitVague(result + acceptance + penalty);
  if (vague) {
    violations.push({
      rule: 'R1',
      field: 'result',
      message: `出现无边界词"${vague}"。"绝不增项"和"增项不超过 5%，超出部分公司承担"的区别不在好听，在有没有上限。`,
    });
  } else if (!(HAS_NUMBER.test(result) && HAS_UNIT.test(result))) {
    violations.push({
      rule: 'R1',
      field: 'result',
      message: '承诺结果里没有数字或时间。没有上限的承诺等于把风险留给客户。',
    });
  }

  // R2 验收标准
  if (!has(ACCEPT_ACTIONS, acceptance) || acceptance.trim().length < 8) {
    violations.push({
      rule: 'R2',
      field: 'acceptance',
      message: '验收标准写得太虚。要说清谁、在什么时点、拿什么核对，"客户满意为准"不算标准。',
    });
  } else if (has(FAKE_ACCEPT, acceptance)) {
    violations.push({
      rule: 'R2',
      field: 'acceptance',
      message: '验收标准落在"满意"上，无法执行，也没法举证。',
    });
  }

  // R3 违约后果
  if (!has(PENALTY_ACTIONS, penalty) || has(FAKE_PENALTY, penalty)) {
    violations.push({
      rule: 'R3',
      field: 'penalty',
      message: '没做到之后要付什么代价，必须能执行。"负责到底"不是后果，"超出部分从尾款扣除"才是。',
    });
  }

  // R4 证据锚点
  if (EMPTY_ANCHOR.includes(anchor) || anchor.length < 6) {
    violations.push({
      rule: 'R4',
      field: 'evidenceAnchor',
      message: '还没有证据锚点。案例、流程、数据、合同至少拿出一样，最好能互相印证。',
    });
  }

  return violations;
}

/**
 * 打分。硬规则全过才有 passed=true；总分 70 以上才算能上生产线。
 */
export function scorePromise(card: PromiseCard): PromiseScore {
  const violations = validatePromise(card);
  const passed = violations.length === 0;

  const text = [card.result, card.acceptance, card.boundary, card.penalty, card.evidenceAnchor]
    .join(' ')
    .trim();

  const rulesHit = new Set(violations.map((v) => v.rule));

  // 可验证 30：三条硬规则各占一部分
  const verifiable =
    (rulesHit.has('R1') ? 0 : 12) +
    (rulesHit.has('R2') ? 0 : 10) +
    (rulesHit.has('R3') ? 0 : 8);

  // 差异化 25：写具体、无套话、有数字
  const differentiation =
    (text.length > 40 ? 8 : 3) +
    (HAS_NUMBER.test(text) ? 9 : 0) +
    (hitVague(text) ? 0 : 8);

  // 可执行 25：有后果、有证据、有边界
  const executable =
    (rulesHit.has('R3') ? 0 : 10) +
    (rulesHit.has('R4') ? 0 : 10) +
    ((card.boundary ?? '').trim().length > 10 ? 5 : 0);

  // 可感知 20：说的是客户能听懂的话
  const perceivable =
    (/[你您]/.test(text) ? 6 : 0) +
    (HAS_NUMBER.test(text) ? 7 : 0) +
    (text.length > 0 && text.length < 160 ? 7 : 2);

  const dims: ScoreDimension[] = [
    { key: 'verifiable', label: '可验证', score: Math.min(30, verifiable), max: 30 },
    { key: 'differentiation', label: '差异化', score: Math.min(25, differentiation), max: 25 },
    { key: 'executable', label: '可执行', score: Math.min(25, executable), max: 25 },
    { key: 'perceivable', label: '可感知', score: Math.min(20, perceivable), max: 20 },
  ];

  const total = dims.reduce((sum, d) => sum + d.score, 0);

  return {
    total,
    dims,
    violations,
    passed,
    productionReady: passed && total >= 70,
  };
}

/**
 * 兑现闸门的判定。第三题是照妖镜：举不出走掉的客户，
 * 说明这条恐惧是老板推测的，不是客户表达的。
 */
export function judgeGate(answers: {
  contract: string;
  penalty: string;
  count: string;
}): {
  verdict: 'passed' | 'degraded' | 'rejected';
  title: string;
  detail: string;
  action: 'to-content' | 'narrow-scope' | 'drop-or-validate';
} {
  if (answers.count === '想不起来') {
    return {
      verdict: 'rejected',
      title: '这条先放下',
      detail:
        '你举不出因为这件事走掉的客户，说明这个恐惧是你推测的，不是客户表达的。硬做成内容，评论区只会有人说讲得真好，不会有人问价格。',
      action: 'drop-or-validate',
    };
  }

  if (answers.contract !== '敢，马上能加') {
    return {
      verdict: 'degraded',
      title: '降级处理',
      detail:
        '"要改一下才敢"通常是范围太大。把"全屋零增项"缩成"水电工程零增项"，先承诺你能兑现的那一格。承诺小一点没关系，兑现不了才是灾难。',
      action: 'narrow-scope',
    };
  }

  if (answers.penalty === '还没想过') {
    return {
      verdict: 'degraded',
      title: '后果还没定',
      detail:
        '你敢写进合同，但说不出赔多少。承诺的力度全在后果上，补上一个具体数字再进内容生产。',
      action: 'narrow-scope',
    };
  }

  return {
    verdict: 'passed',
    title: '这条成立',
    detail:
      '你敢写进合同，也说得出因为这件事走掉的客户。可以拿去做内容了。证据记得补，最好拿三份同户型对照。',
    action: 'to-content',
  };
}
