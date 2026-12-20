# 赛博雷龙PK - mini program

每天走路，你的雷龙就在鱼缸里游得更远。微信步数会换成雷龙的游动距离，每周日 20:00 比一次谁游得最远，冠军赢得限定鱼缸。

<p align="center"><img src="docs/screenshots/poster.jpg" width="360" alt="宣传图"></p>

## 项目说明

赛博雷龙PK 是一款基于微信运动步数的轻量养成 + 社交竞赛小游戏，以微信小程序形式发布。玩家领养一条像素风雷龙，装好设备、布置自己的鱼缸，每天走的步数会变成雷龙在缸里的游动距离，并换成金币用来买造景。每周日 20:00 按一周游动距离排名，冠军赢得只有冠军能拿到的限定鱼缸，所有人的鱼缸都会展示在排行榜上。

- **平台**：微信小程序 + 微信云开发（云函数、云数据库、云存储、定时触发器）
- **玩法核心**：真实步数驱动，不靠氪金和挂机；金币只来自步数和每周 PK
- **画面**：Canvas 2D 实时渲染的像素水族箱，含水体光照、造景和 28 种雷龙动画
- **当前阶段**：V1 体验版，小范围内测中

> 本仓库从 v0.12 浏览器版（单文件 HTML + Node 展厅服务）重构而来，旧版代码在提交 048a473。

## 截图

下面的页面截图用的是 10 个模拟账户（`tools/mock-screens/`）：页面 JS 和云函数逻辑都是真的，跑在内存数据库上，只把微信接口和 canvas 换成了 Node 版本。模拟数据不会写进线上数据库。

| 鱼缸 | 每周PK · 本周排行 | 点玩家看鱼缸大图 |
| --- | --- | --- |
| <img src="docs/screenshots/mock-tank.jpg" width="260"> | <img src="docs/screenshots/mock-pk-week.jpg" width="260"> | <img src="docs/screenshots/mock-pk-bigtank.jpg" width="260"> |

| 本周奖励（第 2 周：南美缸） | 上周结果（冠军拿到溪流缸） | 今日步数 |
| --- | --- | --- |
| <img src="docs/screenshots/mock-pk-prize.jpg" width="260"> | <img src="docs/screenshots/mock-pk-last.jpg" width="260"> | <img src="docs/screenshots/mock-pk-today.jpg" width="260"> |

| 步数记录 | 图鉴 |
| --- | --- |
| <img src="docs/screenshots/mock-records.jpg" width="260"> | <img src="docs/screenshots/mock-dex.jpg" width="260"> |

| 溪流缸（第 1 周冠军限定） | 正方鱼缸（初始鱼缸） |
| --- | --- |
| <img src="docs/screenshots/stream-tank.jpg" width="400"> | <img src="docs/screenshots/square-tank.jpg" width="400"> |

## 玩法

1. **领养一条雷龙**：第一次免费，服务器按概率从 28 种里随机，分普通、稀有、史诗、传说 4 档。确认前可以花 50 金币重抽。每人只能养一条。
2. **装好必要设备**：水泵、滤材、加热棒，三件都装上才算生命维持正常，雷龙才会游动。
3. **布置鱼缸**：在「装饰」里试装灯光、底砂、沉木、石头、水草、躲避屋。可以拖动摆放、调大小和前后，试装满意后统一结算。买来但没放进缸里的东西在背包里，鱼缸页可以一键安装或卸下。
4. **每天走路**：打开小程序会自动同步微信步数。每步让雷龙游 0.1 米，每 100 步得 1 金币。
5. **每周PK**：周一 0 点到周日 20 点比本周游动距离，周日 20 点出结果。排行榜上能看到每个人的鱼缸快照，点一下可以看大图。

### 页面

| Tab | 内容 |
| --- | --- |
| 鱼缸 | 雷龙动画、生命维持状态、今日步数、背包（安装/卸下）、拖动调整装饰、在已拥有的鱼缸间切换 |
| 装饰 | 实时试装预览、按类别选装饰、调整位置和大小、底部固定结算栏 |
| 记录 | 按周查看每天步数、游动距离和金币，从领养那周开始 |
| 图鉴 | 28 种雷龙的稀有度、星级和领养概率（静态小图随包发布） |
| 每周PK | 本周PK（规则 + 排行榜）、本周奖励、今日步数、上周结果；每日 21:00 系统日历提醒 + 周日 18:00 微信订阅提醒 |

