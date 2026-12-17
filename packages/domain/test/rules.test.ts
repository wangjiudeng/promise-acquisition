import { describe, expect, it } from 'vitest';
import { judgeGate, scorePromise, validatePromise } from '../src/rules';
import { classifySignal, summarizeSignals } from '../src/signals';
import { assertAllPacksValid, listPacks, validatePack, getPack } from '../src/pack';
import { maskSensitive } from '../src/mask';
import { summarizeLeads, nextStage } from '../src/leads';
import { buildKit, fit, PLATFORMS } from '../src/publish';
import type { PromiseCard, SignalItem } from '../src/types';

const GOOD: PromiseCard = {
  id: 'p1',
  riskId: 'r1',
  result: '签约后施工增项不超过合同金额的 5%',
  acceptance: '开工前给你一份逐项报价单，每一项增项必须你签字确认才施工',
  boundary: '仅限你没有主动变更需求；水电改造按实测结算，但不超过报价的 10%',
  penalty: '超出 5% 的部分由公司承担，直接从尾款扣除',
  evidenceAnchor: '3 份同户型签约价与结算价对照表',
};

describe('承诺规则引擎', () => {
  it('完整承诺通过全部硬规则', () => {
    expect(validatePromise(GOOD)).toHaveLength(0);
    const score = scorePromise(GOOD);
    expect(score.passed).toBe(true);
    expect(score.productionReady).toBe(true);
  });

  it('口号式承诺被 R1 打回', () => {
    const bad = { ...GOOD, result: '我们绝不恶意增项，诚信经营' };
    const violations = validatePromise(bad);
    expect(violations.some((v) => v.rule === 'R1')).toBe(true);
    expect(scorePromise(bad).passed).toBe(false);
  });

  it('结果没有数字也被 R1 打回', () => {
    const bad = { ...GOOD, result: '施工过程中不会乱收费' };
    expect(validatePromise(bad).some((v) => v.rule === 'R1')).toBe(true);
  });

  it('满意为准这种验收被 R2 打回', () => {
    const bad = { ...GOOD, acceptance: '客户满意为准' };
    expect(validatePromise(bad).some((v) => v.rule === 'R2')).toBe(true);
  });

  it('负责到底不是后果，被 R3 打回', () => {
    const bad = { ...GOOD, penalty: '我们负责到底' };
    expect(validatePromise(bad).some((v) => v.rule === 'R3')).toBe(true);
  });

  it('证据只有待提供被 R4 打回', () => {
    const bad = { ...GOOD, evidenceAnchor: '待提供' };
    expect(validatePromise(bad).some((v) => v.rule === 'R4')).toBe(true);
  });
});

describe('可兑现性闸门', () => {
  it('举不出走掉的客户，一律否掉', () => {
    const r = judgeGate({ contract: '敢，马上能加', penalty: '超出部分全免', count: '想不起来' });
    expect(r.verdict).toBe('rejected');
    expect(r.action).toBe('drop-or-validate');
  });

  it('不敢写进合同则降级', () => {
    const r = judgeGate({ contract: '要改一下才敢', penalty: '超出部分全免', count: '3 个以上' });
    expect(r.verdict).toBe('degraded');
    expect(r.action).toBe('narrow-scope');
  });

  it('敢签、说得出客户、有后果才通过', () => {
    const r = judgeGate({ contract: '敢，马上能加', penalty: '超出部分全免', count: '1 到 2 个' });
    expect(r.verdict).toBe('passed');
    expect(r.action).toBe('to-content');
  });
});

describe('客源信号', () => {
  it('问增项算有效', () => {
    const r = classifySignal('你们 89 平这个户型，增项是不是也按 5% 算');
    expect(r.valid).toBe(true);
    expect(r.kind).toBe('问增项责任');
  });

  it('讲得真好不算', () => {
    expect(classifySignal('讲得真好，关注了').valid).toBe(false);
  });

  it('同行先排除', () => {
    expect(classifySignal('我也是做装修的，交流一下').kind).toBe('同行');
  });

  it('三条有效信号才允许放大', () => {
    const items: SignalItem[] = [
      { id: '1', scriptId: 's', platform: 'douyin', text: '多少钱一平', valid: true, kind: '问报价方式' },
      { id: '2', scriptId: 's', platform: 'douyin', text: '什么时候能开工', valid: true, kind: '问开工时间' },
      { id: '3', scriptId: 's', platform: 'douyin', text: '求资料', valid: false, kind: '无效' },
    ];
    expect(summarizeSignals(items).amplify).toBe(false);
    items.push({ id: '4', scriptId: 's', platform: 'douyin', text: '120 平能来看看吗', valid: true, kind: '问面积户型' });
    expect(summarizeSignals(items).amplify).toBe(true);
  });
});

describe('行业包', () => {
  it('内置包全部通过校验', () => {
    expect(() => assertAllPacksValid()).not.toThrow();
  });

  it('缺四层字段的包会被拒绝', () => {
    const pack = getPack('deng-xiu');
    const broken = JSON.parse(JSON.stringify(pack));
    broken.risks[0].worst = '';
    expect(validatePack(broken).length).toBeGreaterThan(0);
  });

  it('换行业只是换包，不改代码', () => {
    const ids = listPacks().map((p) => p.id);
    expect(ids).toContain('deng-xiu');
    expect(ids).toContain('jiao-pei');
    expect(getPack('jiao-pei').risks[0].fear.length).toBeGreaterThan(4);
  });
});

