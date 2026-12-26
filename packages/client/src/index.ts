/* 两端共用的接口客户端。
   手机和 PC 打的是同一套 API，只是看的字段不一样——所以类型也共用一份。 */

const BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE ?? '/api';

/* ---------------- 身份 ---------------- */

const USER_KEY = 'pa_user';
let cachedUser = '';

export function getUserId(): string {
  return cachedUser;
}

export function setUserId(id: string) {
  cachedUser = id;
  try {
    localStorage.setItem(USER_KEY, id);
  } catch {
    /* 隐私模式下存不了，就当这次会话有效 */
  }
}

export function clearUser() {
  cachedUser = '';
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}

/** 打开页面时调一次，把上次的登录状态捞回来 */
export function restoreUser(): string {
  try {
    cachedUser = localStorage.getItem(USER_KEY) ?? '';
  } catch {
    cachedUser = '';
  }
  return cachedUser;
}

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

export interface PackRisk {
  id: string;
  title: string;
  say: string;
  surface: string;
  fear: string;
  worst: string;
  prior: { freq: number; impact: number };
}

export interface Pack {
  id: string;
  name: string;
  version?: string;
  status: 'ready' | 'draft';
  owner?: 'builtin' | 'user';
  survey?: PackQuestion[];
  risks?: PackRisk[];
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

export type LeadStage = '咨询' | '留资' | '加微' | '带看' | '成交' | '流失';

export interface Lead {
  id: string;
  scriptId?: string;
  question: string;
  stage: LeadStage;
  source?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadSummary {
  total: number;
  byStage: Record<LeadStage, number>;
  contactRate: number;
  visitRate: number;
  dealRate: number;
  byScript: Array<{ scriptId: string; total: number; visits: number; deals: number }>;
  advice: string;
}

export type Platform = 'douyin' | 'xiaohongshu' | 'shipinhao' | 'kuaishou';

export interface PublishKit {
  platform: Platform;
  platformName: string;
  titleMax: number;
  title: string;
  altTitles: string[];
  body: string;
  hashtags: string[];
  location: string;
  firstComment: string;
  coverText: string;
  bodyHint: string;
  checklist: string[];
  warnings: string[];
  sanitized: boolean;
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
  const headers: Record<string, string> = { ...((init?.headers as Record<string, string>) ?? {}) };
  if (init?.body) headers['content-type'] = 'application/json';
  if (cachedUser) headers['x-pa-user'] = cachedUser;

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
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
    if (res.status === 401 && path !== '/auth/login') {
      clearUser();
      throw new Error(message || '登录失效了，重新输入邀请码');
    }
    throw new Error(message || `请求失败（${res.status}）`);
  }
  return data as T;
}

export interface Session {
  id: string;
  name: string;
}

export const api = {
  /** 邀请码换一个身份。同一台设备再进就不用重复输了 */
  login: async (code: string, name?: string) => {
    const session = await req<Session>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ code, name }),
    });
    setUserId(session.id);
    return session;
  },

  me: () => req<Session>('/auth/me'),

  health: () => req<{ ok: boolean; users: number }>('/health'),

  packs: () => req<Pack[]>('/packs'),

  pack: (id: string) => req<Pack>(`/packs/${id}`),

  /** 让 AI 按行业名起草一套包，只返回草稿不落库 */
  generatePack: (input: { industry: string; scene?: string }) =>
    req<Pack>('/packs/generate', { method: 'POST', body: JSON.stringify(input) }),

  createPack: (pack: Pack) => req<Pack>('/packs', { method: 'POST', body: JSON.stringify(pack) }),

  updatePack: (id: string, patch: Partial<Pack>) =>
    req<Pack>(`/packs/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  removePack: (id: string) => req<{ ok: true }>(`/packs/${id}`, { method: 'DELETE' }),

  copyPack: (id: string) => req<Pack>(`/packs/${id}/copy`, { method: 'POST' }),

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

  publishKit: (scriptId: string, platforms?: Platform[]) =>
    req<{ scriptId: string; kits: PublishKit[] }>('/publish/kit', {
      method: 'POST',
      body: JSON.stringify({ scriptId, platforms }),
    }),

  leads: () => req<Lead[]>('/leads'),

  leadsSummary: () => req<LeadSummary>('/leads/summary'),

  createLead: (input: {
    scriptId?: string;
    question: string;
    stage?: LeadStage;
    source?: string;
    note?: string;
  }) => req<Lead>('/leads', { method: 'POST', body: JSON.stringify(input) }),

  updateLead: (id: string, patch: { stage?: LeadStage; question?: string; note?: string }) =>
    req<Lead>(`/leads/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  removeLead: (id: string) => req<{ ok: boolean }>(`/leads/${id}`, { method: 'DELETE' }),

  signals: (scriptId?: string) =>
    req<SignalSummary>(`/signals/summary${scriptId ? `?scriptId=${scriptId}` : ''}`),

  seedDemo: () =>
    req<{ diagnosis: Diagnosis; promise: PromiseCard; scripts: Script[] }>('/demo/seed', {
      method: 'POST',
    }),
};
