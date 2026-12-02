# Conversation Repair and Model Routing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Preserve existing settings while allowing separate voice/vocabulary model selection, automatically invite repair after explicit corrections and retain contextual review records on iOS/Android.

**Architecture:** Add device-only model catalog and purpose resolution without switching a shared mutable model during requests. Add a bounded, cancellable correction event workflow and extend optional saved-correction fields with backward-compatible defaults. Platform coordinators own UI and provider invocation; domain types own validation, deduplication and state transitions.

**Tech Stack:** Swift/SwiftUI, Kotlin/Compose, existing Foundation/Coroutines/JSON clients; no new third-party dependency.

**Spec:** docs/superpowers/specs/2026-12-01-conversation-repair-and-model-routing-design.md

## Global Constraints

- 保留现有 AI 模型配置入口，新增语音通话模型与词汇释义模型两个下拉框；默认跟随当前模型。
- 仅本地保存模型配置，不把密钥、设备配置或凭据放入学习档案。
- iOS 与 Android 同步实现；既有应用身份、密钥、学习记录、备份和账户默认关闭策略保持兼容。
- 每次最多纠一处；最多两次自动重说；允许跳过；立即模仿属于 assisted。
- 上下文快照最多4000 Unicode scalars，原句/改正/每次尝试最多2000，解释/反馈最多4000；旧档可缺省。
- 初始实现使用合成凭据和受控 fixture。用户后续明确授权真机安装、验证、通过后合并推送，并授权 Tide 本机身份迁移；实际执行及在线边界见 `docs/verification/2026-12-01-conversation-repair-model-routing.md`。不部署服务。

## Review Focus

- Two roles use different recipients concurrently: each must use its own key/consent/capture and reject stale results (tasks1/2).
- Editing/deleting a referenced model: IDs stay stable, removal warns and resets only its references, without deleting shared key (tasks1/2).
- Native realtime final transcripts arrive late or duplicate: correction binds to exact passage revision and cannot attach to a new conversation (tasks3/4/5).
- A new topic or skipped repair is not an incorrect answer; no second competing spoken reply from extraction (tasks3/4/5).
- Old imports and deletion/edit of source records: optional fields decode and contextual records disappear with invalid sources; imitation never counts independent (task3).

## Task 1: iOS model catalog, role routing and settings

**Files:** create Domain/ModelRouting.swift, Tests/ModelRoutingTests.swift; modify Application/ModelSettings.swift, APIClient.swift, ConversationCoordinator.swift, ModelProviderSettingsView.swift, ConversationVoiceTransport.swift, vocabulary/translation consumers and localizations as required (under mobile/ios only).

**Interfaces:** ModelPurpose (voice,vocabulary,default), SavedModelProfile stable id/configuration/voiceMode; ModelRoutingSelection resolves profiles with nil role IDs meaning follow default. Coordinator exposes voiceConfiguration and vocabularyConfiguration and the catalog to settings. API calls capture effective configuration explicitly or use isolated clients; consent checks actual configuration. Existing modelConfiguration remains default selection. Voice mode automatic/device preserves existing default.

- [x] Write migration/default-follow tests, pinned role independence, same-provider variants/custom endpoints, edit/delete IDs, corrupt/missing reference no silent recipient substitution, role-specific request/consent and stale callback tests.
- [x] Run focused tests first and record expected failures.
- [x] Implement device-only catalog migration, immutable purpose routing, per-recipient consent, role-specific key readiness and caches; preserve final-assessment original model identity.
- [x] Add two native dropdowns in existing AI model section; catalog selection/add/edit/remove remain in existing entry, removal confirms affected uses; voice mode and actual native model explained.
- [x] Run affected Swift tests plus app compile under root scheduling; report exact files/test evidence and stage only owned files for root commit.

## Task 2: Android model catalog, role routing and settings

**Files:** create core/ModelRouting.kt and core/ModelRoutingTest.kt; modify network/ProviderConfigurationStore.kt, ProviderTeachingClient.kt, TideEnglishViewModel.kt, ui/ModelConfigurationDialog.kt, SettingsScreen.kt, vocabulary/translation consumers and resources (under mobile/android only).

**Interfaces:** Same conceptual contracts as Task1 with Kotlin idioms; captured configuration used for actual request, credential, consent and result validity. Existing default model remains backward compatible.

- [x] Write and run failing tests for catalog migration/follow/pins/edit/delete/invalid reference and controlled HTTP requests to two configured endpoints, correct credentials and stale response rejection.
- [x] Implement catalog persistence and actual purpose routing without temporary global mutation; role-specific consent/readiness/errors.
- [x] Add dropdowns and catalog management in existing native settings, safe removal, automatic/device voice mode.
- [x] Run JVM tests and compile affected sources with existing JDK17/SDK; root schedules heavy checks and commits owned changes.