describe('脱敏', () => {
  it('手机号只留前三后四', () => {
    expect(maskSensitive('客户电话 13812345678，明天联系')).toBe('客户电话 138****5678，明天联系');
    expect(maskSensitive('138-1234-5678')).toBe('138****5678');
  });

  it('身份证保留地区与末四位', () => {
    expect(maskSensitive('340104199001011234')).toBe('340104********1234');
  });

  it('不改对话内容：小区名、金额、抱怨都留着', () => {
    const raw = '滨湖世纪城那套一楼，客户说返潮，报价 168 万，中介费两个点';
    expect(maskSensitive(raw)).toBe(raw);
  });
});

describe('房产中介包', () => {
  it('能加载且通过校验', () => {
    const pack = getPack('fang-chan');
    expect(validatePack(pack)).toHaveLength(0);
    expect(pack.risks.length).toBe(6);
  });

  it('六条风险的四层都写实了', () => {
    for (const risk of getPack('fang-chan').risks) {
      expect(risk.fear.length).toBeGreaterThanOrEqual(20);
      expect(risk.worst.length).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('线索台账', () => {
  const lead = (stage: any, id = 'ld1', scriptId = 'sc1') => ({
    id: id + stage,
    scriptId,
    question: '滨湖那套 89 平税费多少',
    stage,
    createdAt: '',
    updatedAt: '',
  });

  it('漏斗按阶段计数，转化率按上一格算', () => {
    const s = summarizeLeads([
      lead('咨询', 'a'),
      lead('咨询', 'b'),
      lead('留资', 'c'),
      lead('带看', 'd'),
      lead('成交', 'e'),
    ]);
    expect(s.total).toBe(5);
    expect(s.byStage['咨询']).toBe(2);
    expect(s.contactRate).toBe(60); // 3/5
    expect(s.visitRate).toBe(67); // 2/3
    expect(s.dealRate).toBe(50); // 1/2
    expect(s.byScript[0]).toMatchObject({ scriptId: 'sc1', total: 5, visits: 2, deals: 1 });
  });

  it('有人问但没人约，提示指向约看话术', () => {
    const s = summarizeLeads([lead('留资', 'a'), lead('留资', 'b'), lead('加微', 'c')]);
    expect(s.advice).toContain('约');
  });

  it('推进一格不会越过成交', () => {
    expect(nextStage('咨询')).toBe('留资');
    expect(nextStage('成交')).toBe('成交');
  });
});

describe('发布包', () => {
  const base = {
    city: '合肥',
    packId: 'fang-chan',
    riskTitle: '房子有硬伤，带看的时候不告诉我',
    type: '观点' as const,
    hook: '带你看房的中介，敢不敢主动说这三句话',
    body: '第一句问房龄。第二句问产权抵押。第三句问这一层有没有群租。三句都不主动说的，不是不懂，是不打算让你知道。',
    cta: '你最近看的那套，评论区打小区名，我告诉你到物业查哪三项。',
    promiseResult: '带看当场告诉你这套房的 3 处硬伤，漏说一处佣金减 2000 元',
  };

  it('四个平台都能出，标题不超各自上限', () => {
    for (const p of PLATFORMS) {
      const kit = buildKit({ ...base, platform: p.key });
      expect(kit.title.length).toBeLessThanOrEqual(p.titleMax);
      expect(kit.altTitles.length).toBeGreaterThan(0);
      for (const t of kit.altTitles) expect(t.length).toBeLessThanOrEqual(p.titleMax);
    }
  });

  it('话题数量按平台给，且带城市和行业词', () => {
    const dy = buildKit({ ...base, platform: 'douyin' });
    expect(dy.hashtags).toHaveLength(5);
    expect(dy.hashtags[0]).toContain('合肥');
    expect(dy.hashtags.every((t) => t.startsWith('#'))).toBe(true);
    expect(buildKit({ ...base, platform: 'shipinhao' }).hashtags).toHaveLength(3);
  });

  it('文案里出现联系方式会被换掉并标出来', () => {
    const kit = buildKit({ ...base, platform: 'douyin', cta: '想聊的加微信 zhoulove123' });
    expect(kit.sanitized).toBe(true);
    expect(kit.body).not.toContain('微信');
    expect(kit.firstComment).not.toContain('zhoulove123');
  });

  it('小红书是分点笔记体，抖音是直给', () => {
    const xhs = buildKit({ ...base, platform: 'xiaohongshu' });
    expect(xhs.body).toContain('1️⃣');
    const dy = buildKit({ ...base, platform: 'douyin' });
    expect(dy.body).not.toContain('1️⃣');
  });

  it('截断不切在数字中间', () => {
    expect(fit('增项不超过 5% 的部分', 6)).toBe('增项不超过');
    expect(fit('短句', 10)).toBe('短句');
  });
});
