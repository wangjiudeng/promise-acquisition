/* 两端共用的接口客户端。
   手机和 PC 打的是同一套 API，只是看的字段不一样——所以类型也共用一份。 */

const BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE ?? '/api';

export type ContentType = '观点' | '案例' | '流程' | '答疑' | '筛选';
export type EvidenceType = '已成交' | '未成交' | '争议';

export interface PackQuestion {
  id: string;
  title: string;
  hint?: string;
  type: 'text' | 'choice';
  options?: string[];
  required?: boolean;
}

export interface Pack {
  id: string;
  name: string;
  version?: string;
  status: 'ready' | 'draft';
  survey?: PackQuestion[];
  contentTypes?: ContentType[];
  surveyCount?: number;
  riskCount?: number;
}

export interface Evidence {
  id: string;
  type: EvidenceType;
  speaker?: string;
  quote: string;
  riskId?: string;
}

export interface RuleViolation {
  rule: string;
  message: string;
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
  passed: boolean;
  productionReady: boolean;
}

export interface GateResult {
  verdict: 'passed' | 'degraded' | 'rejected';
  title: string;
  detail: string;
  action: 'to-content' | 'narrow-scope' | 'drop-or-validate';
}

export interface PromiseCard {
  id: string;
  riskId: string;
  result: string;
  acceptance: string;
  boundary: string;
  penalty: string;
  evidenceAnchor: string;
  score?: PromiseScore;
  gate?: GateResult;
}

export interface Risk {
  id: string;
  packRiskId: string;
  title: string;
  say: string;
  surface: string;
  fear: string;
  worst: string;
  status: 'hypothesis' | 'verified';
  freq: number;
  impact: number;
  score: number;
  evidence?: Evidence[];
}

export interface Script {
  id: string;
  promiseId: string;
  type: ContentType;
  hook: string;
  body: string;
  cta: string;
  needsData?: string;
}

export interface VideoJob {
  id: string;
  scriptId: string;
  entry: 'avatar' | 'real';
  provider: string;
  status: 'queued' | 'rendering' | 'done' | 'failed';
  progress: number;
  outputUrl?: string;
  coverUrl?: string;
  message?: string;
  createdAt: string;
}

export interface SignalItem {
  id: string;
  text: string;
  kind: string;
  valid: boolean;
  platform: string;
}

export interface SignalSummary {
  total: number;
  valid: number;
  invalid: number;
  byKind: Record<string, number>;
  amplify: boolean;
  advice: string;
  items?: SignalItem[];
}

export interface Diagnosis {
  id: string;
  packId: string;
  city: string;
  ticket: string;
  lead: string;
  step: number;
  answers: Record<string, string>;
  evidence: Evidence[];
  risks: Risk[];
  promises: PromiseCard[];
  scripts: Script[];
  pack: Pack;
}

export interface DiagnosisSummary {
  id: string;
  packId: string;
  packName: string;
  city: string;
  step: number;
  createdAt: string;
  verifiedRisks: number;
  promises: number;
  scripts: number;
  topRisk: string;
  promise: PromiseCard | null;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: init?.body ? { 'content-type': 'application/json', ...(init.headers ?? {}) } : init?.headers,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const body = data as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message.join('；') : body?.message;
    throw new Error(message || `请求失败（${res.status}）`);
  }
  return data as T;
}

export const api = {
  packs: () => req<Pack[]>('/packs'),

  diagnoses: () => req<DiagnosisSummary[]>('/diagnosis'),

  diagnosis: (id: string) => req<Diagnosis>(`/diagnosis/${id}`),

  createDiagnosis: (input: { industryId: string; city?: string; ticket?: string; lead?: string }) =>
    req<Diagnosis>('/diagnosis', { method: 'POST', body: JSON.stringify(input) }),

  survey: (id: string, answers: Record<string, string>) =>
    req<Diagnosis>(`/diagnosis/${id}/survey`, { method: 'POST', body: JSON.stringify({ answers }) }),

  evidence: (id: string, items: { type: EvidenceType; text: string; speaker?: string }[]) =>
    req<{ diagnosis: Diagnosis; added: Evidence[] }>(`/diagnosis/${id}/evidence`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  analyze: (id: string) => req<Diagnosis>(`/diagnosis/${id}/analyze`, { method: 'POST' }),

  risks: (id: string) => req<Risk[]>(`/diagnosis/${id}/risks`),

  promise: (id: string, riskId: string) =>
    req<PromiseCard>(`/diagnosis/${id}/promise`, { method: 'POST', body: JSON.stringify({ riskId }) }),

  patchPromise: (promiseId: string, patch: Partial<PromiseCard>) =>
    req<{ promise: PromiseCard }>(`/promises/${promiseId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  gate: (promiseId: string, answers: { contract: string; penalty: string; count: string }) =>
    req<{ promise: PromiseCard; gate: GateResult }>(`/promises/${promiseId}/gate`, {
      method: 'POST',
      body: JSON.stringify(answers),
    }),

  generateScripts: (promiseId: string) =>
    req<{ scripts: Script[]; score: PromiseScore; warnings: RuleViolation[] }>(
      `/promises/${promiseId}/scripts`,
      { method: 'POST' },
    ),

  scripts: (promiseId: string) => req<Script[]>(`/promises/${promiseId}/scripts`),

  createVideo: (input: {
    scriptId: string;
    entry: 'avatar' | 'real';
    portraitId?: string;
    selfieId?: string;
  }) => req<VideoJob>('/videos', { method: 'POST', body: JSON.stringify(input) }),

  video: (id: string) => req<VideoJob>(`/videos/${id}`),

  signal: (input: { scriptId: string; text: string; platform?: string }) =>
    req<SignalItem>('/signals', { method: 'POST', body: JSON.stringify(input) }),

  signals: (scriptId?: string) =>
    req<SignalSummary>(`/signals/summary${scriptId ? `?scriptId=${scriptId}` : ''}`),

  seedDemo: () =>
    req<{ diagnosis: Diagnosis; promise: PromiseCard; scripts: Script[] }>('/demo/seed', {
      method: 'POST',
    }),
};
