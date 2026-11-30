"use strict";

const translations = {
    skipLink: { zh: "跳到主要内容", en: "Skip to main content" },
    brandName: { zh: "潮语 Tide", en: "Tide" },
    navExperience: { zh: "体验", en: "Experience" },
    navThemes: { zh: "主题", en: "Themes" },
    navArchitecture: { zh: "架构", en: "Architecture" },
    navInstall: { zh: "安装", en: "Install" },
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
        zh: "实时双语语音对话、情境查词与即时翻译。\n自带模型 API Key，学习记录完全留在本地设备。",
        en: "Real-time bilingual voice conversations, contextual word lookup, and instant translation. Bring your own API key—100% local-first."
    },
    heroPrimaryCta: { zh: "AI Agent 一键安装", en: "Install via AI Agent" },
    heroSecondaryCta: { zh: "浏览 GitHub 源码", en: "View on GitHub" },
    heroMeta: {
        zh: "iOS / Android 原生客户端 · 本地优先 · BYOK · MIT 开源",
        en: "Native iOS & Android · Local-First · BYOK · MIT Open Source"
    },
    tabTalk: { zh: "实时对话", en: "Live Dialogue" },
    tabThemes: { zh: "主题网格", en: "Topics" },
    tabWords: { zh: "词汇速译", en: "Words" },
    captionTalk: {
        zh: "11 种语言双语字幕，支持实时语音与温和纠错。",
        en: "Bilingual captions across 11 languages with live voice and gentle corrections."
    },
    captionThemes: {
        zh: "紧凑的日常话题网格，一键开启贴近生活的沉浸对话。",
        en: "Curated everyday themes to start natural conversations effortlessly."
    },
    captionWords: {
        zh: "生词本搭配顶部紧凑即时翻译，即查即用不污染复习数据。",
        en: "Saved vocabulary paired with inline quick translation that stays independent of review stats."
    },
    expTitle: {
        zh: "沉浸开口，\n把每一次对话变成积累。",
        en: "Immersion first.\nEvery conversation builds fluency."
    },
    expSubtitle: {
        zh: "从原生低延迟语音流到端侧智能降级，从语境查词到无感生词复习，一切围绕自然交流设计。",
        en: "From native low-latency audio streaming to graceful on-device fallbacks, every detail keeps you in the flow."
    },
    bento1Eyebrow: { zh: "VOICE & DIALOGUE", en: "VOICE & DIALOGUE" },
    bento1Title: {
        zh: "原生实时语音，\n全模型智能衔接。",
        en: "Native real-time voice,\nuniversal model fallback."
    },
    bento1Desc: {
        zh: "接入 OpenAI WebRTC 与 GLM / Gemini WebSocket 原生实时音频流；切换至 DeepSeek 或自定义纯文本端点时，自动衔接端侧语音识别、文本模型与离线 TTS 朗读。",
        en: "Connect via native OpenAI WebRTC and GLM/Gemini WebSockets, or seamlessly fall back to on-device speech recognition, text LLMs, and offline TTS for DeepSeek and custom endpoints."
    },
    bento1Li1: {
        zh: "学习语言与释义母语独立解耦，支持 11 种语言双语字幕。",
        en: "Learning and explanation languages are decoupled across 11 languages."
    },
    bento1Li2: {
        zh: "支持自由调整回复停顿时长，轻触对话中的单词即可即时查义。",
        en: "Configurable pause tiers before replies, plus one-tap contextual word lookup."
    },
    bento1Li3: {
        zh: "随时可切换键盘输入，弱网或静音场景同样保持流畅节奏。",
        en: "Keyboard input is always one tap away in quiet rooms or weak networks."
    },
    haloSpeaking: { zh: "潮语正在回应 · 声波演示", en: "Tide is speaking · Halo preview" },
    haloListening: { zh: "正在聆听你的发音 · 声波演示", en: "Listening to your voice · Halo preview" },
    haloIdle: { zh: "安静等待中 · 声波演示", en: "Standing by · Halo preview" },
    haloBtn: { zh: "切换状态", en: "Cycle state" },
    themesAlt: { zh: "潮语对话主题网格界面", en: "Tide compact conversation theme grid" },
    bento2Eyebrow: { zh: "QUICK TRANSLATION", en: "QUICK TRANSLATION" },
    bento2Title: { zh: "词汇页即时翻译", en: "Inline Quick Translation" },
    bento2Desc: {
        zh: "固定在词汇页顶部的紧凑查询栏，支持语言互换、复制、重试与停顿自动翻译（单次至多 2,000 字符），严格作为辅助参考，不干扰生词掌握度评分。",
        en: "A compact translate bar pinned to the top of Words. Auto-translates after a pause (up to 2,000 chars) with swap, copy, and retry—never altering mastery scores."
    },
    chip1: { zh: "停顿即译", en: "Auto on pause" },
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
    bento4Eyebrow: { zh: "LOCAL-FIRST & BYOK", en: "LOCAL-FIRST & BYOK" },
    bento4Title: {
        zh: "数据留在你的手里，\n密钥直连模型商。",
        en: "Your data stays on device.\nKeys talk directly to models."
    },
    bento4Desc: {
        zh: "潮语默认关闭所有应用内账户登录、云同步与托管内购，把控制权完整交还给学习者。",
        en: "In-app accounts, cloud sync, and hosted billing stay disabled by default—putting learners completely in control."
    },
    pCard1Title: { zh: "🔑 自带密钥（BYOK）", en: "🔑 Bring Your Own Key" },
    pCard1Desc: {
        zh: "设备直连 OpenAI、DeepSeek、智谱 GLM、Google Gemini 或兼容端点，无第三方代理中转与额外加价。",
        en: "Connect directly to OpenAI, DeepSeek, Zhipu GLM, Google Gemini, or any OpenAI-compatible endpoint with zero proxy lock-in."
    },
    pCard2Title: { zh: "🔒 本地沙箱隔离", en: "🔒 Sandboxed Key Storage" },
    pCard2Desc: {
        zh: "API Key 独立加密保存在系统钥匙串/安全存储，变更服务商或自定义地址需显式重新确认。",
        en: "API keys are encrypted independently per provider in system secure storage; changing endpoints requires explicit consent."
    },
    pCard3Title: { zh: "🚀 开箱即用免登录", en: "🚀 Zero-Friction Start" },
    pCard3Desc: {
        zh: "不要求注册账号，不收集对话记录或原始麦克风录音。填入自己的模型 Key 即可开始第一次练习。",
        en: "No sign-up walls, no hidden telemetry, and no raw audio uploads. Enter your key and start practicing immediately."
    },
    pCard4Title: { zh: "💾 JSON 备份与迁移", en: "💾 Portable JSON Backups" },
    pCard4Desc: {
        zh: "对话记录、生词卡片与能力证据均可随时导出为标准 JSON 文件，跨设备手动恢复，不含密钥。",
        en: "Export conversations, vocabulary cards, and capability records as portable JSON backups—with credentials excluded."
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
        zh: "原生低延迟 WebRTC 语音流直连，自然插话与流畅轮次切换。",
        en: "Low-latency native WebRTC audio streaming with natural turn-taking."
    },
    cap2Desc: {
        zh: "原生 WebSocket 实时语音会话支持，连接过期后可平滑重建会话。",
        en: "Native WebSocket live voice sessions with clean reconnection handling."
    },
    cap3Desc: {
        zh: "任意 OpenAI 兼容文本端点均可使用端侧语音识别与系统 TTS 朗读。",
        en: "Graceful on-device speech recognition, LLM text reply, and offline TTS."
    },
    cap4Title: { zh: "独立学习与释义语言", en: "Decoupled Bilingual UI" },
    cap4Desc: {
        zh: "支持英语、西班牙语、日语、法语、德语、韩语、中文等 11 种语言互配。",
        en: "Pair any of 11 target languages with your preferred explanation language."
    },
    cap5Title: { zh: "轻触查词与温和纠错", en: "Tap Lookup & Corrections" },
    cap5Desc: {
        zh: "对话中点击任意生词查看语境释义，系统温和记录语法建议而非打断思路。",
        en: "Tap words in context for instant meaning and gentle grammar notes."
    },
    cap6Title: { zh: "共享契约与回归验证", en: "Verified Contracts" },
    cap6Desc: {
        zh: "iOS 与 Android 共用教学契约、词库导出脚本与自动化一致性校验。",
        en: "Shared packages/contracts fixtures and Python alignment checks across Swift & Kotlin."
    },
    det1Title: { zh: "语音传输、硬件路由与降级细节", en: "Voice Transport, Hardware Routing & Fallbacks" },
    det1Li1: {
        zh: "原生实时音频模型由所选服务商能力决定，可在设置中与常规文本模型独立配置。",
        en: "Real-time audio models depend on provider support and can be configured separately from text chat models."
    },
    det1Li2: {
        zh: "Android 端语音轮次对话需 Android 12+ 且系统具备本地语音识别与离线 TTS 引擎，否则自动保持文字输入可用。",
        en: "Android turn-based voice requires Android 12+ with on-device speech recognition and offline TTS; otherwise text input stays available."
    },
    det1Li3: {
        zh: "推荐使用真机体验麦克风硬件降噪与蓝牙耳机音频路由；来电或切换耳机后会自动同步会话状态。",
        en: "Physical devices are recommended for hardware mic noise suppression and Bluetooth audio routing."
    },
    det2Title: { zh: "本地存储、独立沙箱与数据迁移", en: "Local Sandbox Isolation & Data Migration" },
    det2Li1: {
        zh: "iOS 默认 Bundle ID 为 cn.gd306.tideenglish.ios，Android 为 cn.gd306.tideenglish.android，拥有完全独立的沙箱存储。",
        en: "Default identifiers (cn.gd306.tideenglish.ios / .android) keep all learning storage isolated inside your device sandbox."
    },
    det2Li2: {
        zh: "历史对话、词汇卡和能力记录均保存于本地，升级或换机时可通过 JSON 备份导出并在新设备导入恢复。",
        en: "Migrate learning progress between devices by exporting a JSON backup and importing it manually via Settings."
    },
    det2Li3: {
        zh: "学习备份文件不包含任何 API Key；导入恢复后在设置中重新填入自己的密钥即可继续使用。",
        en: "Backups intentionally omit API keys—simply re-enter your key after restoring on a new phone."
    },
    det3Title: { zh: "开源仓库结构与可选服务边界", en: "Repository Layout & Optional Service Boundaries" },
    det3Li1: {
        zh: "仓库包含 mobile/ios（SwiftUI + SwiftPM 核心包）、mobile/android（Jetpack Compose）、packages/contracts 与 tools/ 验证脚本。",
        en: "Includes mobile/ios (SwiftUI + SwiftPM), mobile/android (Compose), packages/contracts, and tools/ validation scripts."
    },
    det3Li2: {
        zh: "server/accounts 与 server/gateway 仅作为可选自建服务源码保留，客户端默认不连接任何托管账号或内购服务。",
        en: "server/accounts and server/gateway are optional self-hostable references; clients never connect to hosted services by default."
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
    faqTitle: { zh: "常见问题", en: "Frequently asked questions" },
    faq1Q: { zh: "必须登录账号或购买订阅才能用吗？", en: "Do I need an account or subscription?" },
    faq1A: {
        zh: "不需要。潮语默认完全关闭应用内登录、云同步和内购功能。你只需选择学习语言与母语释义语言，在设置中填入自己的模型 API Key（OpenAI / DeepSeek / GLM / Gemini 或兼容端点）即可直接开始对话练习。",
        en: "No. In-app login, cloud sync, and purchases are disabled by default. Choose your languages, enter your own API key (OpenAI, DeepSeek, GLM, Gemini, or custom) in Settings, and start practicing."
    },
    faq2Q: { zh: "DeepSeek 等纯文本模型也能进行语音练习吗？", en: "Can text-only models like DeepSeek be used for voice practice?" },
    faq2A: {
        zh: "可以。OpenAI、GLM 与 Gemini 支持原生实时音频流；对于纯文本模型，潮语会自动衔接「设备端语音识别 + 文本模型回复 + 系统离线 TTS 朗读」，并随时支持键盘文字输入。",
        en: "Yes. While OpenAI, GLM, and Gemini support native live audio streams, text-centric models automatically pair with on-device speech recognition and offline system TTS—with typing always available."
    },
    faq3Q: { zh: "如何迁移或备份自己的学习数据？", en: "How do I back up or migrate my learning progress?" },
    faq3A: {
        zh: "所有对话和词汇卡都保存在设备本机沙箱内。你可以在设置中导出完整 JSON 备份并在新设备恢复；为安全起见，备份不包含 API Key。更新安装时请保留原有签名和标识符，切勿通过卸载覆盖以免丢失本地记录。",
        en: "All conversations and vocabulary cards reside in local sandbox storage. Export a JSON backup in Settings and import it on your new device, then re-enter your API key. Avoid uninstalling existing builds when updating."
    },
    faq4Q: { zh: "为什么目前采用源码构建而不是直接下载商店版本？", en: "Why build from source instead of downloading from app stores?" },
    faq4A: {
        zh: "潮语以纯开源 BYOK 方式优先交付完整源码与真机自动化安装提示词。你可以用个人 Apple 账号通过 Xcode 免费安装到自己的 iPhone，或直接通过 Gradle 编译安装到 Android 手机，完全透明可控。",
        en: "Tide ships transparently as an open-source BYOK project first. You can compile and install directly onto your iPhone via Xcode with a personal Apple Account or build the Android APK via Gradle."
    },
    footerCopy: { zh: "© 2026 gd306 · 潮语 Tide · MIT License", en: "© 2026 gd306 · Tide · MIT License" },
    copied: { zh: "已复制 ✓", en: "Copied ✓" }
};

