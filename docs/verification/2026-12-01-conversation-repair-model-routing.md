# 对话纠错复述与模型用途配置验收

日期：2026-12-01。功能分支：`codex/conversation-repair-model-routing`，起点 `07bfebc`。

## 已实现行为

- 统一模型配置入口保存多项配置；语音通话和词汇释义分别选择已保存模型，初始跟随当前默认模型，固定后互不覆盖。
- 请求捕获实际配置、凭据、授权与版本，配置/密钥/许可变化会取消相关请求。结尾学习评估保留原模型身份，缺少原配置时等待处理。
- 对话每轮至多纠正一处，邀请等义重说；最多两次自动尝试，支持跳过、换题，静默结构化辅助不另播报回复。
- 纠错本保留原句、建议、解释、相邻上下文、话题和尝试。先显示场景，主动展开答案，支持查看原对话或另开练习。
- 复述是辅助证据，不提升独立能力；未核实回复暂缓独立评估，不计错误。结束、改句、删记录或撤权后，迟到结果不能附到其他会话。
- 旧档案可缺省新增字段；模型列表、API 密钥和许可保存在设备，不进入学习备份。
- 托管服务仍默认关闭。若部署方原已显式启用，纠错复用现有 `assessment` 结构化辅助通道和原始 lease；不要求服务端改动。

## 验证证据

构建及测试完整日志保存在工作树忽略目录 `.build/repair-routing/`，仅使用合成凭据和受控网络处理器。未向真实模型发送学习内容。

| 范围 | 命令或证据 | 结果 |
|---|---|---|
| Swift 全部领域测试 | `swift test --package-path mobile/ios --scratch-path .build/root-protocol-swift --jobs 2`，`delivery-swift.log` | 473 项通过 |
| Python 工具 | `python3 -m unittest discover -s tools/tests`，`delivery-tools.log` | 110 项通过 |
| 双端契约/资源 | `tools/check_cross_platform.py`、`tools/export_android_content.py --check`、`tools/generate_project.py`（重复生成内容一致） | 通过 |
| 网关原有接口 | Node 22.19，`tests/hosted-helpers.test.ts` 定向 parser 测试，`gateway-repair-contract.log` | 3 项通过，真实 parser 接受两种 schema，并拒绝带 schema 的 lookup |
| Android 全套 | JDK 17，`:app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleUiTestAndroidTest`，`final-android-complete.log` | 通过，549 项 JVM 测试，lint 与两种 APK 构建成功 |
| iOS 最终应用与设置界面 | `tools/run_ios_checks.py --test testSavedModelsCanBePinnedToDifferentRoles`，`final-model-settings.log` | 最终源码编译和 1 项 UI 测试通过；另有修复后 3/3 UI 回归通过 |
| 网关类型检查 | `npm run check`，`gateway-check.log` | 通过 |

iOS 离线界面最初 9 例中 7 例通过。设备用例遇到模拟器 `kAXErrorServerNotFound`，历史用例暴露搜索遮挡 Done；修复后重跑设备回复、历史纠错和最大字体跳过三例，`delivery-ios-ui.log` 为 **3/3 通过**（`delivery-ui.xcresult`）。其余自动保存/两次上限/迟到/换题/中文最大字体/独立模型选择已有通过记录。未将最初失败的整组运行宣称为全绿。

Android 最后一轮 JVM 报告为 549 项、零失败/错误/跳过（72 个测试类），包含用途路由、转写完成事件及延迟核对回归。

已逐张查看 iOS 设置页（语音固定 DeepSeek、词汇跟随 OpenAI）及最大字体深色纠错本截图，控件可访问，文本换行显示。截图保存在 `.build/repair-routing/model-settings-screenshots/` 与 `delivery-screenshots/`。

## 评审与修复

领域独立评审的四项重要问题已修：超长首个回复阻塞、导入将示范前的独立发言标成模仿、辅助练习提升能力、无尝试却标记练习完成。空白格式差异不算纠错。已有覆盖档案来源及语义结果的回归测试。

最终独立评审发现三项重要问题，已完成修复：

1. iOS 挂断前保留未决回复版本，阻止该版本进入普通和结尾评估，也不生成重启恢复票据。明确跳过或换题不标成回答错误。核对失败/超时同样暂缓独立计分。
2. 两端已启用托管通话复用既有 `assessment + schema` 请求契约，保持收件方许可、lease、预算和撤销规则。
3. Android 设备回复等待有时限的本轮核对，使用具体结果指令；第二次失败后明确禁止再邀请，仍由原设备语音通道生成一次回复。

另修复 Android 个人许可错误放行托管、字幕仅存收件方键导致 iOS 历史不可见的问题。实时读取继续隔离收件方，存档另保留双方可读的 `caption2` 快照。共享 JSON fixture 双端核对内容和值。

回归中实际观察到失败后再修复：未决回复 API、Android 回复等待 API、8 秒超时、未知结果的评估延期、已规范化 turn ID 与 completion 不一致，以及领域评审各项。对 OpenAI 原始转写和已有规范化事件保留稳定回合，重复 final 不重复完成；异常文本/历史有上限。

## 执行裁决

- 用户设计确认覆盖常规实现、隔离工作树和验证；不重复请求确认。误判成本仅限可撤销的本地修改。
- 双端分离文件所有权并行实施，根代理串行提交和重型验证；整合冲突由根代理处理。
- 本次保留功能分支，不自动合并、推送、部署或覆盖安装；避免扩大新功能授权范围。
- 增加可选回合 ID，防止快速复述与原句按旧时间窗口合并；旧档无 ID 继续原规则。成本是附加可选元数据。
- 至少保留一项默认配置，删除被引用项前提示并让相关用途恢复跟随。成本是删除最后一项前需要先添加替代配置。
- 仅空白差异不构成语言错误，避免无意义的打断。
- 旧服务若没有稳定转写回合与结束事件，保留字幕而不猜测来源。成本是这类旧流不能自动入纠错本，可用设备识别与朗读。
- 核对无法确定意图时继续对话并暂缓该回复的独立评估，不猜测回答错误。成本是该次不会贡献独立掌握证据。

## 硬件与在线边界

未安装或卸载真机应用，未修改线上服务、账号开关、部署身份或签名团队。没有验证真实麦克风、供应商在线转写或实际语音音质。

Android 只有 JVM、lint、应用及隔离测试 APK 的离线验证；本机没有可用 Android 设备/模拟器系统镜像，instrumentation 未执行。iOS 使用独立模拟器及离线场景。真实服务商断句/转写事件不符合约定时仍需现场排查，不能由构建或合成字幕证明硬件表现。
