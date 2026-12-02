"use strict";

const translations = {
    skipLink: { zh: "跳到主要内容", en: "Skip to main content" },
    brandName: { zh: "潮语 Tide", en: "Tide" },
    navExperience: { zh: "体验", en: "Experience" },
    navThemes: { zh: "主题", en: "Themes" },
    navArchitecture: { zh: "架构", en: "Architecture" },
    navInstall: { zh: "安装", en: "Install" },
    navFeedback: { zh: "意见反馈", en: "Feedback" },
    navCta: { zh: "开始使用", en: "Get Started" },
    announcement: {
        zh: "✦ 潮语 Tide · iOS 26.1+ (SwiftUI) 与 Android 8.0+ (Compose)",
        en: "✦ Tide · Native iOS 26.1+ (SwiftUI) & Android 8.0+ (Compose)"
    },
    heroTitle: {
        zh: "自然对话，\n是最好的语言老师。",
        en: "Speak naturally.\nLearn by talking."
    },
    heroDesc: {
        zh: "实时双语语音对话、当场纠错重说、每日 5 分钟语音打卡与按用途选模型。\n自带 API Key，所有学习记录与打卡日历完全留在本地设备。",
        en: "Real-time bilingual voice dialogue, guided in-conversation repair, 5-minute daily voice check-ins, and purpose-based model routing. Bring your own API key—100% local-first."
    },
    heroPrimaryCta: { zh: "AI Agent 一键安装", en: "Install via AI Agent" },
    heroSecondaryCta: { zh: "浏览 GitHub 源码", en: "View on GitHub" },
    heroMeta: {
        zh: "iOS / Android 原生客户端 · 本地优先 · BYOK · MIT 开源",
        en: "Native iOS & Android · Local-First · BYOK · MIT Open Source"
    },
    tabTalk: { zh: "实时对话", en: "Dialogue" },
    tabThemes: { zh: "主题网格", en: "Topics" },
    tabWords: { zh: "词汇速译", en: "Words" },
    tabCheckIn: { zh: "每日打卡", en: "Check-in" },
    captionTalk: {
        zh: "11 种语言双语字幕，发现明确错误自动示范并邀请当场重说。",
        en: "Bilingual captions across 11 languages with live voice and guided in-dialogue correction."
    },
    captionThemes: {
        zh: "紧凑的日常话题网格，一键开启贴近生活的沉浸对话。",
        en: "Curated everyday themes to start natural conversations effortlessly."
    },
    captionWords: {
        zh: "生词本搭配顶部紧凑即时翻译，即查即用不污染复习数据。",
        en: "Saved vocabulary paired with inline quick translation that stays independent of review stats."
    },
    captionCheckIn: {
        zh: "每日 5 分钟语音通话打卡，跨语种自动累计时长并点亮连续打卡日历。",
        en: "5-minute daily voice check-in with cross-language call tracking and a monthly streak calendar."
    },
    expTitle: {
        zh: "沉浸开口，\n把每一次对话变成积累。",
        en: "Immersion first.\nEvery conversation builds fluency."
    },
    expSubtitle: {
        zh: "从原生低延迟语音流到当场纠错重说闭环，从多模型按用途协同到每日五分钟复习，一切围绕自然交流设计。",
        en: "From native low-latency audio streaming to contextual correction rehearsal and purpose-routed models, every detail keeps you in the flow."
    },
    bento1Eyebrow: { zh: "VOICE & DIALOGUE", en: "VOICE & DIALOGUE" },
    bento1Title: {
        zh: "原生实时语音，\n按需切换设备语音路径。",
        en: "Native real-time voice,\nor on-device voice on demand."
    },
    bento1Desc: {
        zh: "接入 OpenAI WebRTC 与 GLM / Gemini WebSocket 原生实时音频流并清晰保持转写回合边界；使用 DeepSeek、自定义端点或希望精确指定文本模型通话时，可切换至「设备语音识别 + 文本模型 + 离线 TTS」。",
        en: "Stream native OpenAI WebRTC and GLM/Gemini WebSockets with clean turn boundaries, or switch to on-device speech recognition, your chosen text model, and offline TTS for DeepSeek, custom endpoints, or exact text-model voice calls."
    },
    bento1Li1: {
        zh: "学习语言与释义母语独立解耦，支持 11 种语言双语字幕与历史双语搜索。",
        en: "Decoupled learning & explanation languages across 11 languages, plus bilingual history search."
    },
    bento1Li2: {
        zh: "设备语音支持 5 / 10 / 20 / 30 秒四档接话等待，思考停顿不再被抢答打断。",
        en: "Configurable 5 / 10 / 20 / 30s pause tiers for device voice so thinking pauses aren't cut short."
    },
    bento1Li3: {
        zh: "轻触对话中任意单词即时查义，随时切换键盘打字保持交流流畅。",
        en: "One-tap contextual word lookup and instant keyboard fallback in quiet spaces."
    },
    haloSpeaking: { zh: "潮语正在回应 · 声波演示", en: "Tide is speaking · Halo preview" },
    haloListening: { zh: "正在聆听你的发音 · 声波演示", en: "Listening to your voice · Halo preview" },
    haloIdle: { zh: "安静等待中 · 声波演示", en: "Standing by · Halo preview" },
    haloBtn: { zh: "切换状态", en: "Cycle state" },
    themesAlt: { zh: "潮语对话主题网格界面", en: "Tide compact conversation theme grid" },
    repairEyebrow: { zh: "REPAIR & PRACTICE", en: "REPAIR & PRACTICE" },
    repairTitle: {
        zh: "当场纠错重说，\n带着语境存入纠错本。",
        en: "Repair mistakes in the moment.\nKeep the context to review."
    },
    repairDesc: {
        zh: "不再只是聊完就忘。对话中出现明确的语法或用词错误时，潮语每轮最多聚焦一处给出示范并温和邀请你再说一次；可随时跳过继续原话题，也可以用等价正确表达通关。",
        en: "When a clear grammar or word-choice slip happens, Tide focuses on at most one point per turn, models the natural phrasing, and invites you to try again—accepting equivalent correct phrasing or a one-tap skip."
    },
    repairLi1: {
        zh: "纠错记录自动保留当时话题、相邻对话上下文与你的重说反馈，回顾时先看场景尝试再展答案。",
        en: "Corrections auto-save with the topic, surrounding turns, and your retry feedback for recall-first review."
    },
    repairLi2: {
        zh: "配合「今日五分钟练习」与「收藏表达」，把高频易错点和地道句式无缝接入日常复习。",
        en: "Pairs with Daily 5-Minute Practice and Saved Expressions to turn daily slips into lasting habits."
    },
    repairLi3: {
        zh: "严谨区分学习证据：当场跟读计作辅助练习（assisted），绝不虚高独立口语掌握度。",
        en: "Honest mastery tracking: immediate retries count as assisted practice, never inflated independent recall."
    },
    repairTopic: { zh: "话题 · Weekend Travel", en: "Topic · Weekend Travel" },
    repairTab0: { zh: "1. 纠正示范", en: "1. Model" },
    repairTab1: { zh: "2. 当场重说", en: "2. Repeat" },
    repairTab2: { zh: "3. 存入纠错本", en: "3. Saved" },
    repairRoleYou: { zh: "你刚才说", en: "You said" },
    repairRoleCoach: { zh: "潮语示范 · 每轮最多 1 处", en: "Tide model · max 1 per turn" },
    repairStep0Note: {
        zh: "描述昨天发生的事用一般过去时 went。试着自己再说一遍，或点「跳过，继续聊」。",
        en: "Use the past tense “went” for yesterday. Try saying it again, or tap Skip to stay on topic."
    },
    repairRoleRetry: { zh: "你的当场重说（接受等价表达）", en: "Your retry (equivalent phrasing accepted)" },
    repairRolePass: { zh: "判断通过 · 接回原话题", en: "Verified · back to conversation" },
    repairStep1Note: {
        zh: "动词时态已修正！最多两次温和提示，不逐字死扣；记作辅助练习（assisted），马上顺着京都抹茶继续聊。",
        en: "Tense fixed! Up to two gentle hints with no rigid verbatim matching—logged as assisted practice before resuming."
    },
    repairSavedBadge: { zh: "已自动收录 · 当场练习", en: "Auto-saved · In-dialogue" },
    repairContextChip: { zh: "含相邻 2 段上下文", en: "2 surrounding turns saved" },
    repairStep2Prompt: {
        zh: "复习提示：先看对话场景自行复述，再按需展开原句、解释与当时尝试。",
        en: "Recall-first review: see the scenario first, attempt your answer, then reveal the original, notes, and retry."
    },
    repairActRecall: { zh: "场景回忆", en: "Recall prompt" },
    repairActRehearse: { zh: "再次口语重练", en: "Rehearse aloud" },
    repairActJump: { zh: "跳回原对话", en: "Jump to source" },
    checkInAlt: { zh: "潮语每日语音打卡与月度日历界面", en: "Tide daily voice check-in and monthly calendar" },
    checkInEyebrow: { zh: "DAILY VOICE CHECK-IN", en: "DAILY VOICE CHECK-IN" },
    checkInTitle: {
        zh: "每天开口 5 分钟，\n把坚持变成看得见的日历。",
        en: "Speak 5 minutes a day.\nWatch your streak grow."
    },
    checkInDesc: {
        zh: "新增原生「打卡」标签页，按当地自然日跨语种自动累计实际接通的语音通话时长，说满 5 分钟即在落盘后自动确认当日打卡并点亮连续天数，无需手动签到或云端账号。",
        en: "A dedicated native Check-in tab tracks connected voice call time across all learning languages on your local calendar, confirming your 5-minute daily goal automatically once saved—no manual taps or cloud accounts."
    },
    checkInLi1: {
        zh: "多段通话自动去重叠累加、跨零点按自然日切分，随时实时查看今日进度环与剩余时长。",
        en: "Merges multiple calls per day without double-counting, splits sessions cleanly across midnight, and shows live progress."
    },
    checkInLi2: {
        zh: "支持翻月浏览打卡日历并点按任意日期查看当天通话时长与达标状态，一键进入或返回通话。",
        en: "Browse past months, tap any date for its exact call duration, and jump straight into or back to your conversation."
    },
    checkInLi3: {
        zh: "打卡记录直接由本地会话历史投影生成，随 JSON 备份安全迁移，保持 100% 本地优先。",
        en: "Computed directly from local session records and preserved in portable JSON backups—100% local-first."
    },
    checkInChip1: { zh: "每日 5 分钟目标", en: "5-min daily goal" },
    checkInChip2: { zh: "跨语种共享累计", en: "Shared across langs" },
    checkInChip3: { zh: "月历与连续天数", en: "Calendar & streak" },
    bento2Eyebrow: { zh: "QUICK TRANSLATION", en: "QUICK TRANSLATION" },
    bento2Title: { zh: "词汇页即时翻译", en: "Inline Quick Translation" },
    bento2Desc: {
        zh: "固定在词汇页顶部的紧凑查询栏，支持语言互换、复制、重试与停顿自动翻译（单次至多 2,000 字符），可由独立的「词汇释义模型」高速响应，不干扰生词掌握度评分。",
        en: "A compact translate bar pinned to the top of Words. Auto-translates after a pause (up to 2,000 chars) using your dedicated Vocabulary Model—never altering mastery scores."
    },
    chip1: { zh: "独立释义模型", en: "Dedicated vocab model" },
    chip2: { zh: "双向互换", en: "Language swap" },
    chip3: { zh: "零统计污染", en: "Stats isolated" },
    vocabAlt: { zh: "潮语生词本与即时翻译界面", en: "Tide vocabulary and inline quick translation" },
    bento3Eyebrow: { zh: "NATIVE PALETTES", en: "NATIVE PALETTES" },
    bento3Title: { zh: "纸页、夜读与林间", en: "Paper, Midnight & Grove" },
    bento3Desc: {
        zh: "纯 SwiftUI 与 Jetpack Compose 原生绘制，内置三款温和护眼的阅读主题与独立中英界面语言，从晨光到深夜都能静心练习。",
        en: "Crafted purely in SwiftUI and Jetpack Compose with three calm editorial themes and independent English/Chinese UI language settings."
    },
    themePaper: { zh: "纸页 Paper", en: "Paper" },
    themeMidnight: { zh: "夜读 Midnight", en: "Midnight" },
    themeGrove: { zh: "林间 Grove", en: "Grove" },
    paletteSub: {
        zh: "温和的字距与纸墨质感，让注意力留在语言本身。",
        en: "Warm spacing and ink contrast that keep focus on the conversation."
    },
    settingsAlt: { zh: "潮语模型与外观设置界面", en: "Tide model and appearance settings" },
    bento4Eyebrow: { zh: "LOCAL-FIRST · MULTI-MODEL BYOK", en: "LOCAL-FIRST · MULTI-MODEL BYOK" },
    bento4Title: {
        zh: "多模型按用途分工，\n数据与密钥留在手里。",
        en: "Purpose-routed models.\nYour data and keys stay yours."
    },
    bento4Desc: {
        zh: "同一配置入口保存多套服务商模型与自定义端点，默认关闭所有应用内账户登录、云同步与托管内购，把控制权完整交还给学习者。",
        en: "Save multiple provider models and custom endpoints in one place. In-app accounts, cloud sync, and hosted billing stay disabled by default."
    },
    pCard1Title: { zh: "🎛️ 按用途选择模型", en: "🎛️ Purpose-Based Routing" },
    pCard1Desc: {
        zh: "分别指定「语音通话模型」与「词汇释义模型」（默认跟随当前模型），用强模型聊天、轻量模型秒速查词翻译，互不覆盖。",
        en: "Assign separate Voice Call and Vocabulary models (or follow default) so chat and fast lookups use the right model without overwriting each other."
    },
    pCard2Title: { zh: "🔒 密钥与许可严格隔离", en: "🔒 Scoped Keys & Consent" },
    pCard2Desc: {
        zh: "API Key 按服务商/端点独立加密保存在系统安全存储；首次把某项用途交给新服务商前显式确认 AI 数据处理许可，不静默切流。",
        en: "API keys are encrypted per provider/endpoint in secure storage; routing a purpose to a new provider requires explicit AI data consent with no silent fallback."
    },
    pCard3Title: { zh: "🚀 开箱即用免登录", en: "🚀 Zero-Friction Start" },
    pCard3Desc: {
        zh: "不要求注册账号，不收集对话记录或原始麦克风录音。填入自己的模型 Key 即可开始第一次对话练习。",
        en: "No sign-up walls, no hidden telemetry, and no raw audio uploads. Enter your key and start practicing immediately."
    },
    pCard4Title: { zh: "💾 完备 JSON 备份迁移", en: "💾 Portable JSON Backups" },
    pCard4Desc: {
        zh: "对话历史、词汇卡、收藏表达与带上下文的纠错本均可导出为标准 JSON 跨设备恢复；备份绝不含 API Key 与设备配置列表。",
        en: "Export conversations, vocabulary, saved expressions, and contextual corrections as portable JSON—always excluding API keys and device model lists."
    },
    archTitle: {
        zh: "多模型协同，\n跨端契约严格对齐。",
        en: "Multi-provider ready.\nStrict cross-platform parity."
    },
    archSubtitle: {
        zh: "一套统一的教学域规范，同时驱动 Swift 6 与 Kotlin Compose 客户端。",
        en: "One shared teaching contract driving both Swift 6 and Kotlin Compose clients."
    },
    cap1Desc: {
        zh: "原生低延迟 WebRTC 与 WebSocket 实时语音直连，精确区分转写回合边界与断线重连。",
        en: "Low-latency native WebRTC and WebSocket audio streaming with preserved transcript turn boundaries."
    },
    cap2Desc: {
        zh: "任意 OpenAI 兼容端点均可配合端侧语音识别与离线 TTS 朗读，支持 5–30 秒接话等待。",
        en: "Any OpenAI-compatible text endpoint pairs with on-device speech recognition, offline TTS, and 5–30s pause tiers."
    },
    cap3Title: { zh: "按用途独立选模型", en: "Purpose-Based Models" },
    cap3Desc: {
        zh: "同一入口管理同服务商多模型与多自定义端点，语音通话与词汇释义互不串线。",
        en: "Save multiple models and custom endpoints per provider; voice calls and word lookups stay isolated."
    },
    cap4Title: { zh: "对话内纠错与重说", en: "Contextual Repair" },
    cap4Desc: {
        zh: "明确错误自动示范并邀请当场重说，带相邻上下文归档至纠错本，支持跳过与等价表达。",
        en: "Gentle in-dialogue correction and repeat invitation with auto-archived contextual review cards."
    },
    cap5Title: { zh: "每日打卡与 11 语种双语", en: "Check-In & 11 Langs" },
    cap5Desc: {
        zh: "每日 5 分钟语音打卡与月度日历、今日五分钟练习、收藏表达与 11 语种自由互配。",
        en: "5-minute daily voice check-ins with streak calendar, daily practice, saved expressions, and 11 languages."
    },
    cap6Title: { zh: "共享契约与数据可靠", en: "Verified Contracts" },
    cap6Desc: {
        zh: "Swift 6 与 Kotlin 共用教学契约、原子写入恢复、修改/删除失效清理与自动化校验。",
        en: "Shared packages/contracts fixtures, atomic archive recovery, invalidation cleanup, and CI parity checks."
    },
    det1Title: { zh: "语音路径选择、接话停顿与硬件路由", en: "Voice Paths, Pause Tiers & Hardware Routing" },
    det1Li1: {
        zh: "支持原生实时语音的服务商可在配置页切换为「设备识别与朗读」，确保精确使用你选定的文本模型生成对话回复。",
        en: "Providers with native real-time audio also let you choose On-Device Speech & TTS so your exact chosen text model generates replies."
    },
    det1Li2: {
        zh: "设备语音提供 5 / 10 / 20 / 30 秒四档接话等待；Android 设备语音需 Android 12+ 且系统具备本地识别与离线 TTS，否则自动保持文字输入可用。",
        en: "Device voice supports 5 / 10 / 20 / 30s pause tiers; Android turn voice needs Android 12+ with local speech & offline TTS, otherwise typing stays available."
    },
    det1Li3: {
        zh: "推荐使用真机体验麦克风硬件降噪与蓝牙耳机路由；iOS 音频配置变化或切换耳机后会自动恢复语音采集。",
        en: "Physical devices are recommended for mic noise suppression and Bluetooth routing; iOS recovers speech capture automatically after audio route changes."
    },
    det2Title: { zh: "本地沙箱、纠错快照清理与数据迁移", en: "Local Sandbox, Snapshot Cleanup & Migration" },
    det2Li1: {
        zh: "iOS 默认 Bundle ID 为 cn.gd306.tideenglish.ios，Android 为 cn.gd306.tideenglish.android，拥有完全独立的沙箱存储与升级迁移保护。",
        en: "Default identifiers (cn.gd306.tideenglish.ios / .android) isolate storage inside your device sandbox with data-preserving migration."
    },
    det2Li2: {
        zh: "历史对话、词汇卡、收藏表达与纠错本均保存于本地，可导出标准 JSON 跨设备恢复；删除原对话或修改原句时，已失效的纠错上下文快照会同步清理。",
        en: "Export conversations, vocabulary, expressions, and corrections as JSON; editing or deleting a source turn cleans up invalidated correction snapshots."
    },
    det2Li3: {
        zh: "学习备份不包含 API Key 与设备模型配置列表；删除被某项用途选中的配置前会提示，确认后恢复跟随默认模型且不删除共享密钥。",
        en: "Backups omit API keys and model config lists; deleting a referenced model warns first, resets that purpose to default, and preserves shared keys."
    },
    det3Title: { zh: "开源仓库结构与可选服务边界", en: "Repository Layout & Optional Service Boundaries" },
    det3Li1: {
        zh: "仓库包含 mobile/ios（SwiftUI + SwiftPM 核心包）、mobile/android（Jetpack Compose）、packages/contracts 与 tools/ 验证脚本。",
        en: "Includes mobile/ios (SwiftUI + SwiftPM), mobile/android (Compose), packages/contracts, and tools/ validation scripts."
    },
    det3Li2: {
        zh: "server/accounts、server/gateway 与官网留言板 server/feedback 均相互独立；客户端默认不连接任何托管账号、同步或内购服务。",
        en: "server/accounts, server/gateway, and website server/feedback are strictly separate; mobile clients never connect to hosted services by default."
    },
    det3Li3: {
        zh: "完整代码以 MIT License 开源，不含私人密钥、签名证书或个人构建缓存。",
        en: "Released under the MIT License with pinned dependencies and zero personal credentials or signing profiles."
    },
    installTitle: {
        zh: "把潮语 Tide\n装上你的手机。",
        en: "Put Tide\non your phone."
    },
    installNote: { zh: "开源源码构建 · 零云端依赖", en: "Build from source · Zero cloud lock-in" },
    agentEyebrow: { zh: "RECOMMENDED · AGENTIC INSTALL", en: "RECOMMENDED · AGENTIC INSTALL" },
    agentTitle: {
        zh: "让 AI Agent 自动帮你编译并安装到手机",
        en: "Let an AI Agent build and install Tide for you"
    },
    agentDesc: {
        zh: "如果你使用 Antigravity、Claude Code 或 Cursor 等具备终端能力的 AI 助手，只需连接手机并发送下方提示词，Agent 会自动完成环境校验、工程生成、测试与真机安装。",
        en: "Using Antigravity, Claude Code, or Cursor with terminal access? Connect your phone and paste this prompt to automate checks, building, and device installation."
    },
    copyPromptBtn: { zh: "复制安装提示词", en: "Copy Agent Prompt" },
    iosSub: { zh: "生成 Xcode 工程并运行至 iPhone", en: "Generate Xcode project & run on iPhone" },
    copyIosBtn: { zh: "复制 iOS 构建命令", en: "Copy iOS Commands" },
    iosReq: {
        zh: "Xcode (iOS 26.1 SDK) · Swift 6 · 个人 Apple 账号签名",
        en: "Xcode (iOS 26.1 SDK) · Swift 6 · Personal Apple Team signing"
    },
    androidSub: { zh: "Gradle 编译 Debug APK 并安装", en: "Assemble Debug APK with Gradle & install" },
    copyAndroidBtn: { zh: "复制 Android 构建命令", en: "Copy Android Commands" },
    androidReq: {
        zh: "JDK 17 · Android 8.0+ (API 26) · 语音推荐 Android 12+",
        en: "JDK 17 · Android 8.0+ (API 26) · Voice best on Android 12+"
    },
    linkRepo: { zh: "GitHub 仓库", en: "GitHub Repo" },
    linkIosGuide: { zh: "iPhone 部署指南", en: "iPhone Guide" },
    linkAndroidGuide: { zh: "Android 部署指南", en: "Android Guide" },
    linkModelsGuide: { zh: "模型与语音说明", en: "Models & Voice" },
    linkFeedback: { zh: "意见与建议", en: "Feedback & Ideas" },
    faqTitle: { zh: "常见问题", en: "Frequently asked questions" },
    faq1Q: { zh: "必须登录账号或购买订阅才能用吗？", en: "Do I need an account or subscription?" },
    faq1A: {
        zh: "不需要。潮语默认完全关闭应用内登录、云同步和内购功能。你只需选择学习语言与母语释义语言，在设置中填入自己的模型 API Key（OpenAI / DeepSeek / GLM / Gemini 或兼容端点）即可直接开始对话练习。",
        en: "No. In-app login, cloud sync, and purchases are disabled by default. Choose your languages, enter your own API key (OpenAI, DeepSeek, GLM, Gemini, or custom) in Settings, and start practicing."
    },
    faq2Q: { zh: "可以为语音通话和查词翻译分别选不同的模型吗？", en: "Can I use separate models for voice calls and word lookups?" },
    faq2A: {
        zh: "可以。在「设置 → 模型与 API 密钥」里可保存多套模型配置（含同服务商多模型与多自定义端点），然后分别选择「语音通话模型」和「词汇释义模型」。两项初始都跟随当前默认模型，手动指定后互不覆盖，且按实际目标服务商独立管理密钥与 AI 数据许可。",
        en: "Yes. Save multiple model configurations (including multiple models per provider or custom endpoints) in Settings, then assign Voice Call and Vocabulary models independently. Both follow your default until pinned and maintain isolated keys and AI data consent."
    },
    faq3Q: { zh: "对话内纠错重说会频繁打断聊天，或者当作发音评分吗？", en: "Does in-conversation repair interrupt chat or score pronunciation?" },
    faq3A: {
        zh: "不会。每轮最多聚焦一处明确的语法或用词错误，最多两次温和提示且支持随时点「跳过，继续聊」或用等价正确表达通过。明确纠错会自动带上下文存入纠错本，同时因仅凭文本转写无法可靠评价语音语调，本功能不做发音打分，当场复述也只记为辅助练习。",
        en: "No. Tide addresses at most one clear grammar or phrasing slip per turn, caps guidance at two gentle hints, and always allows skipping or equivalent phrasing. Because text transcripts cannot reliably grade pronunciation, it does not claim pronunciation scoring and logs immediate retries as assisted practice."
    },
    faq4Q: { zh: "DeepSeek 等纯文本模型也能进行语音练习吗？", en: "Can text-only models like DeepSeek be used for voice practice?" },
    faq4A: {
        zh: "可以。OpenAI、GLM 与 Gemini 支持原生实时音频流；对于纯文本模型（或在设置中主动选择「设备识别与朗读」路径时），潮语会衔接「设备端语音识别 + 所选文本模型回复 + 系统离线 TTS 朗读」，并支持 5/10/20/30 秒接话等待与随时键盘输入。",
        en: "Yes. OpenAI, GLM, and Gemini support native live audio streams; text models (or any config switched to On-Device Speech & TTS) pair on-device speech recognition with your chosen text model and offline TTS—with 5/10/20/30s pause tiers and typing always available."
    },
    faq5Q: { zh: "如何迁移或备份自己的学习数据？", en: "How do I back up or migrate my learning progress?" },
    faq5A: {
        zh: "所有对话、词汇卡、收藏表达与纠错本都保存在设备本机沙箱内。你可以在设置中导出完整 JSON 备份并在新设备恢复；为安全起见，备份不包含 API Key 与设备模型配置列表。更新安装时请保留原有签名和标识符，切勿通过卸载覆盖以免丢失本地记录。",
        en: "All conversations, vocabulary, saved expressions, and corrections reside in local sandbox storage. Export a JSON backup in Settings and import it on your new device—API keys and device model lists are excluded. Preserve your bundle ID and signing when updating."
    },
    faq6Q: { zh: "为什么目前采用源码构建而不是直接下载商店版本？", en: "Why build from source instead of downloading from app stores?" },
    faq6A: {
        zh: "潮语以纯开源 BYOK 方式优先交付完整源码与真机自动化安装提示词。你可以用个人 Apple 账号通过 Xcode 免费安装到自己的 iPhone，或直接通过 Gradle 编译安装到 Android 手机，完全透明可控。",
        en: "Tide ships transparently as an open-source BYOK project first. You can compile and install directly onto your iPhone via Xcode with a personal Apple Account or build the Android APK via Gradle."
    },
    footerFeedback: { zh: "意见与建议", en: "Feedback & Ideas" },
    footerCopy: { zh: "© 2026 gd306 · 潮语 Tide · MIT License", en: "© 2026 gd306 · Tide · MIT License" },
    copied: { zh: "已复制 ✓", en: "Copied ✓" }
};

