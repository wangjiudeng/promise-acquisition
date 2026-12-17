# 给几个朋友试用：怎么把东西放到网上

目标很简单：你发一条链接，朋友在手机上点开、输一个码、就能自己走一遍七步。
你不需要陪着他操作，也不需要一直开着电脑。

下面三条路，按"多久能弄好"排。**建议：先用路子二顶三天收集第一轮反馈，同时把路子一买起来。**

---

## 先看结论

| | 路子一：云服务器 | 路子二：内网穿透 | 路子三：只在自己电脑上看 |
| --- | --- | --- | --- |
| 多久能用上 | 40 分钟 | 10 分钟 | 3 分钟 |
| 花钱 | ¥60–110 / 月（轻量 2C2G） | ¥0（Cloudflare，需一个域名 ¥30/年） | ¥0 |
| 你电脑关机后还能用吗 | 能 | 不能 | 不能 |
| HTTPS | 要自己配（certbot，10 分钟） | 自带 | 没有 |
| 适合 | 朋友真的每天在用 | 给两三个人"看一眼、给个意见" | 你自己演示、录屏 |
| 最大坑 | 忘了配备份 | 电脑一休眠，链接就白屏，朋友会以为产品坏了 | 别人根本打不开 |

**判断标准只有一条**：朋友是"看一眼"还是"真用"。
看一眼 → 路子二够了。真用 → 必须路子一，因为试用期最贵的成本是"他打开时是白屏"，一次就劝退。

---

## 路子一：云服务器（推荐正式试用）

### 1. 买

阿里云 / 腾讯云的**轻量应用服务器**，别买 ECS（贵且配置麻烦）。

- 配置：2 核 2G，系统盘 40G。Node 跑这个项目常驻内存约 80–120MB，1G 内存也能跑，2G 是给构建留的余量。
- 系统：Ubuntu 22.04 LTS。
- 地域：朋友在合肥/深圳，选**上海**或**广州**，别选华北。
- 价格：新用户首年常见 ¥60–99/月，按月起付，别一上来买三年。

安全组（防火墙）只开三个端口：

```
22   SSH
80   HTTP（给 certbot 验证用，之后可以只留跳转）
443  HTTPS
```

**不要**把 3001 开到公网。它只在本机被 Nginx 反代。

### 2. 装环境

```bash
# Node 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs sqlite3 nginx
sudo corepack enable && corepack prepare pnpm@11 --activate

node -v   # 要 v22 以上：数据库用的是 Node 自带的 node:sqlite
```

### 3. 把代码放上去

仓库是私有的，服务器上要么配 Deploy Key，要么直接打包上传。**先用打包上传**，少一层权限问题：

```bash
# 你本机，仓库根目录
git archive --format=tar.gz -o /tmp/pa.tar.gz HEAD
scp /tmp/pa.tar.gz root@<服务器IP>:/srv/

# 服务器上
mkdir -p /srv/promise-acquisition && cd /srv/promise-acquisition
tar -xzf /srv/pa.tar.gz
```

（等更新频繁了再换 `git clone` + Deploy Key，那时一次 push 一行的部署更省事。）

### 4. 构建

```bash
cd /srv/promise-acquisition
pnpm install
pnpm -r build      # 顺序由 workspace 依赖决定：domain → client/ui → mobile/pc/api
```

### 5. 配环境变量

```bash
cd /srv/promise-acquisition/apps/api
cp ../../.env.example .env
```

`.env` 里三行必须改：

```
PORT=3001
DB_FILE=/srv/promise-acquisition/data/app.db
TRIAL_CODES=zhou-7k2,wang-3m9,li-4x8
```

`TRIAL_CODES` 就是**一人一码**：每个朋友给一个，别用同一个码给两个人——
同一个码登录的人看到的是同一批单子（包括对方的客户聊天记录）。

数据库文件故意放在仓库目录外，这样 `git pull` / 重新解压不会碰到数据。

### 6. 用 systemd 守住进程

`/etc/systemd/system/pa.service`：

```ini
[Unit]
Description=promise-acquisition
After=network.target

[Service]
Type=simple
WorkingDirectory=/srv/promise-acquisition/apps/api
EnvironmentFile=/srv/promise-acquisition/apps/api/.env
ExecStart=/usr/bin/node dist/main.js
Restart=always
RestartSec=3
User=root
StandardOutput=append:/var/log/pa.log
StandardError=append:/var/log/pa.log

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now pa
curl -s localhost:3001/api/health     # 应返回 {"ok":true,...}
```

挂了会自动拉起；`sudo systemctl status pa` 看状态，`tail -f /var/log/pa.log` 看日志。

