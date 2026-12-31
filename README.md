# 钱米 AI 课堂 · 新年上上签

一个面向微信链接和二维码传播的自助抽签祝福体验。学员打开链接就能为自己摇一支 2027 羊年好运签，不需要姓名、班级或登录；抽完可以保存带二维码的祝福卡，或者复制带链接的祝福语继续送给朋友。

## 在线体验

- 手机抽签页（WorkBuddy 在线版）：<https://new-year-lucky-draw-15557.app.workbuddy.host/?sharecode=C2XX6OMFVP>
- 手机抽签页（GitHub Pages）：<https://pinkmodai.github.io/qianmi-2027-lucky-draw/>
- GitHub 仓库：<https://github.com/pinkmodai/qianmi-2027-lucky-draw>
- WorkBuddy 在线版二维码：`发布物/2027羊年上上签二维码-WorkBuddy.png`
- GitHub Pages 二维码：`发布物/2027羊年上上签二维码.png`

WorkBuddy 在线版由 Node 服务托管，链接里的 `sharecode` 是访问凭证，转发时必须完整保留。GitHub Pages 提供静态页面，已经支持抽签、背景音乐、保存分享图、复制祝福和再次传播。匿名人数/摇签次数大屏依赖本项目的 Node.js 与 SQLite 服务，GitHub Pages 上不计数；WorkBuddy 在线版已带统计接口，大屏地址为 `https://new-year-lucky-draw-15557.app.workbuddy.host/dashboard.html?sharecode=C2XX6OMFVP`。

## 用户体验

- 面向用户只呈现祝福、仪式感和分享，不展示签文库存、编号、收集百分比或剩余数量
- 首页签筒上方实时显示「已有 N 位朋友抽到新年好运 · 累计传递 M 次新年祝福」：每次抽签都会记录一次，页面每 8 秒轮询更新，自己抽签时数字即时 +1 并与服务端校准；没有统计接口的静态托管会自动隐藏，不显示假数字
- 钱米 AI 课堂品牌出现在页头、品牌故事区、结果页与导出的祝福卡中
- 签筒摇签、悬浮签图扇面、指针视差、磁吸按钮、签轴展开、金红粒子、主题配乐与可选抽签音效
- 结果页展示动态二维码；导出的祝福卡内置同一二维码，让下一位朋友可以直接扫码继续抽
- 一键复制带邀请链接的祝福语
- “我的好运收藏”只展示用户已经接住的好运，不展示未抽签位
- 无需登录或填写个人信息，抽签记录保留在当前设备
- 手机端只保留动作与状态必需文案：隐藏与标题/按钮重复的眉题小字、装饰跑马灯及说明性副文案；结果页移除“签名牌”“操作说明”等重复小字，保留签文、徽章、同场景签名与保存/分享入口
- 手机/平板/桌面响应式布局、键盘操作、减弱动效偏好与离线缓存
- 手机首屏收紧到签筒与抽签按钮同屏，375×667 等短屏无需先寻找入口；320×568 会启用底部固定抽签按钮
- 微信内置浏览器明确走“生成好运签图片 → 长按发送给朋友或保存”的路径，不误触不稳定的系统文件分享
- 图片预览底部拆成“长按保存到手机”和“转发分享”两个独立入口，分别提示选择“保存图片”或“发送给朋友”
- 揭晓页的手机分享按钮固定在底部安全区内，查看签图、滚动签文时都能随时发给朋友
- 结果页只保留两枚徽章（场景收藏签名 + 签等）与并排的「保存 / 分享好运签」「再抽一次」（点一下直接开摇换新签，不再与上一支重复），不再显示签类、同场景签名、签文大标题与祝福语（签文已画在签图上）；手机端签图卡片按屏幕高度自适应缩放，整张签图（含上下签轴与「也送给你」页脚）首屏即可完整看到；二维码分享区排在签图下方

## 匿名运营数据、后台管理与大屏

项目内置一个零依赖的 Node.js 服务，使用本机 SQLite 记录匿名互动事件。每次访问、抽签、保存/分享、复制都会写入 `events` 表；后台管理页与运营大屏单独访问，页面只展示汇总数字。

记录内容：

- 独立匿名访客：浏览器本地生成随机标识，由服务端去重
- 摇签次数与抽签去重人数
- 保存、分享、复制等传递动作（含微信图片预览里的“长按保存到手机 / 转发分享”点击）
- 分享/复制去重人数
- 摇过多次的匿名访客数量
- 签文热度分布、最近发生的抽签与最近 30 条匿名点击明细

不记录姓名、班级、联系方式、位置或原始 IP。

后台管理页 `/admin.html` 提供：

