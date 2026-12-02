# 潮语 Tide 主页更新与「意见与建议」功能设计

日期：2026-12-02
状态：待确认

## 意图与背景

潮语 Tide 近期已合入多项重要功能（对话内当场纠错重说闭环、按用途独立选择 AI 模型与多配置管理，以及今日五分钟练习、收藏表达、可调接话等待时长），当前静态主页（`website/`，创建于 2026-11-30）尚未完整呈现这些能力。

同时，参照 `tcube.gd306.cn/feedback.html` 的线上形态，需要为潮语新增一套完整的「意见与建议」能力：用户无需登录即可在官网提交反馈、为社区建议点赞 `+1` 同求，并可私密留下联系方式；开发者可在后台查看联系方式、更新处理状态并发布官方回复。

## 目标、非目标与底线

### 目标

1. **主页内容更新（`website/index.html`、`website/app.js`、`website/style.css`）**
   - 完整同步中英双语内容，清晰呈现最新特性：对话内纠错重说闭环、按用途选模型（语音通话模型 vs 词汇释义模型 + 设备语音路径选择）、今日五分钟练习、收藏表达、纠错本场景回顾与 5/10/20/30 秒接话停顿调节。
   - 在顶部导航栏和页脚增加「意见反馈 / 意见与建议」入口，保持与 `tcube.gd306.cn` 一致的视觉体验。
2. **「意见与建议」独立前端页面（`website/feedback.html`、`website/feedback.css`、`website/feedback.js`）**
   - 复用潮语主页设计变量，支持深浅色模式与中英双语切换，并与主页共享 `localStorage` 偏好。
   - 按潮语移动双端产品定位适配平台选项为 `ALL / iOS / Android`（自动识别移动端平台），并提供潮语专属的占位示例、一键模板与快捷标签。
   - 实现草稿自动保存、相似反馈防重提示、搜索筛选、最新/最热排序、`+1` 同求、状态标签、开发者回复气泡以及后端不可用时的清晰降级提示。
3. **仓库内独立轻量反馈后端（`server/feedback/`）**
   - 独立于现有可选的 `server/accounts` 与 `server/gateway`，提供与前端契约匹配的 `/api/feedback` 公共接口和受 Token 保护的 `/api/admin/feedback` 管理接口。
   - 使用 Node.js >= 22 原生模块（`node:http`、`node:sqlite`、`node:crypto`、`node:test`），零第三方运行时依赖，附带 Docker / Nginx 部署参考及完整的自动化测试。

### 非目标

- 不修改 iOS / Android 客户端代码、不启用应用内账户登录/云同步/托管内购，不改动 `server/accounts` 与 `server/gateway`。
- 不在本任务中执行线上生产服务器部署（遵循 `AGENTS.md`：部署需另行明确授权并配备份/回滚）。
- 不重新拍摄真机 App 截图；复用现有 4 张双语截图，并以原生风格交互式演示卡片呈现新增的对话内纠错重说能力。
- 本次不修改 `README.md` / `README-CN.md`（若后续需要可单独同步）。

### 底线（Anti-goals）

- **私密信息零泄露**：任何公共接口响应（列表、创建回包、点赞回包）绝不得返回用户的 `contact` 字段、原始 IP 或投票者哈希。
- **跨页体验不断裂**：`index.html` 与 `feedback.html` 必须统一使用 `tide-theme` 和 `tide-lang`，切换主题或语言后跨页保持一致。
- **静态预览不崩溃**：在纯静态打开或后端暂未部署时，`feedback.html` 不得白屏或误报「暂无反馈」，必须展示可读的服务不可用提示并提供 GitHub Issues 备用入口。
- **安全与仓库清洁**：所有用户输入均通过 `textContent` 渲染防止 XSS；不向仓库提交任何真实管理密钥、线上数据库文件或运行日志。

## 方案选择

在确定后端承载方式时评估了三种方案：

1. **方案 A（已选）：前端 `website/feedback.*` + 仓库内独立轻量后端 `server/feedback/`**
   - 优点：体验与 `tcube.gd306.cn` 完全对齐，仓库内可独立开发、测试、验证前后端闭环，平台字段（`ALL / iOS / Android`）和统计字段天然匹配潮语，且与 `accounts`/`gateway` 零耦合。
   - 权衡：上线到 `tide.gd306.cn` 时需额外部署一个轻量容器或 systemd 进程并配置 Nginx 反代 `/api/feedback`。
