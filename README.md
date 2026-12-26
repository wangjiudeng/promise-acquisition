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

- **手机端**：八步全流程，从选行业到出片、回填信号、记线索。可以真的跑完一遍。
- **PC 端**：一条单子的工作台——改承诺看评分、批量勾脚本、批量出片、看信号盘、看线索台账。手机出一条，PC 出一批。
- **后端**：NestJS + SQLite（`node:sqlite`，一个文件），重启不丢。邀请码登录，按人隔离数据——同一个码在手机和电脑上看到的是同一批单子，不同码互相看不见。
- **一个进程发两个前端**：`/` 手机端、`/pc` 工作台，只占一个端口，试用阶段少一个域名、少一次跨域。

未接的部分：真 LLM、真视频渲染（即梦）。接入位置都在下面写清楚了。

## 跑起来

```bash
pnpm install

# 开发：三个进程，改代码热更新
pnpm dev:api      # http://localhost:3001/api  （先起这个）
pnpm dev:mobile   # http://localhost:5174       手机端
pnpm dev:pc       # http://localhost:5175       PC 工作台

# 生产：构建后一个进程全包，只开 3001
pnpm -r build
cd apps/api && node dist/main.js
# 手机端 http://localhost:3001/     PC http://localhost:3001/pc
```

第一次打开会让你输邀请码（默认 `pa-trial`，见环境变量 `TRIAL_CODES`）。

PC 打开后点左上角"造一条示例"，三秒生成一条走完全程的诊断，不用先在手机上点一遍。

冒烟测试（需要 API 已启动）：

```bash
node scripts/smoke.mjs
```

它会先登录拿身份，再按真实顺序打一遍八步：建诊断 → 问卷 → 证据 → 分析 → 承诺 → 闸门（含否决与放行两条路径）→ 15 条脚本 → 出片 → 信号回填 → 线索台账。共 32 项检查。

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
  deploy.md       给朋友试用：服务器 / 内网穿透怎么选，怎么一步步弄
scripts/
  smoke.mjs       七步冒烟
```

## 三个可以替换的地方

1. **模型**：`apps/api/src/providers/llm.provider.ts` 定义接口，`llm.mock.ts` 是假实现。真实现放同目录，在 `core.module.ts` 换一行 `useFactory`。
2. **视频**：`apps/api/src/providers/video.mock.ts` 里已留 `JimengVideoProvider`，读 `JIMENG_API_KEY` / `JIMENG_ENDPOINT`，`start()` 里补真实调用即可。
3. **存储**：`apps/api/src/store/store.service.ts` + `db/db.service.ts` 是 SQLite。换 Postgres 只改这两个文件，业务层签名不变。

## 环境变量

复制 `.env.example` 到 `.env`（API 启动时用 `dotenv` 或直接 export）。

```
PORT=3001
DB_FILE=data/app.db        # SQLite 文件，备份就是拷它
TRIAL_CODES=pa-trial       # 一个码一个人，多人用英文逗号分隔
VIDEO_PROVIDER=mock        # mock | jimeng
LLM_PROVIDER=mock          # mock | 真实实现名
JIMENG_API_KEY=
JIMENG_ENDPOINT=
```

## 已知边界

- 单进程单库：几十个人同时用没问题，真到几百人再换 Postgres（只动存储层两个文件）。
- 没有找回邀请码、没有后台管理页：加人靠改 `TRIAL_CODES` 重启一次。
- 手机端上传的素材只取文件名做占位，没有真实上传通道。
- 小程序暂不做：个人主体申请不到"深度合成/AI 创作"类目，先做 H5。
- 自动发布不做：没有开放接口。只做导出 + 提醒 + 信号回收。


## 行业包：AI 起草 + 用户可改（新增）

行业不再写死。首页点 **＋ 添加行业**：

1. 输入行业名（如"口腔""宠物殡葬"）和一句场景描述，调 `POST /api/packs/generate` 让 AI 起草一套包（6 条"人的失信"风险，四层结构齐全 + 6 题问卷）。**先出草稿不落库**，用户看完改完再存。
2. 草稿页可改风险标题、四层话术、多见程度/疼痛度权重、问卷题目，也可增删风险。
3. 保存走 `validatePack` **体检**（四层非空、"真正担心"≥6 字、问卷≥4 题、权重齐全），不过关直接 400，不让一个空壳包上线。
4. 包存 SQLite `packs` 表，`owner='user'`；内置三包 `owner='builtin'` 只读，可「复制改」生成自己的副本再改。

当前 `LLM_PROVIDER=mock` 时用规则模板起草（按行业关键词匹配角色/交付物/钱的名目，套进六类通用失信结构）；接真模型只需在 `LlmProvider.generatePack` 里让模型填内容、结构仍由代码锁死，前端不用改。

## 手机端已闭环，不必来回切 PC

- 脚本页可勾选多条 → **一起出 N 条**（数字人批量排队），PC 的批量能力已搬进 H5。
- 首页 **我的单子** 可查看所有历史诊断并点回去接着干。
- 校验规则（空话词表 R1–R4、四维权重、闸门三问）仍保留在代码里不开放修改——这是产品不变成"表态生成器"的底线。
