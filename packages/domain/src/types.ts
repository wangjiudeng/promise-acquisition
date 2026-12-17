/** 内容类型：同一承诺的五个讲法 */
export type ContentType = '观点' | '案例' | '流程' | '答疑' | '筛选';

export const CONTENT_TYPES: ContentType[] = ['观点', '案例', '流程', '答疑', '筛选'];

/** 证据来源三类，缺任一类都会导致结论偏差 */
export type EvidenceType = '已成交' | '未成交' | '争议';

export const EVIDENCE_TYPES: EvidenceType[] = ['已成交', '未成交', '争议'];

/** 对话的四层拆解 */
export interface RiskLayers {
  /** 嘴上说什么 */
  say: string;
  /** 表面拒绝理由 */
  surface: string;
  /** 真正担心的损失 */
  fear: string;
  /** 脑子里最坏的结果 */
  worst: string;
}

export interface SurveyQuestion {
  id: string;
  title: string;
  hint?: string;
  type: 'text' | 'choice';
  options?: string[];
  required?: boolean;
}

export interface IndustryRisk extends RiskLayers {
  id: string;
  title: string;
  /** 先验权重，无证据时用于排序 */
  prior: { freq: number; impact: number };
}

export interface IndustryPack {
  id: string;
  name: string;
  version: string;
  status: 'ready' | 'draft';
  survey: SurveyQuestion[];
  risks: IndustryRisk[];
  contentTypes: ContentType[];
  promiseTemplates?: string[];
}

export interface Evidence {
  id: string;
  type: EvidenceType;
  speaker?: string;
  quote: string;
  riskId?: string;
}

export type RiskStatus = 'hypothesis' | 'verified';

export interface Risk extends RiskLayers {
  id: string;
  packRiskId: string;
  title: string;
  status: RiskStatus;
  evidenceIds: string[];
  /** 0-100，排序用 */
  score: number;
  freq: number;
  impact: number;
}

export interface PromiseCard {
  id: string;
  riskId: string;
  /** 承诺什么结果 */
  result: string;
  /** 客户拿什么验收 */
  acceptance: string;
  /** 什么情况下有效 */
  boundary: string;
  /** 没做到承担什么后果 */
  penalty: string;
  /** 证据锚点：案例/流程/数据/合同 */
  evidenceAnchor: string;
  /** 最近一次规则评分，由服务端算好一起返回 */
  score?: PromiseScore;
  /** 闸门结论 */
  gate?: GateResult;
}

export type RuleCode = 'R1' | 'R2' | 'R3' | 'R4';

export interface RuleViolation {
  rule: RuleCode;
  message: string;
  field: keyof PromiseCard;
}

export interface ScoreDimension {
  key: string;
  label: string;
  score: number;
  max: number;
}

export interface PromiseScore {
  total: number;
  dims: ScoreDimension[];
  violations: RuleViolation[];
  /** 硬规则全过才为 true */
  passed: boolean;
  /** 达到 70 分才允许进入内容生产 */
  productionReady: boolean;
}

export type GateContract = '敢，马上能加' | '要改一下才敢' | '不敢';
export type GateCount = '3 个以上' | '1 到 2 个' | '想不起来';

export interface GateAnswers {
  contract: GateContract;
  penalty: string;
  count: GateCount;
}

export type GateVerdict = 'passed' | 'degraded' | 'rejected';

export interface GateResult {
  verdict: GateVerdict;
  title: string;
  detail: string;
  /** 建议动作 */
  action: 'to-content' | 'narrow-scope' | 'drop-or-validate';
}

export interface Script {
  id: string;
  promiseId: string;
  type: ContentType;
  /** 前 3 秒钩子 */
  hook: string;
  body: string;
  cta: string;
  /** 缺真实数据时不允许发布 */
  needsData?: string;
}

export type VideoEntry = 'avatar' | 'real';

export type VideoJobStatus = 'queued' | 'rendering' | 'done' | 'failed';

export interface VideoJob {
  id: string;
  scriptId: string;
  entry: VideoEntry;
  provider: string;
  status: VideoJobStatus;
  /** 0-100 */
  progress: number;
  outputUrl?: string;
  coverUrl?: string;
  message?: string;
  createdAt: string;
}

export type SignalKind =
  | '问面积户型'
  | '问开工时间'
  | '问报价方式'
  | '问增项责任'
  | '要合同'
  | '无效'
  | '同行';

export interface SignalItem {
  id: string;
  scriptId: string;
  platform: string;
  text: string;
  valid: boolean;
  kind: SignalKind;
}

export interface SignalSummary {
  total: number;
  valid: number;
  invalid: number;
  byKind: Record<string, number>;
  /** 达到 3 条有效信号才允许放大 */
  amplify: boolean;
  advice: string;
}

export interface Diagnosis {
  id: string;
  packId: string;
  city: string;
  ticket: string;
  lead: string;
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  answers: Record<string, string>;
  evidence: Evidence[];
  risks: Risk[];
  promises: PromiseCard[];
  scripts: Script[];
  createdAt: string;
}