2. **方案 B（未选）：仅写前端并复用服务器已有的 T-Cube 反馈后端**
   - 权衡：T-Cube 后端平台枚举为 `ALL / Win / Mac` 且统计字段为 `win / mac`，跨项目耦合高，且本仓库无法独立运行验证。
3. **方案 C（未选）：纯静态跳转 GitHub Issues**
   - 权衡：免部署，但无法支持免登录提交、私密联系方式收集和站内 `+1` 同求墙。

## 详细设计

### 一、主页更新（`website/`）

1. **导航与页脚**
   - 顶部 `<nav>` 保持现有锚点（体验、主题、架构、安装）并在末尾新增 `feedback.html` 入口（中文「意见反馈」、英文 `Feedback`）。
   - **移动端可见性（实施决定）**：现有样式在 `<= 1024px` 隐藏 `.nav-inner nav`；考虑到潮语以 iOS/Android 移动访客为主，在 `.nav-actions` 中增加一个仅在 `<= 1024px` 显示的紧凑「反馈」图标按钮指向 `feedback.html`（并在安装区支持链接 `.download-support` 与页脚同时提供入口），确保手机端无需滚动到页脚也能一键进入。
   - 页脚 `.footer-top` 右侧扩展为 `.footer-links`，包含「意见与建议 →」（`feedback.html`）与 `gd306.cn ↗`，补齐对应 CSS 样式。
2. **Hero 区域**
   - 更新副标题与说明文案，准确涵盖实时双语语音对话、对话内纠错重说、情境查词与按用途选模型（BYOK + 本地优先）。
   - 保留现有 3 个阶段预览标签（实时对话 / 主题网格 / 词汇速译）和粒子轨道背景，并将 `captionTalk` 同步更新为体现纠错重说与双语字幕。
3. **Bento 体验网格**
   - **Bento 1（Span 12 · 语音与对话）**：更新特性要点，明确 5 / 10 / 20 / 30 秒可调接话等待、原生实时语音流（OpenAI WebRTC、GLM / Gemini WebSocket）与「设备识别 + 文本模型 + 离线 TTS」双路径自由选择。
   - **新增 Bento（Span 12 · 对话内纠错重说与日常练习）**：
     - 左侧文案涵盖：对话中发现明确错误自动示范并邀请当场重说（允许跳过、最多两次温和提示、接受等价正确表达）、带对话上下文自动存入纠错本的场景化复习、今日五分钟练习与收藏表达、严谨区分辅助模仿与独立掌握。
     - 右侧内置一个轻量交互式「纠错重说流程预览」组件（不依赖新截图），支持点击在「发现错误 → 温和示范 → 等价重说通过 / 跳过继续 → 存入纠错本」状态间切换，直观展示工作流。
   - **Bento 2（Span 6 · 词汇页即时翻译）**：补充说明词汇释义与快捷翻译可由独立的「词汇释义模型」驱动，仍不干扰生词掌握度评分。
   - **Bento 3（Span 6 · 纸页 / 夜读 / 林间主题）**：保持现有交互式色板预览与截图。
   - **Bento 4（Span 12 · 本地优先、多模型配置与 BYOK）**：保留 4 张隐私/控制权卡片，更新内容以体现「同一入口管理多套模型/自定义端点配置」「按用途分别绑定语音通话模型与词汇释义模型」「按实际目标服务商独立确认 AI 数据处理许可」「JSON 备份包含对话、词汇、收藏与纠错记录（不含密钥与配置列表）」。
4. **架构与能力矩阵（6 卡片 3×2 网格）**
   - 卡片 1：`WebRTC / WS` · 原生实时语音（OpenAI / Gemini / 智谱 GLM，保持原生转写回合边界与断线重连）
   - 卡片 2：`Device Voice` · DeepSeek 与自定义端点（任意 OpenAI 兼容端点 + 设备识别/离线 TTS，可调节 5–30 秒接话等待）
   - 卡片 3：`Routing` · 按用途选择 AI 模型（独立指定语音通话模型与词汇释义模型，互不覆盖、按目标隔离密钥与许可）
   - 卡片 4：`Repair` · 对话内纠错与重说（每轮最多纠正一处明确错误，当场复述并带上下文自动归档至纠错本）
   - 卡片 5：`Practice` · 今日五分钟与 11 语种双语（独立学习/释义语言、今日五分钟练习、收藏表达与历史双语搜索）
   - 卡片 6：`Verified` · 共享契约与回归验证（Swift 6 与 Kotlin Compose 共享教学契约、档案恢复与跨端自动化校验）
