import type { IndustryPack } from './types';
import dengXiu from './packs/deng-xiu.json';
import jiaoPei from './packs/jiao-pei.json';
import fangChan from './packs/fang-chan.json';

/**
 * 行业包注册表。
 *
 * "不限行业"靠的不是通用模型自由发挥，而是换包不改代码。
 * 新行业按 docs/industry-pack.md 的规范加一个 json，在这里注册即可。
 */
const PACKS: Record<string, IndustryPack> = {
  'deng-xiu': dengXiu as unknown as IndustryPack,
  'jiao-pei': jiaoPei as unknown as IndustryPack,
  'fang-chan': fangChan as unknown as IndustryPack,
};

export interface PackSummary {
  id: string;
  name: string;
  /** builtin 是随代码发布的；user 是用户自己建的，可改可删 */
  owner: 'builtin' | 'user';
  version: string;
  status: 'ready' | 'draft';
  riskCount: number;
  surveyCount: number;
}

const BUILTIN_IDS = new Set(Object.keys(PACKS));

export function isBuiltinPack(id: string): boolean {
  return BUILTIN_IDS.has(id);
}

/**
 * 运行期注册用户包。
 *
 * 单进程试用版：包按 id 全局可见（id 带随机后缀，撞不上），
 * 归属只在"我的包"列表和增删改里校验。多租户时要换成按 user 隔离的仓库。
 */
export function registerPack(pack: IndustryPack): void {
  PACKS[pack.id] = pack;
}

export function unregisterPack(id: string): void {
  if (BUILTIN_IDS.has(id)) return;
  delete PACKS[id];
}

export function listPacks(): PackSummary[] {
  return Object.values(PACKS).map((p) => ({
    id: p.id,
    name: p.name,
    owner: isBuiltinPack(p.id) ? ('builtin' as const) : ('user' as const),
    version: p.version,
    status: p.status,
    riskCount: p.risks.length,
    surveyCount: p.survey.length,
  }));
}

export function getPack(id: string): IndustryPack {
  const pack = PACKS[id];
  if (!pack) throw new Error(`行业包不存在：${id}`);
  return pack;
}

export function hasPack(id: string): boolean {
  return Boolean(PACKS[id]);
}

/**
 * 包校验：四个字段缺任一项就拒绝加载。
 * 少一层就退化成"总结痛点"，那是整个产品里最没有价值的部分。
 */
export function validatePack(pack: IndustryPack): string[] {
  const errors: string[] = [];
  if (!pack.id) errors.push('缺少 id');
  if (!pack.name) errors.push('缺少 name');
  if (!Array.isArray(pack.risks) || pack.risks.length === 0) errors.push('risks 为空');

  for (const risk of pack.risks ?? []) {
    // 嘴上说什么、表面理由可以短；真正担心和最坏结果必须写实，
    // 这两层一空，风险就退化成"总结痛点"，整个产品最没价值的部分
    const mins: Record<'say' | 'surface' | 'fear' | 'worst', number> = {
      say: 2,
      surface: 2,
      fear: 6,
      worst: 6,
    };
    for (const field of ['say', 'surface', 'fear', 'worst'] as const) {
      const value = String(risk[field] ?? '').trim();
      if (value.length < mins[field]) {
        errors.push(`风险 ${risk.id} 的 ${field} 缺失或过短（至少 ${mins[field]} 字）`);
      }
    }
    if (!risk.prior || typeof risk.prior.freq !== 'number' || typeof risk.prior.impact !== 'number') {
      errors.push(`风险 ${risk.id} 缺少 prior 权重`);
    }
  }

  if (!Array.isArray(pack.survey) || pack.survey.length < 4) {
    errors.push('问卷少于 4 题');
  }

  return errors;
}

/** 启动时自检，坏包直接暴露，不要带病上线 */
export function assertAllPacksValid(): void {
  for (const pack of Object.values(PACKS)) {
    const errors = validatePack(pack);
    if (errors.length) {
      throw new Error(`行业包 ${pack.id} 校验失败：${errors.join('；')}`);
    }
  }
}
