"use strict";

(() => {
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const THEME_KEY = "tide-theme";
    const LANG_KEY = "tide-lang";
    const DRAFT_KEY = "tide-feedback-draft-v1";
    const API_BASE = "/api/feedback";

    const i18n = {
        zh: {
            pageTitle: "意见与建议 — 潮语 Tide",
            pageDesc: "向潮语 Tide 提交问题反馈、功能需求与体验建议，支持自动识别 iOS / Android 平台与社区同求投票。",
            skip: "跳到主要内容",
            brandName: "潮语 Tide",
            navExperience: "体验",
            navThemes: "主题",
            navArchitecture: "架构",
            navInstall: "安装",
            navFeedback: "意见反馈",
            navCta: "开始使用",
            heroBadge: "✦ 意见与建议 · 直达开发者",
            heroTitle: "让下一次对话，更顺手自然。",
            heroSubtitle: "遇到 Bug、想要新模型或练习功能，或有更好的交互想法？随时写下来。你的每条反馈都会直接进入开发清单，也可为他人的建议点 +1 同求。",
            statTotal: "全部反馈",
            statFeature: "功能需求",
            statBug: "问题修复",
            formTitle: "提交你的想法",
            formSub: "无需注册登录，30 秒即可完成提交。",
            draftSaved: "草稿已自动保存",
            clearDraft: "清空",
            labelKind: "反馈类型",
            kindFeature: "功能需求",
            kindFeatureHint: "新特性或增强",
            kindBug: "问题反馈",
            kindBugHint: "Bug 或异常表现",
            kindUx: "体验优化",
            kindUxHint: "语音、交互或排版",
            kindOther: "其他建议",
            kindOtherHint: "文档、部署或协作",
            labelPlatform: "适用平台",
            platAllSub: "全平台",
            detectedPrefix: "✦ 已自动识别当前平台：",
            labelTitle: "一句话概括",
            similarTitle: "发现相似反馈，可直接 +1 同求：",
            labelDesc: "详细说明",
            labelVersion: "系统/版本（选填）",
            versionPlaceholder: "iOS 26.1 / Android 15",
            labelContact: "联系方式（选填）",
            contactPlaceholder: "邮箱 / 微信 / GitHub",
            privacyNote: "联系方式仅开发者后台可见，绝不会在下方列表公开展示；请勿填写任何 API Key。",
            submitBtn: "提交反馈",
            submittingBtn: "正在提交…",
            filterAll: "全部",
            sortRecent: "最新",
            sortTop: "最热",
            searchPlaceholder: "搜索已提交的问题或建议...",
            kindAllOpt: "全部类型",
            emptyTitle: "还没有符合条件的反馈",
            emptyDesc: "成为第一个在左侧提出想法的人，或切换筛选条件查看其他记录。",
            offlineTitle: "暂时无法连接反馈服务",
            offlineDesc: "可能是反馈后端尚未启动或网络暂时波动。你可以稍后重试，或直接前往 GitHub Issues 提交建议。",
            retryBtn: "重新加载",
            githubIssuesBtn: "前往 GitHub Issues",
            backHome: "返回官网",
            footerCopy: "© 2026 gd306 · 潮语 Tide · MIT License",
            statusLabels: {
                open: "待评估",
                planned: "已规划",
                in_progress: "开发中",
                done: "已完成"
            },
            kindLabels: {
                feature: "功能需求",
                bug: "问题反馈",
                ux: "体验优化",
                other: "其他建议"
            },
            titlePlaceholders: {
                feature: "例如：希望支持自定义纠错本的每日复习数量上限",
                bug: "例如：iOS 切换蓝牙耳机后语音采集未自动恢复",
                ux: "例如：希望对话内纠错卡片增加更醒目的跳过按钮",
                other: "例如：希望补充 Android 自定义模型端点的排查文档"
            },
            descPlaceholders: {
                feature: "描述你的学习场景、使用的模型或期望的交互细节…",
                bug: "描述发生了什么、复现步骤、系统版本与所用模型路径（可点上方一键插入模板）…",
                ux: "说说当前体验哪里不够顺手，以及你更喜欢的呈现方式…",
                other: "任何想对潮语说的话、文档建议或开源协作想法都可以写在这里…"
            },
            templates: {
                bug: {
                    label: "+ 插入复现模板",
                    text: "【设备与系统】\n【模型与语音方式】原生实时 / 设备识别与朗读\n【复现步骤】\n1. \n2. \n【当前表现】\n【预期效果】\n"
                },
                feature: {
                    label: "+ 插入场景模板",
                    text: "【学习场景】\n【期望功能】\n【参考或补充】\n"
                },
                ux: {
                    label: "+ 插入优化模板",
                    text: "【当前不够顺手的地方】\n【期望改进方式】\n"
                },
                other: {
                    label: "+ 插入建议结构",
                    text: "【主题】\n【具体建议】\n"
                }
            },
            quickTags: {
                bug: ["语音通话", "纠错重说", "模型配置", "字幕/翻译", "备份迁移", "主题显示"],
                feature: ["语音模型", "纠错本", "词汇复习", "对话主题", "多语言", "快捷操作"],
                ux: ["停顿等待", "界面排版", "动效流畅度", "提示文案", "设置体验"],
                other: ["安装部署", "文档说明", "开源协作"]
            },
            errors: {
                titleShort: "请至少输入 2 个字的标题概括。",
                titleLong: "标题请控制在 120 字以内。",
                descShort: "请至少填写 5 个字的详细说明，方便开发者快速定位。",
                descLong: "详细说明请控制在 4,000 字以内。",
                rateLimited: "提交过于频繁，请稍后再试。",
                network: "暂时无法连接反馈服务，请稍后重试或前往 GitHub Issues 提交。",
                server: "提交失败，请检查输入后重试。"
            },
            successMsg: "感谢反馈！已收录进开发清单，感谢一起打磨潮语 Tide。",
            successWithContact: "感谢反馈！已收录进开发清单，你的联系方式已私密保存。",
            themeLabels: { group: "外观主题", system: "跟随系统", light: "浅色模式", dark: "深色模式" },
            devReplyBadge: "开发者回复",
            justNow: "刚刚",
            minsAgo: n => `${n} 分钟前`,
            hoursAgo: n => `${n} 小时前`,
            daysAgo: n => `${n} 天前`
        },
        en: {
            pageTitle: "Feedback & Ideas — Tide",
            pageDesc: "Share bug reports, feature ideas, and UX suggestions for Tide across iOS and Android.",
            skip: "Skip to content",
            brandName: "Tide",
            navExperience: "Experience",
            navThemes: "Themes",
            navArchitecture: "Architecture",
            navInstall: "Install",
            navFeedback: "Feedback",
            navCta: "Get Started",
            heroBadge: "✦ Feedback & Feature Requests",
            heroTitle: "Shape the next release of Tide.",
            heroSubtitle: "Spotted a bug, want a new model workflow, or have a practice idea? Drop it here. Every entry goes straight to the maintainer, and you can upvote community requests.",
            statTotal: "Total",
            statFeature: "Features",
            statBug: "Bugs",
            formTitle: "Share your feedback",
            formSub: "No sign-up needed — takes under 30 seconds.",
            draftSaved: "Draft auto-saved",
            clearDraft: "Clear",
            labelKind: "Category",
            kindFeature: "Feature",
            kindFeatureHint: "New capability or idea",
            kindBug: "Bug Report",
            kindBugHint: "Issue or glitch",
            kindUx: "UX Polish",
            kindUxHint: "Voice, flow, layout",
            kindOther: "Other",
            kindOtherHint: "Docs, install, notes",
            labelPlatform: "Platform",
            platAllSub: "iOS & Android",
            detectedPrefix: "✦ Auto-detected platform: ",
            labelTitle: "Summary",
            similarTitle: "Similar feedback already exists — upvote directly:",
            labelDesc: "Details",
            labelVersion: "OS / Build (optional)",
            versionPlaceholder: "iOS 26.1 / Android 15",
            labelContact: "Contact (optional)",
            contactPlaceholder: "Email / WeChat / GitHub",
            privacyNote: "Your contact info is private to the maintainer and never shown publicly. Never paste API keys here.",
            submitBtn: "Submit Feedback",
            submittingBtn: "Submitting…",
            filterAll: "All",
            sortRecent: "Newest",
            sortTop: "Most Voted",
            searchPlaceholder: "Search submitted bugs or ideas...",
            kindAllOpt: "All Categories",
            emptyTitle: "No feedback matches yet",
            emptyDesc: "Be the first to share an idea on the left, or clear your filters.",
            offlineTitle: "Feedback service is temporarily unreachable",
            offlineDesc: "The feedback backend may not be running yet or your connection dropped. Retry below, or open a GitHub Issue instead.",
            retryBtn: "Retry",
            githubIssuesBtn: "Open GitHub Issues",
            backHome: "Back to Home",
            footerCopy: "© 2026 gd306 · Tide · MIT License",
            statusLabels: {
                open: "Under Review",
                planned: "Planned",
                in_progress: "In Progress",
                done: "Shipped"
            },
            kindLabels: {
                feature: "Feature",
                bug: "Bug",
                ux: "UX Polish",
                other: "Other"
            },
            titlePlaceholders: {
                feature: "e.g., Let learners configure daily Correction Book review limits",
                bug: "e.g., Speech capture stalls after switching Bluetooth earbuds on iOS",
                ux: "e.g., Make the skip button easier to reach during repair prompts",
                other: "e.g., Add troubleshooting tips for custom endpoints on Android"
            },
            descPlaceholders: {
                feature: "Describe your study workflow, model setup, and expected interaction…",
                bug: "Describe what happened, steps to reproduce, OS version, and voice path (or insert template above)…",
                ux: "Tell us what feels rough and how you would love it to behave…",
                other: "Any thoughts, docs suggestions, or open-source notes for Tide…"
            },
            templates: {
                bug: {
                    label: "+ Insert Bug Template",
                    text: "[Device & OS]\n[Model & Voice Path] Native Realtime / On-Device Speech & TTS\n[Steps to Reproduce]\n1. \n2. \n[Actual Result]\n[Expected Result]\n"
                },
                feature: {
                    label: "+ Insert Idea Template",
                    text: "[Study Scenario]\n[Expected Behavior]\n[Notes / References]\n"
                },
                ux: {
                    label: "+ Insert UX Template",
                    text: "[Current Friction]\n[Suggested Improvement]\n"
                },
                other: {
                    label: "+ Insert Outline",
                    text: "[Topic]\n[Details]\n"
                }
            },
            quickTags: {
                bug: ["Voice Call", "Repair Flow", "Model Config", "Captions / Translate", "Backup", "Themes"],
                feature: ["Voice Models", "Correction Book", "Vocabulary", "Topics", "Languages", "Shortcuts"],
                ux: ["Pause Tiers", "Layout", "Animation", "Copy", "Settings"],
                other: ["Install", "Docs", "Open Source"]
            },
            errors: {
                titleShort: "Please enter a summary of at least 2 characters.",
                titleLong: "Please keep the summary within 120 characters.",
                descShort: "Please enter at least 5 characters of details.",
                descLong: "Please keep the details within 4,000 characters.",
                rateLimited: "Too many submissions in a short time. Please wait a moment.",
                network: "Could not reach the feedback service. Please retry or use GitHub Issues.",
                server: "Could not submit right now. Please verify your input and retry."
            },
            successMsg: "Thank you! Your feedback has been saved to the board.",
            successWithContact: "Thank you! Your feedback is live and your contact was saved privately.",
            themeLabels: { group: "Theme mode", system: "System", light: "Light", dark: "Dark" },
            devReplyBadge: "Developer Reply",
            justNow: "Just now",
            minsAgo: n => `${n}m ago`,
            hoursAgo: n => `${n}h ago`,
            daysAgo: n => `${n}d ago`
        }
    };

    const state = {
        language: "zh",
        themeMode: "system",
        kind: "feature",
        platform: "ALL",
        detectedPlatform: "ALL",
        filterPlatform: "any",
        filterKind: "all",
        filterSort: "recent",
        filterQuery: "",
        items: [],
        allLoadedItems: [],
        highlightId: null,
        submitting: false,
        feedFailed: false,
        fetchSeq: 0,
        fetchController: null,
        searchTimer: null
    };

    const colorSchemeMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

    // --- Theme management (exact parity with app.js) ---
    function updateThemeIndicator() {
        const activeBtn = $('[data-theme-option][aria-checked="true"]');
        const indicator = $(".theme-switcher .theme-indicator");
        if (!activeBtn || !indicator) return;
        indicator.style.width = `${activeBtn.offsetWidth}px`;
        indicator.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    }

    function updateThemeLabels() {
        const group = $("[data-theme-group]");
        const copy = i18n[state.language].themeLabels;
        if (group) group.setAttribute("aria-label", copy.group);
        $$("[data-theme-option]").forEach(btn => {
            const label = copy[btn.dataset.themeOption];
            if (label) {
                btn.title = label;
                btn.setAttribute("aria-label", label);
            }
        });
    }

    function applyTheme(nextMode, persist = true) {
        state.themeMode = (nextMode === "light" || nextMode === "dark" || nextMode === "system") ? nextMode : "system";
        const prefersDark = colorSchemeMedia ? colorSchemeMedia.matches : true;
        const resolved = state.themeMode === "system" ? (prefersDark ? "dark" : "light") : state.themeMode;
        const root = document.documentElement;
        root.dataset.themeMode = state.themeMode;
        root.dataset.theme = resolved;
        root.style.colorScheme = resolved;
        $$("[data-theme-option]").forEach(btn => {
            const selected = btn.dataset.themeOption === state.themeMode;
            btn.setAttribute("aria-checked", String(selected));
            btn.tabIndex = selected ? 0 : -1;
        });
        requestAnimationFrame(updateThemeIndicator);
        if (persist) {
            try { localStorage.setItem(THEME_KEY, state.themeMode); } catch (_) {}
        }
    }

    function initTheme() {
        const options = ["system", "light", "dark"];
        let initial = document.documentElement.dataset.themeMode || "system";
        try {
            const q = new URLSearchParams(window.location.search).get("theme");
            const saved = localStorage.getItem(THEME_KEY);
            if (q === "light" || q === "dark" || q === "system") initial = q;
            else if (saved === "light" || saved === "dark" || saved === "system") initial = saved;
        } catch (_) {}
        applyTheme(initial, false);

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
            const onChange = () => {
                if (state.themeMode === "system") applyTheme("system", false);
            };
            if (typeof colorSchemeMedia.addEventListener === "function") {
                colorSchemeMedia.addEventListener("change", onChange);
            } else if (typeof colorSchemeMedia.addListener === "function") {
                colorSchemeMedia.addListener(onChange);
            }
        }
    }

    // --- Platform Detection (iOS / Android / ALL) ---
    function detectUserPlatform() {
        const ua = (navigator.userAgent || "").toLowerCase();
        const plat = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "").toLowerCase();
        if (/iphone|ipad|ipod/.test(ua) || (plat === "macintel" && navigator.maxTouchPoints > 1)) {
            return "iOS";
        }
        if (ua.includes("android")) {
            return "Android";
        }
        return "ALL";
    }

    function isMacDesktop() {
        const plat = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "").toLowerCase();
        return plat.includes("mac") && !(navigator.maxTouchPoints > 1);
    }

    // --- Language ---
    function t() {
        return i18n[state.language];
    }

    function applyLanguage(nextLang, persist = true) {
        state.language = nextLang === "en" ? "en" : "zh";
        const copy = t();
        document.documentElement.lang = state.language === "zh" ? "zh-CN" : "en";
        document.title = copy.pageTitle;
        const descMeta = $('meta[name="description"]');
        if (descMeta) descMeta.setAttribute("content", copy.pageDesc);

        $$("[data-fb-i18n]").forEach(el => {
            const key = el.dataset.fbI18n;
            if (typeof copy[key] === "string") {
                el.textContent = copy[key];
            }
        });

        const langBtn = $("[data-language]");
        if (langBtn) {
            $("span", langBtn).textContent = state.language === "zh" ? "EN" : "中文";
            langBtn.setAttribute("aria-label", state.language === "zh" ? "Switch to English" : "切换至简体中文");
        }

        const mobileFb = $(".mobile-feedback-link");
        if (mobileFb) {
            mobileFb.setAttribute("aria-label", copy.navFeedback);
            mobileFb.title = copy.navFeedback;
        }

        const versionInput = $("#fb-version");
        if (versionInput) versionInput.placeholder = copy.versionPlaceholder;

        const contactInput = $("#fb-contact");
        if (contactInput) contactInput.placeholder = copy.contactPlaceholder;

        const searchInput = $("#fb-search");
        if (searchInput) searchInput.placeholder = copy.searchPlaceholder;

        updateDynamicCopy();
        updateThemeLabels();
        renderSmartChips();
        renderSimilarMatches();
        renderFeed();
        requestAnimationFrame(updateThemeIndicator);

        if (persist) {
            try { localStorage.setItem(LANG_KEY, state.language); } catch (_) {}
        }
    }

    function updateDynamicCopy() {
        const copy = t();
        const titleEl = $("#fb-title");
        const descEl = $("#fb-description");
        if (titleEl) titleEl.placeholder = copy.titlePlaceholders[state.kind] || copy.titlePlaceholders.feature;
        if (descEl) descEl.placeholder = copy.descPlaceholders[state.kind] || copy.descPlaceholders.feature;

        const pill = $("#platform-detect-pill");
        if (pill) {
            if ((state.detectedPlatform === "iOS" || state.detectedPlatform === "Android") && state.platform === state.detectedPlatform) {
                pill.textContent = `${copy.detectedPrefix}${state.detectedPlatform}`;
                pill.hidden = false;
            } else {
                pill.hidden = true;
            }
        }

        const shortcut = $("#shortcut-hint");
        if (shortcut) {
            shortcut.textContent = isMacDesktop() ? "⌘ + Enter" : "Ctrl + Enter";
        }
    }

    // --- Smart Chips & Templates ---
    function renderSmartChips() {
        const container = $("#smart-chips");
        if (!container) return;
        const copy = t();
        const tmpl = copy.templates[state.kind] || copy.templates.feature;
        const tags = copy.quickTags[state.kind] || [];

        container.replaceChildren();

        const tmplBtn = document.createElement("button");
        tmplBtn.type = "button";
        tmplBtn.className = "fb-chip fb-chip-template";
        tmplBtn.textContent = tmpl.label;
        tmplBtn.addEventListener("click", () => {
            const desc = $("#fb-description");
            if (!desc) return;
            const current = desc.value.trim();
            desc.value = current ? `${current}\n\n${tmpl.text}` : tmpl.text;
            desc.focus();
            updateCounters();
            saveDraft();
        });
        container.appendChild(tmplBtn);

        tags.forEach(tag => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "fb-chip";
            chip.textContent = `# ${tag}`;
            chip.addEventListener("click", () => {
                const desc = $("#fb-description");
                if (!desc) return;
                const token = `[${tag}] `;
                if (!desc.value.includes(token)) {
                    desc.value = desc.value ? `${token}${desc.value}` : token;
                    updateCounters();
                    saveDraft();
                }
                desc.focus();
            });
            container.appendChild(chip);
        });
    }

    // --- Selectors ---
    function setKind(nextKind, shouldSave = true) {
        if (!["feature", "bug", "ux", "other"].includes(nextKind)) return;
        state.kind = nextKind;
        $$("#kind-group .fb-kind-btn").forEach(btn => {
            const selected = btn.dataset.kind === nextKind;
            btn.classList.toggle("is-selected", selected);
            btn.setAttribute("aria-checked", String(selected));
        });
        updateDynamicCopy();
        renderSmartChips();
        if (shouldSave) saveDraft();
    }

    function setPlatform(nextPlatform, shouldSave = true) {
        if (!["ALL", "iOS", "Android"].includes(nextPlatform)) return;
        state.platform = nextPlatform;
        $$("#platform-group .fb-seg-btn").forEach(btn => {
            const selected = btn.dataset.platform === nextPlatform;
            btn.classList.toggle("is-selected", selected);
            btn.setAttribute("aria-checked", String(selected));
        });
        updateDynamicCopy();
        if (shouldSave) saveDraft();
    }

    // --- Counters & Draft Auto-Save ---
    function updateCounters() {
        const titleEl = $("#fb-title");
        const descEl = $("#fb-description");
        const titleCounter = $("#title-counter");
        const descCounter = $("#desc-counter");
        if (titleEl && titleCounter) titleCounter.textContent = `${titleEl.value.length} / 120`;
        if (descEl && descCounter) descCounter.textContent = `${descEl.value.length} / 4000`;
    }

    function saveDraft() {
        const title = ($("#fb-title")?.value || "").trim();
        const description = ($("#fb-description")?.value || "").trim();
        const contact = ($("#fb-contact")?.value || "").trim();
        const appVersion = ($("#fb-version")?.value || "").trim();
        const badge = $("#draft-status");

        if (!title && !description && !contact && !appVersion) {
            try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
            if (badge) badge.hidden = true;
            return;
        }
        try {
            localStorage.setItem(DRAFT_KEY, JSON.stringify({
                kind: state.kind,
                platform: state.platform,
                title: $("#fb-title")?.value || "",
                description: $("#fb-description")?.value || "",
                contact: $("#fb-contact")?.value || "",
                app_version: appVersion
            }));
            if (badge) badge.hidden = false;
        } catch (_) {}
    }

    function restoreDraft() {
        try {
            const raw = localStorage.getItem(DRAFT_KEY);
            if (!raw) return false;
            const draft = JSON.parse(raw);
            if (!draft || typeof draft !== "object") return false;
            if (draft.kind) setKind(draft.kind, false);
            if (draft.platform) setPlatform(draft.platform, false);
            if (typeof draft.title === "string") $("#fb-title").value = draft.title;
            if (typeof draft.description === "string") $("#fb-description").value = draft.description;
            if (typeof draft.contact === "string") $("#fb-contact").value = draft.contact;
            if (typeof draft.app_version === "string" && draft.app_version) {
                $("#fb-version").value = draft.app_version;
            }
            const hasText = Boolean(
                (draft.title || "").trim() ||
                (draft.description || "").trim() ||
                (draft.contact || "").trim() ||
                (draft.app_version || "").trim()
            );
            const badge = $("#draft-status");
            if (badge) badge.hidden = !hasText;
            updateCounters();
            return hasText;
        } catch (_) {
            return false;
        }
    }

    function clearDraft() {
        try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
        $("#fb-title").value = "";
        $("#fb-description").value = "";
        $("#fb-contact").value = "";
        $("#fb-version").value = "";
        const badge = $("#draft-status");
        if (badge) badge.hidden = true;
        updateCounters();
        renderSimilarMatches();
    }

    // --- Smart Duplicate Hint ---
    function tokenize(text) {
        const clean = (text || "").toLowerCase().trim();
        if (!clean) return [];
        const parts = clean.split(/[\s,.;:!?/\\()[\]{}，。；：！？、\-_]+/).filter(s => s.length >= 2);
        const grams = new Set(parts);
        const cjk = clean.replace(/[^\u4e00-\u9fff]/g, "");
        for (let i = 0; i < cjk.length - 1; i++) {
            grams.add(cjk.slice(i, i + 2));
        }
        return Array.from(grams);
    }

    function renderSimilarMatches() {
        const box = $("#similar-box");
        const list = $("#similar-list");
        const query = ($("#fb-title")?.value || "").trim();
        if (!box || !list) return;

        if (query.length < 3 || !state.allLoadedItems.length) {
            box.hidden = true;
            return;
        }

        const qLower = query.toLowerCase();
        const qTokens = tokenize(query);
        const scored = [];

        for (const item of state.allLoadedItems) {
            const hay = `${item.title} ${item.description}`.toLowerCase();
            let score = 0;
            if (hay.includes(qLower)) score += 6;
            for (const tok of qTokens) {
                if (item.title.toLowerCase().includes(tok)) score += 2;
                else if (hay.includes(tok)) score += 1;
            }
            if (score >= 2) scored.push({ item, score });
        }

        scored.sort((a, b) => b.score - a.score || b.item.upvotes - a.item.upvotes);
        const top = scored.slice(0, 3);

        if (!top.length) {
            box.hidden = true;
            return;
        }

        list.replaceChildren();
        top.forEach(({ item }) => {
            const row = document.createElement("div");
            row.className = "fb-similar-item";

            const title = document.createElement("span");
            title.className = "fb-similar-title";
            title.textContent = `[${item.platform}] ${item.title}`;

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `fb-similar-vote${item.voted ? " is-voted" : ""}`;
            btn.textContent = `▲ ${item.upvotes}`;
            btn.addEventListener("click", () => toggleUpvote(item.id));

            row.append(title, btn);
            list.appendChild(row);
        });
        box.hidden = false;
    }

    // --- Relative Time ---
    function formatRelativeTime(iso) {
        if (!iso) return "";
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return "";
        const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
        const copy = t();
        if (diffSec < 60) return copy.justNow;
        const mins = Math.floor(diffSec / 60);
        if (mins < 60) return copy.minsAgo(mins);
        const hours = Math.floor(mins / 60);
        if (hours < 24) return copy.hoursAgo(hours);
        const days = Math.floor(hours / 24);
        if (days < 14) return copy.daysAgo(days);
        return date.toISOString().slice(0, 10);
    }

    // --- Alert Helper ---
    function showAlert(kind, message) {
        const el = $("#form-alert");
        if (!el) return;
        el.className = `fb-alert ${kind === "success" ? "is-success" : "is-error"}`;
        el.textContent = message;
        el.hidden = false;
    }

    function hideAlert() {
        const el = $("#form-alert");
        if (el) el.hidden = true;
    }

    // --- API Calls ---
    function updateStats(stats) {
        if (!stats) return;
        const set = (id, val) => {
            const el = $(id);
            if (el) el.textContent = String(val ?? 0);
        };
        set("#stat-total", stats.total);
        set("#stat-feature", stats.feature);
        set("#stat-bug", stats.bug);
        set("#stat-ios", stats.ios);
        set("#stat-android", stats.android);
        set("#stat-all", stats.all_platform);
    }

    async function fetchFeedback() {
        const seq = ++state.fetchSeq;
        if (state.fetchController) {
            state.fetchController.abort();
        }
        const controller = typeof AbortController === "function" ? new AbortController() : null;
        state.fetchController = controller;

        const params = new URLSearchParams();
        if (state.filterPlatform && state.filterPlatform !== "any") {
            params.set("platform", state.filterPlatform);
        }
        if (state.filterKind && state.filterKind !== "all") {
            params.set("kind", state.filterKind);
        }
        if (state.filterSort) {
            params.set("sort", state.filterSort);
        }
        if (state.filterQuery.trim()) {
            params.set("q", state.filterQuery.trim());
        }
        params.set("limit", "40");

        try {
            const res = await fetch(`${API_BASE}?${params.toString()}`, {
                headers: { "Accept": "application/json" },
                signal: controller ? controller.signal : undefined
            });
            if (seq !== state.fetchSeq) return;
            if (!res.ok) throw new Error("fetch_failed");
            const data = await res.json();
            if (seq !== state.fetchSeq) return;
            state.feedFailed = false;
            state.items = Array.isArray(data.items) ? data.items : [];
            if (state.filterPlatform === "any" && state.filterKind === "all" && !state.filterQuery.trim()) {
                state.allLoadedItems = state.items.slice();
            } else if (!state.allLoadedItems.length) {
                state.allLoadedItems = state.items.slice();
            }
            updateStats(data.stats);
            renderFeed();
            renderSimilarMatches();
        } catch (err) {
            if (err && err.name === "AbortError") return;
            if (seq !== state.fetchSeq) return;
            state.feedFailed = true;
            state.items = [];
            renderFeed();
        }
    }

    function renderFeed() {
        const list = $("#feedback-list");
        const empty = $("#feedback-empty");
        const errBox = $("#feedback-error");
        if (!list || !empty) return;

        list.replaceChildren();

        if (state.feedFailed) {
            empty.hidden = true;
            if (errBox) errBox.hidden = false;
            return;
        }
        if (errBox) errBox.hidden = true;

        if (!state.items.length) {
            empty.hidden = false;
            return;
        }
        empty.hidden = true;

        const copy = t();

        state.items.forEach(item => {
            const card = document.createElement("article");
            card.className = "fb-glass-card fb-item-card";
            card.dataset.itemId = String(item.id);
            if (state.highlightId === item.id) {
                card.classList.add("is-highlight");
            }

            // Upvote button (DOM built safely without untrusted innerHTML)
            const voteBtn = document.createElement("button");
            voteBtn.type = "button";
            voteBtn.className = `fb-upvote-btn${item.voted ? " is-voted" : ""}`;
            voteBtn.setAttribute("aria-pressed", String(Boolean(item.voted)));
            voteBtn.setAttribute(
                "aria-label",
                state.language === "zh" ? `点赞同求（当前 ${item.upvotes || 0}）` : `Upvote (${item.upvotes || 0})`
            );
            const arrowSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            arrowSvg.setAttribute("viewBox", "0 0 24 24");
            arrowSvg.setAttribute("aria-hidden", "true");
            const arrowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
            arrowPath.setAttribute("d", "m18 15-6-6-6 6");
            arrowSvg.appendChild(arrowPath);
            const countSpan = document.createElement("span");
            countSpan.className = "fb-upvote-count";
            countSpan.textContent = String(item.upvotes || 0);
            voteBtn.append(arrowSvg, countSpan);
            voteBtn.addEventListener("click", () => toggleUpvote(item.id));

            // Body
            const body = document.createElement("div");
            body.className = "fb-item-body";

            const meta = document.createElement("div");
            meta.className = "fb-item-meta";

            const kindTag = document.createElement("span");
            kindTag.className = `fb-tag fb-tag-${item.kind}`;
            kindTag.textContent = copy.kindLabels[item.kind] || item.kind;
            meta.appendChild(kindTag);

            const platTag = document.createElement("span");
            platTag.className = "fb-tag fb-tag-platform";
            platTag.textContent = item.platform;
            meta.appendChild(platTag);

            if (item.app_version) {
                const verTag = document.createElement("span");
                verTag.className = "fb-tag fb-tag-version";
                verTag.textContent = item.app_version;
                meta.appendChild(verTag);
            }

            const statusKey = item.status || "open";
            const statusTag = document.createElement("span");
            statusTag.className = `fb-tag fb-tag-status-${statusKey}`;
            statusTag.textContent = copy.statusLabels[statusKey] || statusKey;
            meta.appendChild(statusTag);

            const timeEl = document.createElement("time");
            timeEl.className = "fb-item-time";
            timeEl.dateTime = item.created_at || "";
            timeEl.textContent = formatRelativeTime(item.created_at);
            meta.appendChild(timeEl);

            const title = document.createElement("h3");
            title.className = "fb-item-title";
            title.textContent = item.title;

            const desc = document.createElement("p");
            desc.className = "fb-item-desc";
            desc.textContent = item.description;

            body.append(meta, title, desc);

            if (item.admin_reply) {
                const replyBox = document.createElement("div");
                replyBox.className = "fb-dev-reply";

                const replyHead = document.createElement("div");
                replyHead.className = "fb-dev-reply-head";

                const replyBrand = document.createElement("span");
                replyBrand.className = "fb-dev-reply-badge";
                const icon = document.createElement("img");
                icon.src = "assets/app-icon.png";
                icon.alt = "";
                icon.width = 16;
                icon.height = 16;
                const badgeText = document.createElement("span");
                badgeText.textContent = copy.devReplyBadge;
                replyBrand.append(icon, badgeText);
                replyHead.appendChild(replyBrand);

                if (item.admin_reply_at) {
                    const replyTime = document.createElement("time");
                    replyTime.className = "fb-dev-reply-time";
                    replyTime.dateTime = item.admin_reply_at;
                    replyTime.textContent = formatRelativeTime(item.admin_reply_at);
                    replyHead.appendChild(replyTime);
                }

                const replyText = document.createElement("p");
                replyText.className = "fb-dev-reply-text";
                replyText.textContent = item.admin_reply;

                replyBox.append(replyHead, replyText);
                body.appendChild(replyBox);
            }

            card.append(voteBtn, body);
            list.appendChild(card);
        });
    }

    async function toggleUpvote(itemId) {
        try {
            const res = await fetch(`${API_BASE}/${encodeURIComponent(itemId)}/upvote`, {
                method: "POST",
                headers: { "Accept": "application/json" }
            });
            if (!res.ok) return;
            const data = await res.json();
            const applyUpdate = list => {
                const target = list.find(x => x.id === itemId);
                if (target) {
                    target.upvotes = data.upvotes;
                    target.voted = Boolean(data.voted);
                }
            };
            applyUpdate(state.items);
            applyUpdate(state.allLoadedItems);
            renderFeed();
            renderSimilarMatches();
        } catch (_) {}
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (state.submitting) return;
        hideAlert();

        const copy = t();
        const title = ($("#fb-title")?.value || "").trim();
        const description = ($("#fb-description")?.value || "").trim();
        const contact = ($("#fb-contact")?.value || "").trim();
        const appVersion = ($("#fb-version")?.value || "").trim();
        const website = ($("#fb-website")?.value || "").trim();

        if (title.length < 2) {
            showAlert("error", copy.errors.titleShort);
            $("#fb-title")?.focus();
            return;
        }
        if (title.length > 120) {
            showAlert("error", copy.errors.titleLong);
            $("#fb-title")?.focus();
            return;
        }
        if (description.length < 5) {
            showAlert("error", copy.errors.descShort);
            $("#fb-description")?.focus();
            return;
        }
        if (description.length > 4000) {
            showAlert("error", copy.errors.descLong);
            $("#fb-description")?.focus();
            return;
        }

        const btn = $("#btn-submit");
        const label = $(".fb-submit-label", btn);
        state.submitting = true;
        btn.classList.add("is-loading");
        btn.disabled = true;
        if (label) label.textContent = copy.submittingBtn;

        try {
            const res = await fetch(API_BASE, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    kind: state.kind,
                    platform: state.platform,
                    title,
                    description,
                    app_version: appVersion,
                    contact,
                    website
                })
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (res.status === 429) {
                    showAlert("error", copy.errors.rateLimited);
                } else if (res.status === 404 || res.status === 405 || res.status >= 502) {
                    showAlert("error", copy.errors.network);
                } else if (payload.error === "title_too_short") {
                    showAlert("error", copy.errors.titleShort);
                } else if (payload.error === "title_too_long") {
                    showAlert("error", copy.errors.titleLong);
                } else if (payload.error === "description_too_short") {
                    showAlert("error", copy.errors.descShort);
                } else if (payload.error === "description_too_long") {
                    showAlert("error", copy.errors.descLong);
                } else {
                    showAlert("error", copy.errors.server);
                }
                return;
            }

            const created = payload.item;
            clearDraft();
            showAlert("success", payload.contact_saved ? copy.successWithContact : copy.successMsg);

            if (created && created.id) {
                state.highlightId = created.id;
                state.allLoadedItems = [created, ...state.allLoadedItems.filter(x => x.id !== created.id)];
            }
            state.filterPlatform = "any";
            state.filterKind = "all";
            state.filterSort = "recent";
            state.filterQuery = "";
            syncFilterUI();
            await fetchFeedback();
        } catch (_) {
            showAlert("error", copy.errors.network);
        } finally {
            state.submitting = false;
            btn.classList.remove("is-loading");
            btn.disabled = false;
            if (label) label.textContent = t().submitBtn;
        }
    }

    function syncFilterUI() {
        $$("#filter-platform .fb-filter-pill").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.filterPlatform === state.filterPlatform);
        });
        $$("#filter-sort .fb-sort-btn").forEach(btn => {
            btn.classList.toggle("is-active", btn.dataset.sort === state.filterSort);
        });
        const kindSel = $("#filter-kind");
        if (kindSel) kindSel.value = state.filterKind;
        const searchEl = $("#fb-search");
        if (searchEl) searchEl.value = state.filterQuery;
    }

    function initScrollHeader() {
        const header = $(".site-header");
        if (!header) return;
        const onScroll = () => {
            header.classList.toggle("is-scrolled", window.scrollY > 18);
            const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const ratio = Math.min(1, Math.max(0, window.scrollY / max));
            header.style.setProperty("--scroll-progress", ratio.toFixed(4));
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
    }

    // --- Boot ---
    initTheme();
    initScrollHeader();

    state.detectedPlatform = detectUserPlatform();
    setPlatform(state.detectedPlatform, false);
    setKind("feature", false);

    let initialLang = "zh";
    try {
        const queryLang = new URLSearchParams(window.location.search).get("lang");
        const savedLang = localStorage.getItem(LANG_KEY);
        if (queryLang === "en" || queryLang === "zh") initialLang = queryLang;
        else if (savedLang === "en" || savedLang === "zh") initialLang = savedLang;
        else if (navigator.language && !navigator.language.toLowerCase().startsWith("zh")) initialLang = "en";
    } catch (_) {}

    restoreDraft();
    applyLanguage(initialLang, false);
    fetchFeedback();

    // Event bindings
    $("[data-language]")?.addEventListener("click", () => {
        applyLanguage(state.language === "zh" ? "en" : "zh", true);
    });

    $$("#kind-group .fb-kind-btn").forEach(btn => {
        btn.addEventListener("click", () => setKind(btn.dataset.kind, true));
    });

    $$("#platform-group .fb-seg-btn").forEach(btn => {
        btn.addEventListener("click", () => setPlatform(btn.dataset.platform, true));
    });

    $("#fb-title")?.addEventListener("input", () => {
        updateCounters();
        saveDraft();
        renderSimilarMatches();
    });

    $("#fb-description")?.addEventListener("input", () => {
        updateCounters();
        saveDraft();
    });

    $("#fb-contact")?.addEventListener("input", saveDraft);
    $("#fb-version")?.addEventListener("input", saveDraft);

    $("#btn-clear-draft")?.addEventListener("click", clearDraft);
    $("#btn-retry-feed")?.addEventListener("click", fetchFeedback);

    $("#feedback-form")?.addEventListener("submit", handleSubmit);
    $("#feedback-form")?.addEventListener("keydown", event => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            $("#feedback-form")?.requestSubmit();
        }
    });

    $$("#filter-platform .fb-filter-pill").forEach(btn => {
        btn.addEventListener("click", () => {
            state.filterPlatform = btn.dataset.filterPlatform || "any";
            syncFilterUI();
            fetchFeedback();
        });
    });

    $$("#filter-sort .fb-sort-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            state.filterSort = btn.dataset.sort || "recent";
            syncFilterUI();
            fetchFeedback();
        });
    });

    $("#filter-kind")?.addEventListener("change", event => {
        state.filterKind = event.target.value || "all";
        fetchFeedback();
    });

    $("#fb-search")?.addEventListener("input", event => {
        state.filterQuery = event.target.value || "";
        clearTimeout(state.searchTimer);
        state.searchTimer = setTimeout(fetchFeedback, 240);
    });

    window.addEventListener("resize", updateThemeIndicator, { passive: true });
})();