5. **技术折叠说明与 FAQ**
   - 在技术折叠面板中更新语音路径选择、多模型独立配置与删除/迁移行为、纠错快照随原句修改/删除自动清理等细节。
   - 在 FAQ 中新增一条关于「可以为语音对话和查词翻译分别选不同模型吗？」及「对话内纠错会打断聊天或当作发音评分吗？」的解答（保持总计 5–6 条精炼 FAQ）。
6. **缓存版本与双语一致**
   - 统一更新 `style.css` / `app.js` 引用版本号（如 `?v=20261202-1`），确保 `index.html` 中所有 `data-i18n` 与 `app.js` 词典一一对应。

### 二、「意见与建议」前端（`website/feedback.*`）

1. **页面结构与视觉**
   - 复刻 `tcube.gd306.cn/feedback.html` 的两栏玻璃拟态工作台布局（左栏 sticky 智能表单 `500px`，右栏社区反馈墙 `1fr`，`<= 980px` 折为单栏），直接引用 `style.css` 的设计变量与顶部悬浮导航/页脚。
   - Hero 统计条包含：全部反馈、功能需求、问题修复、以及平台分布（`iOS · Android · ALL`）。
2. **表单字段与智能辅助**
   - 反馈类型（4 选 1）：`feature`（功能需求）、`bug`（问题反馈）、`ux`（体验优化）、`other`（其他建议）。
   - 适用平台（3 选 1）：`ALL`（全平台）、`iOS`、`Android`。页面初始化时检测 UA（iPhone/iPad/iPod 及触摸屏 MacIntel → `iOS`；Android → `Android`；其余 → `ALL`），仅当识别出 `iOS` 或 `Android` 时展示自动识别徽章。
   - 标题（2–120 字）+ 实时本地相似反馈匹配（中文 2-gram + 英文词切分，最多展示 3 条相似反馈并可直接点 `▲` 同求）。
   - 详细说明（5–4000 字）+ 随类型联动的一键结构模板和潮语场景快捷标签（如语音通话、纠错重说、模型配置、字幕/翻译、备份迁移、主题显示、停顿等待、安装部署等）。
   - 选填字段：应用版本/系统环境（最多 32 字，如 `iOS 26.1 / Android 15`）与联系方式（最多 160 字，明示仅开发者后台可见）。
   - 蜜罐隐藏字段 `website`；本地草稿自动保存至 `localStorage`（键 `tide-feedback-draft-v1`），提供清空按钮；支持 `⌘/Ctrl + Enter` 提交。
3. **社区反馈墙**
   - 平台筛选（全部 / ALL / iOS / Android）、排序（最新 / 最热）、关键词搜索（240ms 防抖）、类型下拉筛选。
   - 每张卡片展示点赞按钮（含 `aria-pressed` 与实时计数）、类型标签、平台标签、可选版本标签、状态标签（待评估 / 已规划 / 开发中 / 已完成）、相对时间、标题、正文及可选的「开发者回复」气泡。
   - 请求 `/api/feedback` 失败时，在右侧墙展示可读的降级卡片（提示服务暂时不可用或本地预览未启动后端，并给出 GitHub Issues 跳转链接）。

### 三、独立轻量反馈后端（`server/feedback/`）

1. **技术选型与目录**
   - Node.js >= 22 ESM（`"type": "module"`），零第三方运行时依赖，仅使用 `node:http`、`node:sqlite`（WAL 模式）、`node:crypto`、`node:fs`、`node:path`、`node:url`、`node:test`。
   - 结构：`package.json`、`.env.example`、`README.md`、`Dockerfile`、`compose.yaml`、`deploy/nginx-feedback.conf`、`src/{config,db,app,main}.mjs`、`tests/feedback.test.mjs`。
