import type { ContentType } from './types';

/**
 * 发布包：一条脚本 → 每个平台各自一份能直接粘贴的文案。
 *
 * 为什么不"一键全平台发布"：
 * 平台没有开放接口给个人开发者（小红书明确禁止站外导流，抖音房产要求机构资质），
 * 自动发布要么违规、要么要资质、要么靠模拟点击把号玩死。
 * 所以做到"复制就走"为止——剩下的粘贴动作是他自己的，也是一分钟的事。
 *
 * 每个平台的差别不在语气，在长度和红线：
 * 抖音标题能吃 30 字、话题要多；小红书标题 20 字就够，多了被截；
 * 视频号转的是朋友圈，标题短、不带话题也能发；快手更口语、更本地。
 */

export type Platform = 'douyin' | 'xiaohongshu' | 'shipinhao' | 'kuaishou';

export interface PlatformSpec {
  key: Platform;
  name: string;
  /** 标题上限（按平台实际显示截断点） */
  titleMax: number;
  /** 话题数量 */
  tags: number;
  /** 正文建议字数 */
  bodyHint: string;
  /** 这个平台的红线，发之前必须看一眼 */
  warnings: string[];
}

export const PLATFORMS: PlatformSpec[] = [
  {
    key: 'douyin',
    name: '抖音',
    titleMax: 30,
    tags: 5,
    bodyHint: '60–120 字，前两句把结论说完',
    warnings: [
      '房产属受限类目：个人号发房源容易被限流，尽量用公司备案下的员工号',
      '不要留微信、手机号、二维码，会被判站外导流',
      '发布时挂城市/片区定位，同城流量比全国流量值钱',
    ],
  },
  {
    key: 'xiaohongshu',
    name: '小红书',
    titleMax: 20,
    tags: 6,
    bodyHint: '150–300 字，分点写，最后留一个问题',
    warnings: [
      '站外导流是红线：正文、评论、私信里出现微信/手机号都可能封号',
      '想留资只能用企业专业号的私信工具（需要开聚光）',
      '标题超过 20 字会被截断，把关键词放前面',
    ],
  },
  {
    key: 'shipinhao',
    name: '视频号',
    titleMax: 16,
    tags: 3,
    bodyHint: '40–80 字，写给会转发到群里的人看',
    warnings: ['视频号的传播靠转发，文案要让朋友敢转到业主群', '话题不用堆，2–3 个够了'],
  },
  {
    key: 'kuaishou',
    name: '快手',
    titleMax: 24,
    tags: 4,
    bodyHint: '50–100 字，说人话，别书面',
    warnings: ['老铁文化，标题别端着', '同样禁止留联系方式，用评论区承接'],
  },
];

export function getPlatform(key: Platform): PlatformSpec {
  const spec = PLATFORMS.find((p) => p.key === key);
  if (!spec) throw new Error(`不认识的平台：${key}`);
  return spec;
}

export interface PublishKit {
  platform: Platform;
  platformName: string;
  /** 该平台标题能放多少字，用来在界面上显示"x/上限" */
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
  /** 原文里出现了联系方式，已被替换 */
  sanitized: boolean;
}

export interface BuildKitInput {
  platform: Platform;
  city: string;
  packId: string;
  riskTitle: string;
  type: ContentType;
  hook: string;
  body: string;
  cta: string;
  promiseResult: string;
}

/** 各行业的话题池。行业包换掉的时候，这里跟着换一行。 */
const PACK_TAGS: Record<string, string[]> = {
  'fang-chan': ['二手房', '买房避坑', '中介', '看房', '税费', '学区房'],
  'deng-xiu': ['装修', '装修避坑', '增项', '报价单', '半包全包', '装修预算'],
  'jiao-pei': ['选班', '试听', '家长', '提分', '作业', '升学'],
};

const CONTACT_PATTERN =
  /((加|扫|私)\s*(微信|v信|vx|VX|微)|微信)\s*[:：]?\s*[\w-]*|手机号?\s*[:：]?\s*1[3-9]\d{9}|电话\s*[:：]?\s*1[3-9]\d{9}/g;

/** 把联系方式换掉：平台判导流不看意图，只看有没有那串字符 */
function stripContact(text: string): { text: string; hit: boolean } {
  let hit = false;
  const out = text.replace(CONTACT_PATTERN, () => {
    hit = true;
    return '评论区';
  });
  return { text: out, hit };
}

/** 按字数截断，尽量断在标点后面，不要在数字中间切 */
export function fit(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastPunct = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf('。'), cut.lastIndexOf('：'), cut.lastIndexOf(' '));
  if (lastPunct >= max * 0.6) return cut.slice(0, lastPunct);
  // 断不开就留一个省略号，别让人看见半个词
  return `${cut.slice(0, max - 1)}…`;
}