const pageMeta = {
    zh: {
        title: "潮语 Tide — 原生多端 AI 语言学习伙伴",
        desc: "潮语 Tide 是一款原生 iOS 与 Android AI 语言学习应用。支持实时语音对话、双语字幕、情境查词与即时翻译，自带 API Key（BYOK），学习记录完全本地优先。"
    },
    en: {
        title: "Tide — Native Multiplatform AI Language Learning Companion",
        desc: "Native SwiftUI & Jetpack Compose AI language-learning app. Practice with real-time voice, bilingual captions, and quick translation—100% local-first & BYOK."
    }
};

const themeLabels = {
    zh: { group: "外观主题", system: "跟随系统", light: "浅色模式", dark: "深色模式" },
    en: { group: "Theme mode", system: "System", light: "Light", dark: "Dark" }
};

const stageData = [
    { shot: "talk", captionKey: "captionTalk", altKey: "tabTalk" },
    { shot: "themes", captionKey: "captionThemes", altKey: "themesAlt" },
    { shot: "vocabulary", captionKey: "captionWords", altKey: "vocabAlt" }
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

function syncScreenshots() {
    const folder = language === "en" ? "en" : "zh-CN";
    $$("img[data-shot]").forEach(img => {
        const shot = img.dataset.shot;
        const nextSrc = `assets/screenshots/${folder}/${shot}.png`;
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
        const targetSrc = `assets/screenshots/${folder}/${item.shot}.png`;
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
        triggerFieldPulse(activeStage === 1 ? "warm" : activeStage === 2 ? "mint" : "default");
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
        .map(link => $(link.getAttribute("href")))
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