2. **数据库结构（SQLite）**
   - `feedback_items`：
     - `id INTEGER PRIMARY KEY AUTOINCREMENT`
     - `kind TEXT NOT NULL CHECK(kind IN ('feature','bug','ux','other'))`
     - `platform TEXT NOT NULL CHECK(platform IN ('ALL','iOS','Android'))`
     - `title TEXT NOT NULL`
     - `description TEXT NOT NULL`
     - `app_version TEXT NOT NULL DEFAULT ''`
     - `contact TEXT NOT NULL DEFAULT ''`
     - `status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','planned','in_progress','done'))`
     - `upvotes INTEGER NOT NULL DEFAULT 0`
     - `admin_reply TEXT NOT NULL DEFAULT ''`
     - `admin_reply_at TEXT`
     - `hidden INTEGER NOT NULL DEFAULT 0`
     - `created_at TEXT NOT NULL`
     - `updated_at TEXT NOT NULL`
   - `feedback_votes`：
     - `item_id INTEGER NOT NULL REFERENCES feedback_items(id) ON DELETE CASCADE`
     - `voter_hash TEXT NOT NULL`
     - `created_at TEXT NOT NULL`
     - `PRIMARY KEY (item_id, voter_hash)`
3. **接口契约**
   - `GET /healthz` → `200 { "ok": true }`
   - `GET /api/feedback?platform=&kind=&sort=recent|top&q=&limit=40`
     - 过滤 `hidden = 0`；`limit` 约束在 `1..100`；`sort=top` 按 `upvotes DESC, id DESC`，默认 `recent` 按 `id DESC`；`q` 对 `title`、`description` 做大小写不敏感子串匹配。
     - **投票者 Cookie 签发时机（实施决定）**：若请求未携带 `tide_fb_vid` Cookie，本次 `GET` 立即下发 `Set-Cookie: tide_fb_vid=<random>; HttpOnly; SameSite=Lax; Path=/`（正常浏览器首屏加载后即持有 Cookie），同时本次响应中的 `voted` 字段回退按 `HMAC-SHA256(salt, "ip:" + ip)` 检查。
     - 返回 `{ items, stats }`：`items` 每项仅含公开字段（`id, kind, platform, title, description, app_version, status, upvotes, voted, admin_reply, admin_reply_at, created_at`）；`stats` 为全部可见反馈的汇总 `{ total, bug, feature, ux, other, all_platform, ios, android }`。
   - `POST /api/feedback`
     - 限制 JSON 请求体 `<= 32 KiB`。
     - 蜜罐字段 `website` 非空时返回 `200 { ok: true, ignored: true, contact_saved: false }` 且不写入数据库。
     - 校验：`title` 去首尾空白后长度 `< 2` 返回 `400 { error: "title_too_short" }`，`> 120` 返回 `400 { error: "title_too_long" }`；`description` `< 5` 返回 `400 { error: "description_too_short" }`，`> 4000` 返回 `400 { error: "description_too_long" }`；非法 `kind` 或 `platform` 返回 `400 { error: "invalid_input" }`；`app_version` 裁剪/限制 `<= 32`，`contact` 限制 `<= 160`。
     - 限流：按客户端网络地址内存滑窗限制（默认每 10 分钟最多 5 次提交、每小时最多 15 次），超限返回 `429 { error: "rate_limited" }`。
     - 写入成功返回 `201 { item, contact_saved }`（`item` 不含 `contact`），若请求未携带投票者 Cookie 则一并下发 `tide_fb_vid`。
   - `POST /api/feedback/:id/upvote`
     - 仅对存在且 `hidden = 0` 的条目生效，否则返回 `404 { error: "not_found" }`。
     - **无歧义的投票者身份规则（实施决定）**：若请求携带有效 `tide_fb_vid` Cookie，则按 `HMAC-SHA256(salt, "vid:" + vid)` 计票（同局域网多设备不冲突）；若请求未携带该 Cookie（如拒绝 Cookie 的脚本或直接调用接口），则按 `HMAC-SHA256(salt, "ip:" + ip)` 计票且**不在该响应中新签发冲突的 `vid` Cookie**，既防止丢弃 Cookie 无限刷票，也保证同一客户端再次请求能幂等取消。原子更新 `feedback_votes` 与 `feedback_items.upvotes`。
     - 按 IP 对点赞做宽松限流（默认每分钟 60 次），超限返回 `429`。
     - 返回 `200 { id, upvotes, voted }`。
   - **开发者管理接口**（需配置 `FEEDBACK_ADMIN_TOKEN`，请求头 `Authorization: Bearer <token>`，使用 `timingSafeEqual` 比对；未配置 Token 时统一返回 `503 { error: "admin_not_configured" }`）：
     - `GET /api/admin/feedback?status=&include_hidden=1&limit=100`：返回含 `contact`、`hidden`、`updated_at` 的完整列表与统计。
     - `PATCH /api/admin/feedback/:id`：可更新 `status`、`admin_reply`（非空更新 `admin_reply_at` 为当前 ISO 时间；传空字符串清空回复与时间）、`hidden`（0/1）。
     - `DELETE /api/admin/feedback/:id`：永久删除指定记录及其投票。
