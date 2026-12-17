# 承诺获客

从商家的聊天记录里，挖出客户"想买却不敢来"的那条真实原因，把它封顶成一句**能写进合同的承诺**，再围绕这条承诺批量产出获客内容。先小量发，等到有人问面积、问报价、问增项，再加量出片。

不是"帮你想文案"，是"帮你把话说死"。

## 它和常见 AI 获客工具的区别

| 常见做法 | 这里 |
| --- | --- |
| 分析聊天，总结几条痛点 | 拆四层：嘴上说 / 表面理由 / 真正怕的损失 / 最坏的结果 |
| 产出一条"观点" | 产出一条**四要素承诺**：承诺什么、怎么验收、何时不成立、没做到赔什么 |
| 直接批量生成文案 | 先过闸门（敢写进合同吗 / 愿意赔吗 / 上个月几个客户因此走掉），不过闸门不许出内容 |
| 看播放量 | 只看"咨询信号"：问面积、问报价、问增项、要合同才算 |

## 现在能干什么

- **手机端**：七步全流程，从选行业到出片、回填信号。可以真的跑完一遍。
- **PC 端**：一条单子的工作台——改承诺看评分、批量勾脚本、批量出片、看信号盘。手机出一条，PC 出一批。
- **后端**：NestJS，内存存储，全程可跑。没配 API Key 时走 mock（规则 + 模板），流程和校验是真的，模型和渲染是假的。

未接的部分：真 LLM、真视频渲染（即梦）、账号与持久化。接入位置都在下面写清楚了。

## 跑起来

```bash
pnpm install

pnpm dev:api      # http://localhost:3001/api  （先起这个）
pnpm dev:mobile   # http://localhost:5174       手机端
pnpm dev:pc       # http://localhost:5175       PC 工作台
```

PC 打开后点左上角"造一条示例"，三秒生成一条走完全程的诊断，不用先在手机上点一遍。

冒烟测试（需要 API 已启动）：

```bash
node scripts/smoke.mjs
```

它会按真实顺序打一遍七步：建诊断 → 问卷 → 证据 → 分析 → 承诺 → 闸门（含否决与放行两条路径）→ 15 条脚本 → 出片 → 信号回填。

## 目录

```
apps/
  api/            NestJS 后端：诊断、承诺、脚本、出片、信号
  mobile/         手机端（React + Vite），一条的流程
  pc/             PC 工作台（React + Vite），一批的流程
packages/
  domain/         纯逻辑：类型、规则引擎、闸门、信号判定、行业包
  client/         两端共用的接口客户端与类型
  ui/             两端共用的设计令牌与最小组件
docs/
  prd.md          产品文档
  architecture.md 分层与请求流
  industry-pack.md 新建行业包的规范
scripts/
  smoke.mjs       七步冒烟
```

## 三个可以替换的地方

1. **模型**：`apps/api/src/providers/llm.provider.ts` 定义接口，`llm.mock.ts` 是假实现。真实现放同目录，在 `core.module.ts` 换一行 `useFactory`。
2. **视频**：`apps/api/src/providers/video.mock.ts` 里已留 `JimengVideoProvider`，读 `JIMENG_API_KEY` / `JIMENG_ENDPOINT`，`start()` 里补真实调用即可。
3. **存储**：`apps/api/src/store/store.service.ts` 现在是 Map。换 Postgres 只改这一个服务，业务层签名不变。

## 环境变量

复制 `.env.example` 到 `.env`（API 启动时用 `dotenv` 或直接 export）。

```
PORT=3001
VIDEO_PROVIDER=mock        # mock | jimeng
LLM_PROVIDER=mock          # mock | 真实实现名
JIMENG_API_KEY=
JIMENG_ENDPOINT=
```

## 已知边界

- 数据在内存里，重启即清空。演示够用，上线不够。
- 手机端上传的素材只取文件名做占位，没有真实上传通道。
- 小程序暂不做：个人主体申请不到"深度合成/AI 创作"类目，先做 H5。
- 自动发布不做：没有开放接口。只做导出 + 提醒 + 信号回收。