- 页面展示数据：抽签人数 = 起始数据（默认 685）+ 真实抽签去重人数；分享人数 = 起始数据（默认 536）+ 真实分享/复制去重人数
- 起始数据可在后台修改、可一键关闭（关闭后只展示真实点击数据）；保存后写入数据库 `settings` 表，首页轮询即生效
- 真实点击数据：访客、抽签人数/次数、分享人数/次数、又抽了一次的人
- 最近 30 条匿名点击记录与签文热度排行
- 清空真实点击数据（保留起始数据）、修改管理口令
- 口令安全：口令以 scrypt 哈希存储，不再保存明文；同一 IP 每分钟最多 5 次口令错误，超出返回 429；管理接口只接受 `x-admin-token` 请求头；修改起始数据 / 清空数据 / 改口令会写入 `admin_audit` 审计表
- 接口保护：`/api/event` 按匿名访客（45 次/分）与 IP（600 次/分）做了内存限速；所有响应带安全头（CSP、nosniff、Referrer-Policy 等）；静态文件启用 ETag/304 与 gzip 压缩，并改为白名单访问（只允许页面、脚本、样式与 `assets/`）

## 运行

需要 Node.js 22 或更高版本。项目没有第三方安装依赖。

推荐直接运行发布目录（与线上完全一致）：

```powershell
cd "E:\新年上上签\上上签盲盒\发布物\在线发布"
node server.js
```

也可以在项目根目录执行 `node server.js`：静态服务已改为白名单，只提供页面、脚本、样式与 `assets/`，`data/`、`备份/`、`源素材/`、`.git/` 等都会返回 404。

然后打开：

- 学员端：`http://127.0.0.1:4173/`
- 后台管理：`http://127.0.0.1:4173/admin.html`（默认管理口令 `qianmi2027`）
- 运营大屏：`http://127.0.0.1:4173/dashboard.html`
- 活动海报生成器：`http://127.0.0.1:4173/poster.html`

首次启动会在 `data/analytics.sqlite` 创建匿名数据库，并写入默认起始数据（抽签 685 人、分享 536 人）与默认管理口令（scrypt 哈希存储）；之后再重启不会覆盖后台改过的数值。

生产环境建议设置后台口令（环境变量优先于后台修改的口令）：

```powershell
$env:SSQ_ADMIN_TOKEN="替换成你的口令"
$env:SSQ_DB_PATH="E:\data\qianmi-blessing.sqlite"
node server.js
```

未设置 `SSQ_ADMIN_TOKEN` 时使用数据库里的管理口令（默认 `qianmi2027`，进入后台后可在“数据管理”修改）；后台管理与运营大屏都要求输入口令，且只接受 `x-admin-token` 请求头（不再支持 `?token=` 查询参数）。

### 发布与资源脚本

```powershell
npm run release     # 白名单同步运行文件到 发布物/在线发布（部署目录）
python scripts/build-mobile-assets.py             # 生成 36 张 WebP 缩略图与 woff2 字体子集（需 Pillow + fontTools + brotli）
node scripts/generate-share-cards.mjs "<正式分享链接>"  # 预渲染 36 张带二维码的成品分享卡（需 playwright 与本地服务）
npm run lint        # ESLint 检查（eslint.config.js）
npm test            # 服务端 API 单元测试（node --test tests/server.test.mjs）
NODE_PATH=<playwright 所在 node_modules> node scripts/smoke-test.mjs "<本地或线上地址>"  # 17 项浏览器冒烟
```

前端已拆为原生 ES Modules：`app.js`（装配与流程编排）、`shared/fortunes.js`（36 支签文单一数据源，服务端同名导入）、`src/scenes.js`（场景/收藏签名）、`src/analytics.js`（匿名统计、好运接力、本人播报）、`src/audio.js`（配乐与音效）、`src/share-card.js`（二维码与 Canvas 成品卡）、`src/utils.js`（环境判断、分享链接、回执计数）。GitHub Actions（`.github/workflows/ci.yml`）在每次 push/PR 跑 lint、API 单测与浏览器冒烟。后台新增：近 7 日趋势、点击明细分页/类型筛选、导出 CSV/JSON、数据库备份（`/data/backups`）、分享意向点击（微信内保存/转发点击单独计 `share_cue`，不计入对外分享人数）。

- 分享链接（结果页二维码、复制祝福、成品卡二维码、海报页默认地址）会自动保留 `sharecode` 与 `v` 参数。
- 更换正式域名或 sharecode 后，需重新执行 `generate-share-cards.mjs` 生成成品卡（`assets/cards/01.jpg`–`36.jpg`）；微信内图片预览使用成品卡，缺失时自动回退原签图。

## 微信与小程序

当前版本已经适合通过微信群链接、普通网页二维码打开，也支持手机调用系统分享把祝福卡发给微信好友。