const pageMeta = {
    zh: {
        title: "潮语 Tide — 原生多端 AI 语言学习伙伴",
        desc: "潮语 Tide 是一款原生 iOS 与 Android AI 语言学习应用。支持实时语音对话、对话内纠错重说、按用途独立选择语音与释义模型、情境查词与即时翻译，自带 API Key（BYOK），学习记录完全本地优先。"
    },
    en: {
        title: "Tide — Native Multiplatform AI Language Learning Companion",
        desc: "Native SwiftUI & Jetpack Compose AI language-learning app. Real-time voice dialogue, guided in-conversation repair, and purpose-based model routing—100% local-first & BYOK."
    }
};

const themeLabels = {
    zh: { group: "外观主题", system: "跟随系统", light: "浅色模式", dark: "深色模式" },
    en: { group: "Theme mode", system: "System", light: "Light", dark: "Dark" }
};

const stageData = [
    { shot: "talk", captionKey: "captionTalk", altKey: "tabTalk" },
    { shot: "themes", captionKey: "captionThemes", altKey: "themesAlt" },
    { shot: "vocabulary", captionKey: "captionWords", altKey: "vocabAlt" },
    { shot: "checkin", captionKey: "captionCheckIn", altKey: "checkInAlt" }
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

let language = "zh";
let themeMode = "system";
let resolvedTheme = "dark";
let activeStage = 0;
let haloMode = "speaking"; // speaking | listening | idle
let triggerFieldPulse = null;

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!prefersReducedMotion) {
    document.documentElement.classList.add("js-motion");
}

const colorSchemeMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function updateThemeIndicator() {
    const activeBtn = $('[data-theme-option][aria-checked="true"]');
    const indicator = $(".theme-switcher .theme-indicator");
    if (!activeBtn || !indicator) return;
    indicator.style.width = `${activeBtn.offsetWidth}px`;
    indicator.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
}

function updateThemeLabels() {
    const group = $("[data-theme-group]");
    const copy = themeLabels[language] || themeLabels.zh;
    if (group) group.setAttribute("aria-label", copy.group);
    $$("[data-theme-option]").forEach(btn => {
        const opt = btn.dataset.themeOption;
        const label = copy[opt];
        if (label) {
            btn.title = label;
            btn.setAttribute("aria-label", label);
        }
    });
}

function applyTheme(nextMode, persist = true) {
    themeMode = (nextMode === "light" || nextMode === "dark" || nextMode === "system") ? nextMode : "system";
    const prefersDark = colorSchemeMedia ? colorSchemeMedia.matches : true;
    resolvedTheme = themeMode === "system" ? (prefersDark ? "dark" : "light") : themeMode;

    const root = document.documentElement;
    root.dataset.themeMode = themeMode;
    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    $$("[data-theme-option]").forEach(btn => {
        const selected = btn.dataset.themeOption === themeMode;
        btn.setAttribute("aria-checked", String(selected));
        btn.tabIndex = selected ? 0 : -1;
    });

    requestAnimationFrame(updateThemeIndicator);

    if (persist) {
        try {
            localStorage.setItem("tide-theme", themeMode);
        } catch (_) {}
    }
}

