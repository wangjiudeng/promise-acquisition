/**
 * 七步全链路冒烟：对着本地跑起来的 API 走一遍真实调用顺序。
 *
 *   node scripts/smoke.mjs            # 默认 http://localhost:3001/api
 *   API_BASE=http://localhost:3001/api node scripts/smoke.mjs
 *
 * 全部用假 key 的 mock 实现，跑通的是"流程与规则"，不是模型效果。
 */

const BASE = process.env.API_BASE ?? 'http://localhost:3001/api';

let pass = 0;
let fail = 0;

function ok(name, cond, extra = '') {
  if (cond) {
    pass += 1;
    console.log(`  ✓ ${name}`);
  } else {
    fail += 1;
    console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

/** 登录拿到的身份，后续每个请求都带上 */
let uid = '';

async function login() {
  const code = process.env.TRIAL_CODE ?? 'pa-trial';
  const { status, data } = await call('POST', '/auth/login', { code, name: '冒烟机器人' });
  if (status >= 400 || !data?.id) throw new Error(`登录失败（${status}）：${JSON.stringify(data)}`);
  uid = data.id;
  ok('邀请码登录拿到身份', Boolean(uid));
}

async function call(method, path, body) {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (uid) headers['x-pa-user'] = uid;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function main() {
  console.log(`\n[0/7] 用邀请码进入`);
  await login();

  console.log(`\n[1/7] 选行业`);
  const packs = await call('GET', '/packs');
  ok('行业包可读', packs.status === 200 && packs.data.length >= 1, JSON.stringify(packs.data).slice(0, 200));

  const created = await call('POST', '/diagnosis', {
    industryId: 'deng-xiu',
    city: '合肥',
    ticket: '18-25',
    lead: '抖音',
  });
  const id = created.data?.id;
  ok('新建诊断', created.status === 201 && !!id);
  ok('首屏就带出问卷与风险假设', created.data?.pack?.survey?.length >= 4 && created.data?.risks?.length === 5);
  ok('初始风险全部是假设', created.data?.risks?.every((r) => r.status === 'hypothesis'));

  console.log(`\n[2/7] 填问卷`);
  const survey = await call('POST', `/diagnosis/${id}/survey`, {
    answers: {
      q1: '客户总说再看看、再比比价、回去和家里商量',
      q2: '量房之后到报价这一段最容易卡住',
      q3: '签合同前那一晚最容易反悔，都在问会不会加钱',
      q4: '说我们量房仔细、报价单列得清',
      q5: '结算的时候多出好几项，客户觉得被算计',
      q6: '不敢承诺一口价，也不敢承诺绝对不加钱',
    },
  });
  ok('问卷落库', survey.status === 201 && Object.keys(survey.data?.answers ?? {}).length === 6);

  console.log(`\n[3/7] 丢聊天记录`);
  const evidence = await call('POST', `/diagnosis/${id}/evidence`, {
    items: [
      { type: '未成交', speaker: '客户', text: '你们这个报价八万，到时候结算会不会又变成十几万？我最怕这个增项。' },
      { type: '未成交', speaker: '客户', text: '上次找的队就是这么加钱的，预算超了一半，我这次真不敢签。' },
      { type: '已成交', speaker: '客户', text: '我选你们就是因为报价单一项一项写着，看着心里有底。' },
      { type: '争议', speaker: '客户', text: '合同上没写增项怎么算，现在你们说这是必须加的，我不认。' },
      { type: '已成交', speaker: '客户', text: '你们量房那小伙子挺细的。' },
    ],
  });
  ok('证据入库', evidence.status === 201 && evidence.data?.added?.length === 5);

  const analyzed = await call('POST', `/diagnosis/${id}/analyze`);
  ok('分析可跑', analyzed.status === 201 && analyzed.data?.risks?.length === 5);

  const risks = await call('GET', `/diagnosis/${id}/risks`);
  const top = risks.data?.[0];
  ok('自动归类到增项风险', top?.packRiskId === 'budget-runaway', `实际第一名是 ${top?.packRiskId}`);
  ok('有证据的风险被标成已验证', top?.status === 'verified');
  ok('结论挂得上原句', (top?.evidence?.length ?? 0) >= 2);

  console.log(`\n[4/7] 出承诺`);
  const promiseRes = await call('POST', `/diagnosis/${id}/promise`, { riskId: top.id });
  const promise = promiseRes.data;
  ok('承诺生成', promiseRes.status === 201 && !!promise?.id);
  ok('四要素齐全', !!(promise?.result && promise?.acceptance && promise?.boundary && promise?.penalty));
  ok('带评分', typeof promise?.score?.total === 'number', JSON.stringify(promise?.score ?? {}).slice(0, 200));

  console.log(`\n[5/7] 闸门`);
  const rejected = await call('POST', `/promises/${promise.id}/gate`, {
    contract: '不敢',
    penalty: '还没想过',
    count: '想不起来',
  });
  ok('举不出走掉的客户 → 否决', rejected.data?.gate?.verdict === 'rejected');

  const gate = await call('POST', `/promises/${promise.id}/gate`, {
    contract: '敢，马上能加',
    penalty: '超出部分从尾款扣',
    count: '3 个以上',
  });
  ok('敢写进合同 → 放行', gate.data?.gate?.verdict === 'passed');

  console.log(`\n[6/7] 生成脚本`);
  const scripts = await call('POST', `/promises/${promise.id}/scripts`);
  const list = scripts.data?.scripts ?? [];
  ok('脚本生成', scripts.status === 201 && list.length === 15, `实际 ${list.length} 条`);
  ok('五类齐全', new Set(list.map((s) => s.type)).size === 5);
  ok('缺数据的案例被点名', list.some((s) => s.needsData));

  const draft = await call('PATCH', `/promises/${promise.id}`, { result: '保证让你满意' });
  ok('模板话术被杀', draft.data?.promise?.score?.violations?.some((v) => v.rule === 'R1'));

  console.log(`\n[6.5/7] 发布包`);
  const kit = await call('POST', '/publish/kit', { scriptId: list[0].id });
  ok('四个平台都出文案', kit.data?.kits?.length === 4, JSON.stringify(kit.data).slice(0, 120));
  ok('标题没超平台上限', (kit.data?.kits ?? []).every((k) => k.title.length <= k.titleMax));
  ok('抖音给 5 个话题', kit.data?.kits?.find((k) => k.platform === 'douyin')?.hashtags.length === 5);
  ok('每条都带红线与发布前清单', (kit.data?.kits ?? []).every((k) => k.warnings.length > 0 && k.checklist.length >= 3));

  console.log(`\n[7/7] 出片与信号`);
  const videos = await call('POST', '/videos', {
    scriptId: list[0].id,
    entry: 'avatar',
    portraitId: 'portrait-demo',
  });
  ok('数字人入口能起任务', videos.status === 201 && !!videos.data?.id, JSON.stringify(videos.data).slice(0, 200));

  const realNoSelfie = await call('POST', '/videos', { scriptId: list[0].id, entry: 'real' });
  ok('真人入口缺自拍被拦下', realNoSelfie.status === 400);

  const real = await call('POST', '/videos', {
    scriptId: list[0].id,
    entry: 'real',
    selfieId: 'selfie-demo',
  });
  ok('真人入口带自拍可过', real.status === 201);

  const polled = await call('GET', `/videos/${real.data.id}`);
  ok('可轮询进度', ['rendering', 'done', 'queued'].includes(polled.data?.status));

  for (const text of ['你们这个 120 平的房子，八万含增项吗？', '报价单能不能先发我看看', '讲得真好，关注了']) {
    await call('POST', '/signals', { scriptId: list[0].id, platform: '抖音', text });
  }
  const summary = await call('GET', `/signals/summary?scriptId=${list[0].id}`);
  ok('信号汇总', summary.data?.total === 3 && summary.data?.valid === 2, JSON.stringify(summary.data).slice(0, 200));
  ok('不够 3 条不许放大', summary.data?.amplify === false);

  console.log(`\n[8/8] 线索台账`);
  const lead = await call('POST', '/leads', {
    scriptId: list[0].id,
    question: '滨湖那套 89 平的税费大概多少',
    stage: '留资',
    source: '抖音',
  });
  ok('线索能记', lead.status === 201 && Boolean(lead.data?.id));

  const badLead = await call('POST', '/leads', { question: '有' });
  ok('太短的原话被拦', badLead.status === 400);

  const moved = await call('PATCH', `/leads/${lead.data.id}`, { stage: '带看' });
  ok('阶段能推进', moved.data?.stage === '带看');

  const leadSummary = await call('GET', '/leads/summary');
  ok('台账汇总有漏斗', leadSummary.data?.byStage?.['带看'] >= 1, JSON.stringify(leadSummary.data?.byStage));
  ok('按脚本归因', (leadSummary.data?.byScript ?? []).some((r) => r.scriptId === list[0].id));

  const removed = await call('DELETE', `/leads/${lead.data.id}`);
  ok('线索能删', removed.data?.ok === true);

  console.log(`\n结果：${pass} 通过，${fail} 失败\n`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
