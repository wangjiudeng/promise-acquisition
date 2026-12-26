import type { IndustryPack, IndustryRisk, SurveyQuestion } from '@pa/domain';

/**
 * 新行业的草稿包生成器。
 *
 * 不是"通用大模型自由发挥"：无论哪个行业，客户的顾虑都落在同一族"人的失信"上
 * （加钱、缩水、失联、乱推、甩锅、瞒关键信息）。变的只是称呼、交付物和钱的名目。
 * 这样生成出来的包能立刻跑流程，也天然带着四层结构；具体话术再由用户改。
 *
 * 现在是模板生成（LLM_PROVIDER=mock）。接真模型时，模型只负责把这三样词替换成行业说法，
 * 结构仍由这里锁死——否则每次生成的字段都不一样，规则引擎没法校验。
 */

interface Words {
  role: string;
  thing: string;
  money: string;
  place: string;
}

const WORDS: { match: RegExp; words: Words }[] = [
  { match: /口腔|牙|齿/, words: { role: '医生和咨询师', thing: '治疗方案', money: '项目费', place: '到店' } },
  { match: /医美|整形|美容|皮肤/, words: { role: '咨询师', thing: '项目', money: '项目费', place: '到店' } },
  { match: /教培|培训|补习|升学|留学|课/, words: { role: '课程顾问和老师', thing: '课程', money: '学费', place: '试听' } },
  { match: /装修|家装|整装|施工/, words: { role: '设计师和工长', thing: '施工项', money: '装修款', place: '量房' } },
  { match: /健身|私教|瑜伽|游泳/, words: { role: '教练', thing: '课包', money: '课时费', place: '体验课' } },
  { match: /摄影|婚纱|写真|跟拍/, words: { role: '摄影团队', thing: '套餐', money: '套餐费', place: '看样片' } },
  { match: /家政|月嫂|保洁|保姆/, words: { role: '阿姨和管家', thing: '服务内容', money: '服务费', place: '上门' } },
  { match: /汽车|二手车|4S|车/, words: { role: '销售', thing: '车况', money: '车款', place: '看车' } },
  { match: /保险|理财|贷款|金融/, words: { role: '顾问', thing: '方案', money: '保费和手续费', place: '面谈' } },
  { match: /婚庆|婚礼|司仪/, words: { role: '策划和司仪', thing: '流程', money: '婚庆款', place: '看场地' } },
];

const DEFAULT_WORDS: Words = { role: '销售和顾问', thing: '交付内容', money: '费用', place: '到店' };

function wordsFor(industry: string): Words {
  return WORDS.find((w) => w.match.test(industry))?.words ?? DEFAULT_WORDS;
}

function risks(w: Words): IndustryRisk[] {
  return [
    {
      id: 'fee-extra',
      title: `报价之外还要加钱`,
      say: `${w.money}还能再少点吗`,
      surface: '想省钱',
      fear: `你报的价只是开头。做到一半告诉我这个不含、那个要加，加起来比原价还贵`,
      worst: `钱付了大半，停下来前功尽弃，只能认`,
      prior: { freq: 5, impact: 8 },
    },
    {
      id: 'over-promise',
      title: `答应的效果，最后只做到一半`,
      say: '这个效果能保证吧',
      surface: '想确认值不值',
      fear: `你嘴上说得轻松，${w.thing}做完达不到，你回头说是我的问题`,
      worst: `钱花了、时间耗了，${w.thing}用不上，还退不掉`,
      prior: { freq: 4, impact: 9 },
    },
    {
      id: 'vanish',
      title: `钱一交，人就找不到`,
      say: '钱怎么付，能分期吗',
      surface: '关心付款方式',
      fear: `付款前秒回，付款后三天不回。出了岔子，${w.role}一个都找不到`,
      worst: `事情停在那儿，人联系不上，只能自己找人收拾`,
      prior: { freq: 5, impact: 8 },
    },
    {
      id: 'push-wrong',
      title: `只推对他提成高的那个`,
      say: '你觉得哪个好',
      surface: '想听专业建议',
      fear: `你推的不是最适合我的，是最适合你提成的。我信了你，等于替你冲业绩`,
      worst: `买回来才发现不合适，钱花了还得再买一次`,
      prior: { freq: 5, impact: 7 },
    },
    {
      id: 'blame',
      title: `出了问题先怪客户`,
      say: '后面有问题找你啊',
      surface: '想确认售后',
      fear: `出事第一句话是"你怎么用的"，不是"我来看看"。责任立刻推到我头上`,
      worst: `来回扯皮，最后自己认栽，还得再花一笔钱重修`,
      prior: { freq: 4, impact: 7 },
    },
    {
      id: 'hide-last',
      title: `关键的事最后才说`,
      say: '还有什么要注意的吗',
      surface: '想了解细节',
      fear: `你只讲好的。等${w.place}完了、钱快付了，才告诉我这儿有限制、那儿不包含`,
      worst: `时间已经排好、钱已经付了，才知道根本不合适，退也退不了`,
      prior: { freq: 5, impact: 8 },
    },
  ];
}

function survey(w: Words): SurveyQuestion[] {
  return [
    {
      id: 'q1',
      title: '客户最常说的三句推辞是什么',
      hint: '写原话，不要总结成"嫌贵""再看看"',
      type: 'text',
      required: true,
    },
    {
      id: 'q2',
      title: '你主要接哪类客户',
      type: 'choice',
      options: ['第一次来的新客', '老客转介绍', '到处比价的', '赶时间的急单'],
      required: true,
    },
    {
      id: 'q3',
      title: '客户在哪一步掉头最多',
      type: 'choice',
      options: ['问完价以后', '看完方案以后', '准备付钱时', '付完钱以后'],
      required: true,
    },
    {
      id: 'q4',
      title: `已经成交的客户，为什么最后选你`,
      hint: '写他们原话里那句"因为你……"',
      type: 'text',
      required: true,
    },
    {
      id: 'q5',
      title: '客户投诉最多的是哪一件事',
      type: 'text',
      required: true,
    },
    {
      id: 'q6',
      title: `有什么话你这辈子都不敢承诺`,
      hint: '这句最关键——敢写的才是你能兜住的，剩下的都要留边界',
      type: 'text',
      required: true,
    },
  ];
}

export function draftPack(industry: string, scene?: string): IndustryPack {
  const name = industry.trim() || '新行业';
  const w = wordsFor(name + (scene ?? ''));
  return {
    id: '',
    name,
    version: '0.1.0-draft',
    status: 'draft',
    survey: survey(w),
    risks: risks(w),
    contentTypes: ['观点', '案例', '流程', '答疑', '筛选'],
  };
}