// Theme switcher setup
(() => {
    const options = ["system", "light", "dark"];
    let initialMode = document.documentElement.dataset.themeMode || "system";
    applyTheme(initialMode, false);

    $$("[data-theme-option]").forEach(btn => {
        btn.addEventListener("click", () => applyTheme(btn.dataset.themeOption, true));
        btn.addEventListener("keydown", event => {
            const idx = options.indexOf(btn.dataset.themeOption);
            let nextIdx;
            if (event.key === "ArrowRight") nextIdx = (idx + 1) % options.length;
            else if (event.key === "ArrowLeft") nextIdx = (idx + options.length - 1) % options.length;
            else if (event.key === "Home") nextIdx = 0;
            else if (event.key === "End") nextIdx = options.length - 1;
            if (nextIdx !== undefined) {
                event.preventDefault();
                const nextMode = options[nextIdx];
                applyTheme(nextMode, true);
                $(`[data-theme-option="${nextMode}"]`)?.focus();
            }
        });
    });

    if (colorSchemeMedia) {
        const onSystemChange = () => {
            if (themeMode === "system") applyTheme("system", false);
        };
        if (typeof colorSchemeMedia.addEventListener === "function") {
            colorSchemeMedia.addEventListener("change", onSystemChange);
        } else if (typeof colorSchemeMedia.addListener === "function") {
            colorSchemeMedia.addListener(onSystemChange);
        }
    }
})();