> 注意：`.env` 里的值要写成 `KEY=value` 一行一个，不要加引号、不要写 `export`，
> systemd 读的是纯文本。

### 7. Nginx 反代 + HTTPS

`/etc/nginx/sites-available/pa`：

```nginx
server {
  listen 80;
  server_name pa.example.com;

  # 手机端、PC 端、API 全在一个端口，一条反代就够
  client_max_body_size 20m;   # 贴聊天记录、传照片会走这里

  location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/pa /etc/nginx/sites-enabled/pa
sudo nginx -t && sudo systemctl reload nginx

# 域名解析到服务器 IP 之后：
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d pa.example.com     # 自动改成 443 并配好续期
```

域名没有也行，直接用 `http://<IP>/`，但微信里打开 http 链接会被提示"非官方网页"，
而且没法"添加到主屏幕"。**能配就配**，这一步直接决定朋友敢不敢在手机上贴聊天记录。

### 8. 备份（这一步别省）

数据全在 `data/app.db` 一个文件里。SQLite 正在写的时候直接 `cp` 可能拷到半截，用 `.backup`：

```bash
sudo mkdir -p /srv/promise-acquisition/backups
sudo crontab -e
```

加一行（每天凌晨 4 点，留 14 天）：

```cron
0 4 * * * sqlite3 /srv/promise-acquisition/data/app.db ".backup '/srv/promise-acquisition/backups/app-$(date +\%F).db'" && find /srv/promise-acquisition/backups -name 'app-*.db' -mtime +14 -delete
```

恢复就是：停服 → 把备份文件拷回 `data/app.db` → 起服。

### 9. 以后改代码怎么上线

```bash
cd /srv/promise-acquisition
# 上传新包或 git pull
pnpm install && pnpm -r build
sudo systemctl restart pa
```

数据库不受影响（在 `data/` 外面）。

---

## 路子二：内网穿透（0 成本，先给朋友看一眼）

Cloudflare Tunnel，免费、自带 HTTPS、不用公网 IP。

```bash
# 你电脑上（macOS）
brew install cloudflared
cloudflared tunnel login                  # 浏览器里选你的域名
cloudflared tunnel create pa
cloudflared tunnel route dns pa pa.example.com
```

`~/.cloudflared/config.yml`：

```yaml
tunnel: pa
credentials-file: /Users/<你>/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: pa.example.com
    service: http://localhost:3001
  - service: http_status:404
```

```bash
# 先让 API 跑起来（生产构建，单端口）
cd promise-acquisition && pnpm -r build && cd apps/api && node dist/main.js

# 另一个终端
cloudflared tunnel run pa
```

朋友打开 `https://pa.example.com/`，PC 是 `https://pa.example.com/pc`。

**必须说的两句实话**：

1. 你的电脑一休眠、一断网、一换 WiFi，朋友那边就是白屏。macOS 用 `caffeinate -dimsu` 挡睡眠。
2. 别把这条路当成长期方案。它的价值是"今天下午就能拿到第一轮反馈"，不是"上线"。

备选：cpolar、花生壳（免费版是随机域名、有限速，够看不够用）。

---

## 发给朋友的那条消息

> 给你个东西试试，手机浏览器打开：`https://pa.example.com/`
> 邀请码：`zhou-7k2`（就你自己的，别转别人）
>
> 它会问你哪个行业、在哪个城市、客单价，然后让你贴几段真实聊天记录——
> 就是那种聊了很久最后没成交的、成交了但过程很别扭的。
> 贴完它会给你一条"能写进合同的承诺"，你自己判断敢不敢说。
>
> 三个提醒：
> 1. 聊天记录只有你自己能看见，别人（包括我）看不到你贴了什么。想删随时说。
> 2. 现在最后一步"出片"是模拟的，画面是假的，别当成品用。
> 3. 地点在手机浏览器右上角"添加到主屏幕"，下次点图标就进来，不用再输码。
>
> 就想知道三件事：那条承诺你敢不敢写进合同？哪一步你觉得最啰嗦？看完你信它能带来客户吗？

---

## 试用期必须知道的三件事

1. **一个邀请码就是一个人**。同码=同一个人（手机和电脑共享单子），不同码互相隔离。加人改 `TRIAL_CODES` 后 `systemctl restart pa`。
2. **没有自动备份就没有数据**。SQLite 单文件方便，但文件丢了就是全丢，第 8 步的 cron 请配上。
3. **出片还是假的**。`VIDEO_PROVIDER=mock` 时进度条会走完，但不出真视频；接即梦要填 `JIMENG_API_KEY` / `JIMENG_ENDPOINT`，这一步会花钱（按条计费），等有人真的愿意为出片付费再开。