原生微信小程序需要企业或个体主体的小程序 AppID、经备案并配置为业务域名的后端，以及发布审核。小程序可以原生支持：

- `onShareAppMessage`：把祝福结果页以自定义标题、图片和页面参数转发给好友或群
- `onShareTimeline`：把内容型结果页分享到朋友圈
- 后端生成小程序码，放进线下海报或祝福卡

朋友圈分享进入的是受限的“小程序单页模式”，更适合展示祝福结果；更多分享、再抽签等交互应放在好友/群分享路径中。完整判断与路线见 [WECHAT_AND_PRODUCT_STRATEGY.md](./WECHAT_AND_PRODUCT_STRATEGY.md)。

## GitHub 调研与取舍

调研时间为 2026 年 12 月，数据来自 GitHub 仓库页面及 API：

| 项目 | 当时数据 | 可借鉴之处 | 本项目取舍 |
| --- | --- | --- | --- |
| [Lucky Canvas](https://github.com/buuing/lucky-canvas) | 约 8.8k stars，Apache-2.0 | Canvas 动效、移动端 DPR、异步抽奖、前后端可控概率 | 借鉴移动端清晰度与状态控制；签筒比转盘更符合上上签仪式感 |
| [log-lottery](https://github.com/LOG1997/log-lottery) | 约 3.5k stars，MIT | Vue 3 + Three.js 的舞台化 3D 抽奖 | 借鉴聚焦式揭晓氛围；不采用年会中奖式表达 |
| [scratch-card](https://github.com/1587315093/scratch-card) | 约 163 stars，MIT | Canvas 刮开式揭晓 | 保留“揭晓”的参与感，采用展开签轴 |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) | 约 12.9k stars，ISC | 轻量高帧率庆祝粒子 | 本地打包，用于金红纸屑与“福”字落签粒子 |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 2.0.4，MIT | 浏览器本地生成二维码 | 用于结果页与祝福卡，不把分享链接发送给第三方二维码服务 |

## 品牌与内容

- 钱米 AI 课堂品牌图形来自 `钱米AI课堂LOGO导出`。36 张好运签底图已通过 Photoshop 把 250px 透明 Logo 直接合成到源图左上角，网页不再额外盖一层，右上角保持留白。
- 展示字体使用开源的 Ma Shan Zheng，本地随项目加载，不依赖在线字体服务；已用 `scripts/build-mobile-assets.py` 子集化为 woff2（手写体 71KB、Smiley Sans 72KB，原字体保存在 `源素材/字体原始文件/`）。
- 36 张签图在保留 `assets/fortune-final` 原图的前提下，另生成 280px 宽 WebP 缩略图 `assets/fortune-thumb`（合计约 1.2MB）用于首页扇面与签匣；`assets/cards` 为预渲染成品分享卡。
- `assets/fortune/01.jpg` 至 `36.jpg` 由工作区提供的 PNG 等比压缩，原图未修改。
- 背景音乐使用自有歌曲《羊年到 福气绕》的完整主副歌：从原曲 102.64 秒唱到 121.74 秒，并保留到 124.46 秒的转场伴奏，再以 21.82 秒循环播放。切点依据“纯素材剪辑之旅”项目中 faster-whisper medium 的真实演唱时间对齐结果，不采用响度峰值猜测。手机浏览器禁止自动播放，因此首次点击“抽一支新年好运签”时淡入；右上角声音按钮统一控制配乐与抽签音效。
- 移动浏览器使用 Web Audio 增益节点控制背景音乐音量，并在首次触控时同步解锁播放，兼容微信与 iPhone 对媒体元素音量属性支持不一致的情况。
- 配乐同时提供 M4A 与 MP3，微信内会监听 `WeixinJSBridgeReady` 尝试提前解锁，并以首次触控播放作为兜底。
- 页面进入时会立即尝试播放背景音乐；严格禁止自动播放的普通浏览器即使拦截成功，也会在用户首次点击签筒或页面任意位置时直接起播，不要求额外点击顶部声音按钮。
- 公开发布前，请先确认工作区原图的肖像、版权与传播范围。

第三方代码说明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
字体、图标、粒子与素材站的授权判断见 [UI_RESOURCE_REVIEW.md](./UI_RESOURCE_REVIEW.md)。
产品心理、文案语气、分享动机和去 AI 味边界见 [COPY_PLAYBOOK.md](./COPY_PLAYBOOK.md)。
最终代码、底图、原素材和上线前测试数据的归档说明见 [交付清单.md](./交付清单.md)。
公网发布、二维码海报、手机保存和微信分享边界见 [PUBLISHING.md](./PUBLISHING.md)。
本轮微信保存、背景音乐、Service Worker 和 GitHub Pages 的排障证据见 [经验沉淀与排障手册.md](./经验沉淀与排障手册.md)。