## 规则数值（`shared/rules.js`）

| 项目 | 数值 |
| --- | --- |
| 初始金币 | 1,200。买东西和重抽时会预留三件必要设备的钱（最便宜一套 640） |
| 重抽 | 50 金币/次，确认领养前可用 |
| 步数换金币 | 每 100 步 1 金币，每天最多计 20,000 步 |
| 游动距离 | 每步 0.1 米（1 万步 = 1 km）；没装齐设备时步数只给金币，不计距离，事后也不补 |
| 计步起点 | 从领养当天开始，之前的步数不算 |
| 周 PK 时间 | 周一 0 点 – 周日 20 点（北京时间）；20 点后同步的步数只给金币，不计入本周 PK |
| 周 PK 奖励 | 冠军：当周限定鱼缸 + 整套造景，或指定雷龙 + 周冠军头衔（不给金币）；第 2 名 800；第 3 名 500；其余满 3 km（3 万步）得 200 |
| 限定鱼缸顺序 | 第 1 周溪流缸，之后南美缸、潮流缸；指定雷龙奖周不占鱼缸轮换，冠军已拥有的会顺延到下一个 |
| 2026-12-21–27 冠军奖 | 史诗霜雪雷龙加入冠军鱼库，原来的鱼保留，可自由切换展示，历史步数归玩家 |
| 复核 | 当天原始步数超过 40,000 会被标记，复核前不能拿周冠军 |
| 装饰大小上限 | 沉木最大到鱼缸宽高的 80%，石头、躲避屋、水草最大 50% |
| 装饰数量 | 每缸最多 30 件 |

## 技术文档

### 架构

```
微信小程序前端 ──wx.cloud.callFunction──▶ 云函数 api（所有游戏逻辑）──▶ 云数据库
      │                                         ▲
      ├─ wx.getWeRunData → CloudID ─────────────┘（云端解密步数）
      └─ 云函数 assets → 云存储（鱼的动画图集）
定时触发器：周日 20:00 结算、周日 18:00 订阅提醒
```

- 前端只负责展示和交互，金币、领养、步数、结算全部在云函数里算，前端不能直接写数据库。
- `shared/` 是数据和规则的唯一来源，`node scripts/sync-shared.js` 会把它复制到 `miniprogram/core/` 和 `cloudfunctions/api/shared/`。
- 渲染模块 `render.js` 不依赖微信 API，在 Node 里用 node-canvas 也能出图，宣传图和截图都是这样生成的。

### 云函数 `api`

入口 `index.js` 负责 wx-server-sdk 初始化、内容安全检查（`security.msgSecCheck`）和定时触发；逻辑在 `handler.js`，通过一个 repo 接口读写数据库，测试里换成内存实现。

| action | 作用 |
| --- | --- |
| `login` | 登录/建档，返回玩家数据（含旧数据迁移） |
| `setProfile` / `rename` | 设置昵称、给雷龙起名（过内容安全检查） |
| `adopt` / `reroll` / `confirmAdopt` | 领养、重抽、确认 |
| `buy` / `checkout` | 单件购买 / 试装后统一结算 |
| `useFish` | 在已拥有雷龙之间切换当前鱼，不改变步数和金币 |
| `install` / `remove` / `layout` | 从背包安装、卸下到背包、保存摆放位置 |
| `useTank` | 切换到已拥有的鱼缸 |
| `syncSteps` | 解密微信运动数据，换算金币和游动距离 |
| `records` | 某一周的每日步数记录 |
| `dailyRank` / `weeklyRank` / `lastWeek` | 今日步数榜、本周 PK 榜（含本周奖励鱼缸）、上周结果 |
| `remindMe` | 记录本周已订阅周日提醒 |

独立定时云函数（各自的 `config.json`）：
- `settlement` / `weeklySettle`：每 10 分钟检查已截止的最新一周；周日 20:00 起结算，异常可续跑。排名先冻结，金币、鱼缸和唯一奖励记录在事务内原子写入。
- `reminder` / `weeklyRemind`：周日窗口内检查，实际发送仅限北京时间 18:00–20:00，成功后记录本周已发。
- `api` 的 `lastWeek` 在尚未结算时尝试调用 `settlement` 补结算。

### 云函数 `assets`

随函数打包 28 种鱼的动画图集和转身图集（webp，约 11 MB），第一次请求时上传到云存储 `channa/fish/` 并返回 fileID。前端下载后缓存在本地用户目录。