4. **安全、代理拓扑与运维配置**
   - 环境变量（见 `.env.example`）：`HOST`（默认 `127.0.0.1`）、`PORT`（默认 `8787`）、`FEEDBACK_DB_PATH`（默认 `./data/feedback.sqlite`）、`FEEDBACK_HASH_SALT`（必填或启动时生成临时随机值并告警，生产建议显式配置 32 字节随机串）、`FEEDBACK_ADMIN_TOKEN`（可选，配置后开启管理接口）、`TRUST_PROXY`（默认 `false`）、`COOKIE_SECURE`（默认 `true`，本地 HTTP 调试可设 `false`）、`FEEDBACK_STATIC_DIR`（可选，仅用于本地一体预览托管 `website/`，默认关闭）。
   - **客户端 IP 提取规则（对齐现有 `server/accounts/deploy/nginx.conf`）**：沿用同仓库既有的单层 Nginx 反代规范（`proxy_set_header X-Real-IP $remote_addr;` 覆盖客户端自带头）。仅当 `TRUST_PROXY=true` 且直连对端地址为本机回环（`127.0.0.1` / `::1` / `::ffff:127.0.0.1`）时，才信任 Nginx 覆盖写入的 `X-Real-IP`（绝不读取易被伪造的客户端最左 `X-Forwarded-For`）；若日后在 Nginx 前接入 CDN，在 `deploy/nginx-feedback.conf` 中附注 `set_real_ip_from` 配置示例，由 Nginx 统一清洗后再覆盖 `X-Real-IP`。
   - 提供 `deploy/nginx-feedback.conf` 展示如何将 `tide.gd306.cn` 静态目录与 `/api/feedback` 反代整合，以及在 Nginx 层隐藏或限制 `/api/admin/` 仅内网/授权访问。

## 留给实施者的决定

- 主页交互式「纠错重说演示卡片」的具体视觉排布、微动效节奏及示例句选择（保持中英自然、与潮语真实场景一致）。
- `feedback.css` 中各标签色值在亮/暗模式下的对比度微调。
- SQLite 索引细节与自动化测试用例的组织方式（覆盖公共 CRUD、隐私隔离、蜜罐、限流、点赞切换幂等、搜索筛选排序、管理接口鉴权与回复更新、可选静态托管路径穿越防护）。

## 验证计划与 CI 集成

1. `server/feedback` 自动化测试：`node --test server/feedback/tests/feedback.test.mjs` 全部通过。
2. 静态前端常驻校验脚本（**实施决定**）：新增 `tools/check_website.mjs`，自动校验 `website/app.js`、`website/feedback.js` 语法以及 `index.html`、`feedback.html` 全部 `data-i18n` / `data-fb-i18n` 键的中英覆盖一致性。
3. **CI 集成（对齐 `AGENTS.md`）**：在 `.github/workflows/checks.yml` 中新增轻量的 `website-and-feedback` job（Node 22，无需安装外部依赖），运行 `node tools/check_website.mjs` 与 `npm test`（`server/feedback`）。
4. 本地端到端验证：通过 `FEEDBACK_STATIC_DIR=../../website COOKIE_SECURE=false` 启动本地测试实例，验证主页与反馈页访问、提交/防重/筛选/排序/点赞/管理回复全链路正常（测试数据写入临时目录，验收后清理，不污染仓库）。
5. 现有仓库检查不受破坏（相关工具测试与 `git status` 清洁检查）。

## 设计检查记录

2026-12-02：独立实施可行性自检共提出 4 项问题（点赞 Cookie/IP 回退一致性、`TRUST_PROXY` 客户端 IP 提取规则、移动端 `<= 1024px` 反馈入口可见性、CI 集成范围），均已结合仓库现有 `server/accounts/deploy/nginx.conf`、`.github/workflows/checks.yml` 与 `AGENTS.md` 明确收敛并写入正文，无剩余关键未决项。