/** 第一句：标题、封面文案都从这句里取 */
function firstSentence(text: string): string {
  const m = text.match(/^[^。！？!?]+[。！？!?]?/);
  return (m?.[0] ?? text).replace(/[。！？!?]$/, '').trim();
}

export function buildKit(input: BuildKitInput): PublishKit {
  const spec = getPlatform(input.platform);
  const hook = stripContact(input.hook).text.trim();
  const body = stripContact(input.body).text.trim();
  const cta = stripContact(input.cta).text.trim();
  const sanitized = [input.hook, input.body, input.cta].some((t) => stripContact(t).hit);

  const core = firstSentence(body);
  const hookFit = fit(hook, spec.titleMax);
  const lead = core.replace(/^第[一二三四]句[：:、]\s*/, '');
  const cityTitle = fit(
    `${input.city}${input.type === '观点' ? '买房' : input.riskTitle}：${lead}`,
    spec.titleMax,
  );

  const altTitles = [cityTitle, fit(`${input.type}：${core}`, spec.titleMax)].filter(
    (t, i, arr) => t.length > 0 && t !== hookFit && arr.indexOf(t) === i,
  );

  const bodyText = composeBody(spec.key, { hook, body, cta, promiseResult: input.promiseResult });

  const tags = buildTags(input, spec.tags);

  const firstComment =
    spec.key === 'xiaohongshu'
      ? `补一句：想让我先看哪套，评论里说小区名，我按顺序回。`
      : spec.key === 'shipinhao'
        ? `转给正在看房的朋友，他少踩一个坑。`
        : `先在这儿问，别私信——私信我常漏看，评论区一条条回。`;

  return {
    platform: spec.key,
    platformName: spec.name,
    titleMax: spec.titleMax,
    title: hookFit,
    altTitles: altTitles.slice(0, 3),
    body: bodyText,
    hashtags: tags,
    location: input.city,
    firstComment,
    coverText: fit(input.type === '观点' ? hook : COVER_LINE[input.type], 10),
    bodyHint: spec.bodyHint,
    checklist: checklistFor(spec.key, input.city),
    warnings: spec.warnings,
    sanitized,
  };
}

/** 非观点类的封面字：一句话说清这条是什么，别让封面承担标题的活 */
const COVER_LINE: Record<string, string> = {
  案例: '这一单，我差点栽在这',
  流程: '看房前先查这 3 项',
  答疑: '这个问题，我说实话',
  筛选: '这种房我不带你去看',
  观点: '',
};

function composeBody(
  platform: Platform,
  parts: { hook: string; body: string; cta: string; promiseResult: string },
): string {
  const { hook, body, cta, promiseResult } = parts;

  if (platform === 'xiaohongshu') {
    // 笔记体：结论先行 → 分点 → 反问。读者是在"收藏"，不是在"看广告"
    const lines = body
      .split(/[。；;]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4)
      .slice(0, 4);
    const points = lines.map((s, i) => `${i + 1}️⃣ ${s}`).join('\n');
    return `${hook}\n\n${points}\n\n我答应客户的那条是：${promiseResult}\n\n${cta}`;
  }

  if (platform === 'shipinhao') {
    // 转发的场景：朋友要能一句话说清"为什么转给你"
    const two = body
      .split(/[。；;]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4)
      .slice(0, 2)
      .join('；');
    return `${hook}\n\n${two}。\n\n我答应客户的：${promiseResult}\n\n${cta}`;
  }

  if (platform === 'kuaishou') {
    return `${hook}\n\n${body}\n\n${cta}`;
  }

  return `${hook}\n\n${body}\n\n${cta}`;
}

function buildTags(input: BuildKitInput, count: number): string[] {
  const base = PACK_TAGS[input.packId] ?? ['实话', '避坑', '经验'];
  const pool = [`${input.city}${base[0]}`, base[1], base[2], `${input.city}`, base[3], base[4], base[5]].filter(
    (t): t is string => Boolean(t),
  );
  return Array.from(new Set(pool))
    .slice(0, count)
    .map((t) => `#${t.replace(/\s/g, '')}`);
}

function checklistFor(platform: Platform, city: string): string[] {
  const common = ['确认文案里没有微信、手机号、二维码', `定位挂到${city}的具体片区`, '自己先在评论区留第一条'];
  if (platform === 'douyin') return ['标题从下面三条里挑一条，别自己改关键词', ...common, '发布后 30 分钟内有评论就回，回复率影响下一波推荐'];
  if (platform === 'xiaohongshu') return ['封面用大字，6–10 个字说清结论', ...common, '正文别放联系方式，想留资用企业号私信工具'];
  if (platform === 'shipinhao') return ['标题短一点，方便别人转发时不用改', ...common];
  return ['开头第一句就把事说破，别铺垫', ...common];
}