// Update stage indicator pill
function updateStageIndicator() {
    const activeTab = $('.material-tabs button[aria-selected="true"]');
    const indicator = $(".material-tabs .tab-indicator");
    if (!activeTab || !indicator) return;
    indicator.style.width = `${activeTab.offsetWidth}px`;
    indicator.style.transform = `translateX(${activeTab.offsetLeft}px)`;
}

const ASSET_VERSION = "20261202-3";

function shotUrl(folder, shot) {
    return `assets/screenshots/${folder}/${shot}.png?v=${ASSET_VERSION}`;
}

function syncScreenshots() {
    const folder = language === "en" ? "en" : "zh-CN";
    $$("img[data-shot]").forEach(img => {
        const shot = img.dataset.shot;
        const nextSrc = shotUrl(folder, shot);
        if (img.getAttribute("src") !== nextSrc) {
            img.setAttribute("src", nextSrc);
        }
    });
}

function selectStage(index) {
    activeStage = Math.max(0, Math.min(stageData.length - 1, Number(index) || 0));
    const item = stageData[activeStage];
    const heroArt = $(".hero-art");
    const preview = $("#stage-preview");
    const img = $("#stage-image");
    const caption = $("#stage-caption");

    if (heroArt) heroArt.dataset.activeStage = String(activeStage);

    $$(".material-tabs button").forEach((btn, idx) => {
        const selected = idx === activeStage;
        btn.setAttribute("aria-selected", String(selected));
        btn.tabIndex = selected ? 0 : -1;
    });

    requestAnimationFrame(updateStageIndicator);

    if (caption) {
        const entry = translations[item.captionKey];
        if (entry) caption.textContent = entry[language] || entry.zh;
    }

    if (img && preview) {
        const folder = language === "en" ? "en" : "zh-CN";
        const targetSrc = shotUrl(folder, item.shot);
        img.dataset.shot = item.shot;
        const altEntry = translations[item.altKey];
        if (altEntry) img.alt = altEntry[language] || altEntry.zh;

        if (img.getAttribute("src") !== targetSrc) {
            preview.setAttribute("aria-busy", "true");
            const loader = new Image();
            loader.onload = () => {
                img.src = targetSrc;
                preview.removeAttribute("aria-busy");
            };
            loader.onerror = () => preview.removeAttribute("aria-busy");
            loader.src = targetSrc;
        }
    }

    if (triggerFieldPulse) {
        triggerFieldPulse(activeStage === 1 || activeStage === 3 ? "warm" : activeStage === 2 ? "mint" : "default");
    }
}