### 数据库集合

| 集合 | 内容 |
| --- | --- |
| `users` | 玩家：昵称、金币、雷龙、鱼缸（样式 + 装饰）、背包、已拥有鱼缸、头衔、订阅周 |
| `steps` | 每人每天的步数和计入数（`day` + `counted` 建索引） |
| `weeks` | 每人每周的游动距离和复核标记（`week` + `distance` 建索引） |
| `settlements` | 每周结算结果（领奖台、本周奖励鱼缸） |
| `settlementPlans` | 截止后冻结的周排名与奖励计划，供中断后续跑 |
| `rewards` | 每人每周的奖励记录 |
| `ledger` | 金币流水：每次变动的数额、余额、原因、日期、周 |

集合会在第一次写入时自动创建，权限设成「仅管理端可读写」。

### 目录

```
miniprogram/
  core/render.js       Canvas 2D 渲染：鱼缸、造景、灯光、鱼的动画（平台无关）
  core/view.js         canvas 节点、DPR、离屏 canvas、30fps 循环
  core/api.js          调用云函数、微信运动授权、订阅提醒
  core/assets.js       从云存储下载鱼图并缓存
  core/data.js|rules.js  由 shared/ 同步，不要直接改
  images/dex/          图鉴静态小图（28 张）
  images/tab/          底栏像素图标
  pages/               adopt 领养 · tank 鱼缸 · shop 装饰 · records 记录 · dex 图鉴 · rank 每周PK
cloudfunctions/api     游戏 API（不再负责定时任务）
cloudfunctions/settlement  周 PK 结算、失败恢复、幂等发奖
cloudfunctions/reminder    微信订阅提醒（remind.config.js 填模板）
cloudfunctions/assets  鱼的图集，自动传到云存储
shared/                物种、概率、装饰、鱼缸样式、数值规则
scripts/sync-shared.js 同步 shared/
tests/                 后端规则测试和渲染冒烟测试
tools/mock-screens/    模拟账户 + 页面截图生成（README 用）
docs/screenshots/      README 截图
```

## 部署

1. 用微信开发者工具打开本目录，`project.config.json` 填 AppID，`miniprogram/config.js` 填云环境 ID。
2. 右键 `cloudfunctions/assets` →「上传并部署：云端安装依赖」。
3. 部署 `api`、`settlement`、`reminder` 三个函数。部署后二者的触发器需在云端实际存在，建议使用 CloudBase CLI `fn trigger create` 并通过调用日志验证。`reminder` 的微信云调用权限需通过微信开发者工具上传 `config.json` 生效。不要在 `api` 保留旧的触发器。
4. 数据库建索引：`steps` 上 `day` 升序 + `counted` 降序；`weeks` 上 `week` 升序 + `distance` 降序。
5. 小程序后台用户隐私保护指引里勾选「微信运动步数」和「昵称、头像」。
6. 上传代码，设为体验版。

只改了前端时，拉代码后重新上传即可。改了 `shared/` 或云函数后，要先 `node scripts/sync-shared.js`，再重新部署 `api`。

### 周日 PK 提醒（订阅消息）

1. 小程序后台 →「功能 → 订阅消息」选一个一次性模板（例如「活动提醒」，含活动名称、截止时间、备注）。
2. 模板 ID 填进 `miniprogram/config.js` 的 `remindTmplId` 和 `cloudfunctions/reminder/remind.config.js` 的 `tmplId`，`data` 字段名改成模板实际的字段。
3. 重新部署 `reminder`，确认微信云调用权限及定时触发器。微信规定一次同意只能发一条，所以每周要重新订阅。

## 开发与测试

```
node --test tests/game.test.js   # 29 个后端规则测试
node scripts/sync-shared.js      # 改完 shared/ 后同步
```

重新生成 README 截图（需要 node-canvas 和 Playwright；鱼图要先把 `cloudfunctions/assets/fish/*.webp` 转成 png 放进 `FISH_PNG` 目录）：

```
FISH_PNG=/path/to/fish-png node tools/mock-screens/shots.js
```

模拟玩家、鱼、造景和每天的步数写在 `tools/mock-screens/seed.js` 里，改那里就能换数据。

## 已知问题

- 微信不允许服务端定时拉步数，步数要等玩家打开小程序才同步；周日 20 点前没打开的步数赶不上当周 PK，所以有 18:00 提醒。
