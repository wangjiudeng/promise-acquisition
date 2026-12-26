import type { Evidence, IndustryPack, PromiseCard, Risk, Script } from '@pa/domain';

export const LLM_PROVIDER = 'LLM_PROVIDER';

/** 脚本草稿：id 与所属承诺由 service 统一分配，模型只负责内容 */
export type ScriptDraft = Omit<Script, 'id' | 'promiseId'>;

export interface AnalyzeInput {
  pack: IndustryPack;
  answers: Record<string, string>;
  evidence: Evidence[];
  risks: Risk[];
}

export interface PromiseInput {
  pack: IndustryPack;
  risk: Risk;
  evidence: Evidence[];
}

export interface ScriptInput {
  pack: IndustryPack;
  risk: Risk;
  promise: PromiseCard;
}

/**
 * 模型能力接口。
 *
 * 首版只有 MockLlmProvider，负责把流程跑通、把数据形状定死。
 * 接真实模型时新增一个实现，在 app.module 里换掉 provide 即可，
 * service 和 controller 一行都不用改。
 */
export interface PackInput {
  /** 行业名，例如"口腔""宠物殡葬""二手车" */
  industry: string;
  /** 用户补一句"卖什么、卖给谁"，越具体越好 */
  scene?: string;
}

export interface LlmProvider {
  readonly name: string;
  /** 给一个新行业起草整套包：风险候选 + 问卷。结构由代码锁死，模型只填内容 */
  generatePack(input: PackInput): Promise<IndustryPack>;
  analyze(input: AnalyzeInput): Promise<Risk[]>;
  buildPromise(input: PromiseInput): Promise<PromiseCard>;
  buildScripts(input: ScriptInput): Promise<ScriptDraft[]>;
}