function updateHaloLabel() {
    const label = $("[data-halo-label]");
    if (!label) return;
    const key = haloMode === "listening" ? "haloListening" : haloMode === "idle" ? "haloIdle" : "haloSpeaking";
    label.textContent = translations[key][language] || translations[key].zh;
}

function setLanguage(nextLang, persist = true) {
    language = nextLang === "en" ? "en" : "zh";
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";

    const meta = pageMeta[language];
    document.title = meta.title;
    const descMeta = $('meta[name="description"]');
    if (descMeta) descMeta.setAttribute("content", meta.desc);

    $$("[data-i18n]").forEach(el => {
        const key = el.dataset.i18n;
        const entry = translations[key];
        if (entry && entry[language] !== undefined) {
            el.textContent = entry[language];
        }
    });

    $$("[data-i18n-alt]").forEach(el => {
        const key = el.dataset.i18nAlt;
        const entry = translations[key];
        if (entry && entry[language] !== undefined) {
            el.setAttribute("alt", entry[language]);
        }
    });

    $$("[data-i18n-aria]").forEach(el => {
        const key = el.dataset.i18nAria;
        const entry = translations[key];
        if (entry && entry[language] !== undefined) {
            el.setAttribute("aria-label", entry[language]);
            el.setAttribute("title", entry[language]);
        }
    });

    const langBtn = $("[data-language]");
    if (langBtn) {
        langBtn.querySelector("span").textContent = language === "zh" ? "EN" : "中文";
        langBtn.setAttribute("aria-label", language === "zh" ? "Switch to English" : "切换至简体中文");
    }

    updateThemeLabels();
    updateHaloLabel();
    syncScreenshots();
    selectStage(activeStage);
    requestAnimationFrame(() => {
        updateStageIndicator();
        updateThemeIndicator();
    });

    if (persist) {
        try {
            localStorage.setItem("tide-lang", language);
        } catch (_) {}
    }
}

// Language initialization
(() => {
    let initialLang = "zh";
    try {
        const params = new URLSearchParams(window.location.search);
        const queryLang = params.get("lang");
        const saved = localStorage.getItem("tide-lang");
        if (queryLang === "en" || queryLang === "zh") initialLang = queryLang;
        else if (saved === "en" || saved === "zh") initialLang = saved;
    } catch (_) {}

    setLanguage(initialLang, false);

    $("[data-language]")?.addEventListener("click", () => {
        setLanguage(language === "zh" ? "en" : "zh", true);
    });
})();

// Hero Stage Tabs & Pointer 3D Tilt
(() => {
    const tabs = $$(".material-tabs button");
    tabs.forEach((tab, idx) => {
        tab.addEventListener("click", () => selectStage(idx));
        tab.addEventListener("keydown", event => {
            let nextIdx;
            if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
            else if (event.key === "ArrowLeft") nextIdx = (idx + tabs.length - 1) % tabs.length;
            if (nextIdx !== undefined) {
                event.preventDefault();
                selectStage(nextIdx);
                tabs[nextIdx].focus();
            }
        });
    });

    const heroArt = $(".hero-art");
    if (heroArt && !prefersReducedMotion) {
        heroArt.addEventListener("pointermove", event => {
            const rect = heroArt.getBoundingClientRect();
            const nx = (event.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
            const ny = (event.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
            heroArt.style.setProperty("--tilt-x", `${(nx * 7).toFixed(2)}deg`);
            heroArt.style.setProperty("--tilt-y", `${(-ny * 5).toFixed(2)}deg`);
        });
        heroArt.addEventListener("pointerleave", () => {
            heroArt.style.setProperty("--tilt-x", "0deg");
            heroArt.style.setProperty("--tilt-y", "0deg");
        });
    }

    window.addEventListener("resize", () => {
        updateStageIndicator();
        updateThemeIndicator();
    }, { passive: true });
})();

// Tide ConversationHalo 25-bar interactive voice waveform (inspired by Design.swift)
(() => {
    const container = $("[data-halo-bars]");
    const widget = $("[data-halo-widget]");
    const toggle = $("[data-halo-toggle]");
    if (!container || !widget) return;

    const barCount = 25;
    const bars = [];
    for (let i = 0; i < barCount; i++) {
        const bar = document.createElement("span");
        bar.className = "halo-bar";
        container.appendChild(bar);
        bars.push(bar);
    }

    const modes = ["speaking", "listening", "idle"];
    const applyHaloMode = mode => {
        haloMode = mode;
        widget.dataset.haloMode = mode;
        updateHaloLabel();
    };
    applyHaloMode("speaking");

    toggle?.addEventListener("click", () => {
        const next = modes[(modes.indexOf(haloMode) + 1) % modes.length];
        applyHaloMode(next);
    });

    let start = performance.now();
    let visible = true;
    const render = now => {
        if (visible && !document.hidden) {
            const phase = prefersReducedMotion ? 0 : (now - start) * 0.0032;
            const energy = haloMode === "listening" ? 0.92 : haloMode === "speaking" ? 0.72 : 0.14;
            for (let i = 0; i < barCount; i++) {
                const envelope = 1 - Math.abs(i - 12) / 16;
                const pulse = prefersReducedMotion ? 0.65 : (0.58 + 0.42 * Math.sin(phase + i * 0.7));
                const h = 5 + envelope * (6 + energy * pulse * 26);
                bars[i].style.height = `${h.toFixed(1)}px`;
            }
        }
        if (!prefersReducedMotion) requestAnimationFrame(render);
    };

    if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
            visible = entries[0].isIntersecting;
        }, { threshold: 0.05 }).observe(widget);
    }

    if (prefersReducedMotion) {
        render(performance.now());
    } else {
        requestAnimationFrame(render);
    }
})();

// Tide Native Palette Previewer (Paper / Midnight / Grove)
(() => {
    const box = $("[data-tide-palette]");
    if (!box) return;
    const buttons = $$(".palette-tabs button", box);
    buttons.forEach(btn => {
        btn.addEventListener("click", () => {
            const palette = btn.dataset.palette;
            box.dataset.tidePalette = palette;
            buttons.forEach(b => b.setAttribute("aria-selected", String(b === btn)));
        });
    });
})();

// Interactive In-Conversation Repair 3-Step Preview
(() => {
    const demo = $("[data-repair-demo]");
    if (!demo) return;
    const tabs = $$("[data-repair-step]", demo);
    const panels = $$("[data-repair-panel]", demo);

    const selectStep = index => {
        const next = Math.max(0, Math.min(tabs.length - 1, Number(index) || 0));
        demo.dataset.repairDemo = String(next);
        tabs.forEach((tab, idx) => {
            const active = idx === next;
            tab.setAttribute("aria-selected", String(active));
            tab.tabIndex = active ? 0 : -1;
        });
        panels.forEach((panel, idx) => {
            panel.hidden = idx !== next;
        });
    };

    tabs.forEach((tab, idx) => {
        tab.addEventListener("click", () => selectStep(idx));
        tab.addEventListener("keydown", event => {
            let nextIdx;
            if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
            else if (event.key === "ArrowLeft") nextIdx = (idx + tabs.length - 1) % tabs.length;
            else if (event.key === "Home") nextIdx = 0;
            else if (event.key === "End") nextIdx = tabs.length - 1;
            if (nextIdx !== undefined) {
                event.preventDefault();
                selectStep(nextIdx);
                tabs[nextIdx].focus();
            }
        });
    });

    selectStep(0);
})();