## Task 3: Contextual correction archive and repair state contracts (both platforms)

**Files:** modify Swift Domain/PracticeLibrary.swift, PracticePrompts.swift, LearningEngine.swift as needed and Kotlin core counterparts; create Domain/ConversationRepair.swift, Tests/ConversationRepairTests.swift and core/ConversationRepair.kt, tests; modify TeachingPolicy.swift and generated matching Kotlin policies by root generation coordination. Do not edit platform coordinators/UI or ModelRouting files.

**Interfaces:** SavedCorrection gains optional context/topic/origin and bounded attempts/status; old init/decode remain valid. RepairAttempt holds text/feedback/result/time with at most2 automatic attempts. ConversationRepairSession is pure state machine bound sessionID/language/source passage/revision/model identity/generation. It consumes structured correction/attempt events and provides pending state and prompt directions, skip/reset, stale identity rejection. Structured model prompts/results extract only an actual correction in supplied user+assistant text, not style or false ASR, and judge semantic repair/skip/new topic distinctly. Stable source/version+corrected dedup merges automatic attempts.

- [x] Tests first: old correction archive roundtrip; bounded optional context/attempt fields; invalid field rejection; duplicates merge; source edit/delete invalidates; semantic accepted/needsRetry/skip/uncertain; at most2; late/duplicate event/generation rejected; reset/withdraw/ended ignored; imitation always assisted.
- [x] Run failing core tests, implement minimal contracts and validation; use identical wire keys/defaults in Swift/Kotlin.
- [x] Provide exact interface usage brief with model schemas/prompt inputs and event-to-state rules for tasks4/5.
- [x] Run new core tests and existing archive/practice tests, report evidence and owned files for root commit.

## Task 4: iOS active conversation integration and contextual notebook

**Files:** Application/ConversationCoordinator.swift and focused new ConversationRepairController.swift (as needed), PracticeViews.swift, RootView/Conversation UI, native transport normalization only if needed, UITests and localizations. Consumes Task1 routes and Task3 exact types.

- [x] Test controlled turn sequences: original user→assistant actual correction→automatic invitation→equivalent repair/one retry/skip/new topic; no records for uncertain/no correction; extraction late and duplicated; original passage revised; ended/revoked/changed recipient cannot write; exactly one spoken reply.
- [x] Integrate stable turn capture and structured extraction with selected voice configuration, automatic saving/updating to practice library; show pending exercise and skip control while retaining5/10/20/30 pause, suppress generic check-in while pending.
- [x] Save to active session safely without weakening ended-history correction guards.
- [x] Expand notebook details with scene/context, reveal answer, attempts/status and original-session navigation; old records render.
- [x] Run Swift full suite and affected offline UI in isolated simulator; compile app.

## Task 5: Android active conversation integration and contextual notebook

**Files:** TideEnglishViewModel.kt, focused ConversationRepairController.kt as needed, PracticeScreens.kt, Conversation UI, resources and instrumented tests. Consumes Tasks2/3 exact types.

- [x] Mirror Task4 controlled event/cancellation tests and active persistence.
- [x] Integrate automatic repair and skip state, save bounded contextual records, one spoken response source, role-specific model route; preserve pause/inactivity limits.
- [x] Expand notebook/context/reveal/attempt/source navigation using existing native components.
- [x] Run JVM suite, lint and debug/isolated test APK builds; root schedules instrumented UI based available runtime.

## Task 6: Integration, independent review and delivery

- [x] Generate Xcode project with tools/generate_project.py; language resources/fixtures/contract checks align both clients.
- [x] Root Python tools tests, swift full suite, Android test/lint/build and affected native offline UI; verify two-role endpoints with synthetic credentials and archive import/export/cancellation boundaries.
- [x] Inspect actual rendered settings and correction notebook at phone and largest supported text size; use existing theme tokens.
- [x] Fresh whole-branch reviewer checks spec/plan, particularly Review Focus; resolve Critical/Important findings and rerun relevant checks.
- [x] Commit completed changes on feature branch, report concrete completion and device/live limitations. User did not authorize new deployment or automatic device reinstall; keep main unchanged until integration is requested.

## Execution

User has confirmed the complete design and requested implementation. Proceed continuously using parallel platform tasks with disjoint file ownership. Root serializes commits and heavy builds; no redundant plan-approval question. Shared contracts are completed before platform repair integration. Spec outranks plan; record necessary implementation rulings in progress ledger.

## Completion evidence

Implementation and independent review fixes completed on the feature branch. See `docs/verification/2026-12-01-conversation-repair-model-routing.md` for final commands/results, the initial UI failures and verified retries, implementation rulings, and hardware/live limits. Android instrumentation could not run without a runtime; test APK compilation passed. No production deployment or device reinstall was performed.