// Spotlight Mouse-Tracking Glow
(() => {
    if (prefersReducedMotion) return;
    const groups = $$("[data-spotlight-group]");
    groups.forEach(group => {
        const cards = group.classList.contains("bento-card")
            ? [group]
            : $$(".bento-card, .gesture-card, .download-platform", group);

        cards.forEach(card => {
            card.addEventListener("pointermove", event => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty("--mouse-x", `${event.clientX - rect.left}px`);
                card.style.setProperty("--mouse-y", `${event.clientY - rect.top}px`);
            });
        });
    });
})();

// One-Click Copy Buttons
(() => {
    $$("[data-copy-target]").forEach(btn => {
        btn.addEventListener("click", async () => {
            const targetId = btn.dataset.copyTarget;
            const codeEl = document.getElementById(targetId);
            if (!codeEl) return;
            const text = codeEl.textContent || "";
            try {
                await navigator.clipboard.writeText(text);
            } catch (_) {
                const area = document.createElement("textarea");
                area.value = text;
                area.style.position = "fixed";
                area.style.opacity = "0";
                document.body.appendChild(area);
                area.select();
                document.execCommand("copy");
                document.body.removeChild(area);
            }
            const labelSpan = btn.querySelector("[data-copy-label]") || btn;
            const originalKey = labelSpan.dataset.i18n;
            labelSpan.textContent = translations.copied[language] || translations.copied.zh;
            clearTimeout(btn._copyTimer);
            btn._copyTimer = setTimeout(() => {
                if (originalKey && translations[originalKey]) {
                    labelSpan.textContent = translations[originalKey][language] || translations[originalKey].zh;
                }
            }, 1800);
        });
    });
})();

// Zoomable Screenshot Lightbox Dialog
(() => {
    const dialog = $(".media-dialog");
    const body = $(".dialog-body", dialog);
    const caption = $(".dialog-caption", dialog);
    const closeBtn = $("[data-close]", dialog);
    if (!dialog || !body) return;

    $$("[data-zoom]").forEach(btn => {
        btn.addEventListener("click", () => {
            const img = $("img", btn);
            if (!img) return;
            body.innerHTML = "";
            const clone = document.createElement("img");
            clone.src = img.currentSrc || img.src;
            clone.alt = img.alt;
            body.appendChild(clone);
            if (caption) caption.textContent = img.alt;
            dialog.showModal();
        });
    });

    closeBtn?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
    });
})();

// Sticky Header Progress & Scroll Reveal
(() => {
    const header = $(".site-header");
    const navLinks = $$(".nav-inner nav a");
    const sections = navLinks
        .map(link => {
            const href = link.getAttribute("href") || "";
            return href.startsWith("#") ? $(href) : null;
        })
        .filter(Boolean);

    const onScroll = () => {
        const y = window.scrollY || 0;
        if (header) {
            header.classList.toggle("is-scrolled", y > 24);
            const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            header.style.setProperty("--scroll-progress", String(Math.min(1, y / max)));
        }

        let currentId = "";
        sections.forEach(sec => {
            if (sec.getBoundingClientRect().top <= 180) {
                currentId = sec.id;
            }
        });
        navLinks.forEach(link => {
            link.classList.toggle("is-active", link.getAttribute("href") === `#${currentId}`);
        });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const reveals = $$(".reveal-item");
    if ("IntersectionObserver" in window && !prefersReducedMotion) {
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-revealed");
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
        reveals.forEach(el => io.observe(el));
    } else {
        reveals.forEach(el => el.classList.add("is-revealed"));
    }
})();

// Antigravity Orbital Wave-Particle Field Canvas
(() => {
    if (prefersReducedMotion) return;

    function smoothstep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
    }

    function createAntigravityField(canvas, options) {
        if (!canvas) return null;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let points = [];
        let isRunning = false;
        let isVisible = true;
        let rafId = null;
        let elapsed = 0;
        let lastFrame = performance.now();

        const pointer = { nx: options.baseX, ny: options.baseY, active: false };
        const center = { nx: options.baseX, ny: options.baseY };
        const pulse = { active: false, startTime: 0, mode: "default" };

        function triggerPulse(mode = "default") {
            pulse.active = true;
            pulse.startTime = elapsed;
            pulse.mode = mode;
        }

        function buildPoints() {
            points = [];
            const isMobile = width < 768;
            const spacing = isMobile ? options.mobileSpacing : options.desktopSpacing;
            const cap = isMobile ? options.mobileCap : options.desktopCap;
            const cols = Math.ceil(width / spacing) + 1;
            const rows = Math.ceil(height / spacing) + 1;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (points.length >= cap) break;
                    const jitterX = (Math.sin(r * 12.9898 + c * 78.233) * 0.5) * spacing * 0.45;
                    const jitterY = (Math.cos(r * 39.346 + c * 11.135) * 0.5) * spacing * 0.45;
                    points.push({
                        bx: c * spacing + jitterX,
                        by: r * spacing + jitterY,
                        seed: r * 0.37 + c * 0.71,
                        sizeBias: 0.8 + ((r + c) % 3) * 0.16
                    });
                }
            }
        }

        function resize() {
            const rect = canvas.getBoundingClientRect();
            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            buildPoints();
        }

        function drawFrame(now) {
            if (!isRunning) return;
            const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
            lastFrame = now;
            elapsed += dt;

            const isLight = resolvedTheme === "light";
            const targetX = pointer.active ? pointer.nx : options.baseX + Math.sin(elapsed * 0.32) * 0.04;
            const targetY = pointer.active ? pointer.ny : options.baseY + Math.cos(elapsed * 0.25) * 0.03;
            center.nx += (targetX - center.nx) * 0.05;
            center.ny += (targetY - center.ny) * 0.05;

            const cx = center.nx * width;
            const cy = center.ny * height;
            const minDim = Math.min(width, height);
            const ringRadius = minDim * options.ringRadiusRatio;
            const ringWidth = minDim * options.ringWidthRatio;

            let shockRadius = 0;
            let shockAlpha = 0;
            if (pulse.active) {
                const age = elapsed - pulse.startTime;
                if (age > 1.35) {
                    pulse.active = false;
                } else {
                    shockRadius = age * minDim * 0.85;
                    shockAlpha = 1 - age / 1.35;
                }
            }

            ctx.clearRect(0, 0, width, height);
            const baseOpacity = isLight ? options.baseOpacity * 0.78 : options.baseOpacity;

            for (let i = 0; i < points.length; i++) {
                const p = points[i];
                const driftX = Math.sin(elapsed * 0.7 + p.seed) * 4.5;
                const driftY = Math.cos(elapsed * 0.62 + p.seed * 1.3) * 4.5;
                const px = p.bx + driftX;
                const py = p.by + driftY;

                const dx = px - cx;
                const dy = py - cy;
                const dist = Math.hypot(dx, dy) || 0.0001;
                const dirX = dx / dist;
                const dirY = dy / dist;

                const angle = Math.atan2(dy, dx);
                const wobble =
                    Math.sin(angle * 3 + elapsed * 1.15) * (ringWidth * 0.28) +
                    Math.cos(angle * 5 - elapsed * 0.85) * (ringWidth * 0.16);
                const effDist = dist + wobble;

                const bandOuter = smoothstep(ringRadius - ringWidth * 1.4, ringRadius, effDist) -
                                  smoothstep(ringRadius, ringRadius + ringWidth * 1.1, effDist);
                const bandCore = smoothstep(ringRadius - ringWidth * 0.45, ringRadius, effDist) -
                                 smoothstep(ringRadius, ringRadius + ringWidth * 0.45, effDist);
                const band = Math.max(0, bandOuter * 0.85 + bandCore * 1.15);

                let shockBoost = 0;
                if (pulse.active) {
                    const sd = Math.abs(dist - shockRadius);
                    if (sd < 90) {
                        shockBoost = (1 - sd / 90) * shockAlpha;
                    }
                }

                const energy = Math.min(1, band + shockBoost * 0.9);
                const disp = energy * (minDim * 0.022);
                const tangX = -dirY;
                const tangY = dirX;
                const drawX = px + dirX * disp + tangX * energy * 4;
                const drawY = py + dirY * disp + tangY * energy * 4;

                const len = (1.5 + energy * 7.2) * p.sizeBias;
                const thickness = (1.2 + energy * 1.45) * p.sizeBias;
                const alpha = Math.min(0.95, baseOpacity + energy * (isLight ? 0.76 : 0.68));

                let r, g, b;
                if (isLight) {
                    const warmMix = Math.cos(angle + Math.PI * 0.82 - elapsed * 0.22) * 0.5 + 0.5;
                    if (pulse.active && pulse.mode === "mint" && shockBoost > 0.2) {
                        r = 16; g = 185; b = 129;
                    } else if (energy > 0.16) {
                        if (warmMix > 0.55) {
                            const goldMix = (warmMix - 0.55) / 0.45;
                            r = Math.round(248 - goldMix * 3);
                            g = Math.round(66 + goldMix * 130);
                            b = Math.round(66 - goldMix * 56);
                        } else {
                            r = 44;
                            g = Math.round(100 + warmMix * 30);
                            b = 237;
                        }
                    } else {
                        r = 88; g = 96; b = 114;
                    }
                } else {
                    const directional = Math.cos(angle - elapsed * 0.5) * 0.5 + 0.5;
                    if (pulse.active && pulse.mode === "mint" && shockBoost > 0.2) {
                        r = 95; g = 232; b = 200;
                    } else if (pulse.active && pulse.mode === "warm" && shockBoost > 0.2) {
                        r = 214; g = 183; b = 122;
                    } else if (energy > 0.52) {
                        r = Math.round(56 + directional * 57);
                        g = Math.round(137 + directional * 52);
                        b = 250;
                    } else if (energy > 0.14) {
                        r = Math.round(48 + directional * 65);
                        g = Math.round(116 + directional * 21);
                        b = 255;
                    } else {
                        r = 128; g = 148; b = 186;
                    }
                }

                ctx.save();
                ctx.translate(drawX, drawY);
                ctx.rotate(angle + Math.PI * 0.5 * (0.25 + energy * 0.25));
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                ctx.beginPath();
                if (typeof ctx.roundRect === "function") {
                    ctx.roundRect(-len * 0.5, -thickness * 0.5, len, thickness, thickness * 0.5);
                } else {
                    ctx.rect(-len * 0.5, -thickness * 0.5, len, thickness);
                }
                ctx.fill();
                ctx.restore();
            }

            rafId = requestAnimationFrame(drawFrame);
        }

        function start() {
            if (isRunning || !isVisible || document.hidden) return;
            isRunning = true;
            lastFrame = performance.now();
            rafId = requestAnimationFrame(drawFrame);
        }

        function stop() {
            isRunning = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        }

        const container = canvas.parentElement || canvas;
        window.addEventListener("pointermove", event => {
            const rect = canvas.getBoundingClientRect();
            if (
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom
            ) {
                pointer.nx = (event.clientX - rect.left) / Math.max(1, rect.width);
                pointer.ny = (event.clientY - rect.top) / Math.max(1, rect.height);
                pointer.active = true;
            } else {
                pointer.active = false;
            }
        }, { passive: true });

        window.addEventListener("pointerleave", () => {
            pointer.active = false;
        });

        container.addEventListener("click", event => {
            if (event.target.closest("a, button")) return;
            const rect = canvas.getBoundingClientRect();
            pointer.nx = (event.clientX - rect.left) / Math.max(1, rect.width);
            pointer.ny = (event.clientY - rect.top) / Math.max(1, rect.height);
            triggerPulse();
        });

        window.addEventListener("resize", resize, { passive: true });

        if ("IntersectionObserver" in window) {
            new IntersectionObserver(entries => {
                isVisible = entries[0].isIntersecting;
                if (isVisible && !document.hidden) start();
                else stop();
            }, { threshold: 0.01 }).observe(canvas);
        }

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) stop();
            else start();
        });

        resize();
        start();

        return { triggerPulse };
    }

    const heroField = createAntigravityField(document.getElementById("gravity-canvas"), {
        baseX: 0.72,
        baseY: 0.48,
        ringRadiusRatio: 0.34,
        ringWidthRatio: 0.16,
        baseOpacity: 0.14,
        desktopSpacing: 34,
        desktopCap: 1200,
        mobileSpacing: 44,
        mobileCap: 380
    });

    createAntigravityField(document.getElementById("download-canvas"), {
        baseX: 0.5,
        baseY: 0.5,
        ringRadiusRatio: 0.38,
        ringWidthRatio: 0.18,
        baseOpacity: 0.09,
        desktopSpacing: 44,
        desktopCap: 550,
        mobileSpacing: 52,
        mobileCap: 220
    });

    if (heroField) {
        triggerFieldPulse = mode => heroField.triggerPulse(mode);
    }
})();

// Pause CSS idle effects when hero is offscreen or tab hidden
(() => {
    const stage = $(".hero-shell");
    if (!stage) return;
    let visible = true;
    const synchronize = () => stage.classList.toggle("effects-paused", !visible || document.hidden);
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
            visible = entries[0].isIntersecting;
            synchronize();
        }).observe(stage);
    }
    document.addEventListener("visibilitychange", synchronize);
    synchronize();
})();
