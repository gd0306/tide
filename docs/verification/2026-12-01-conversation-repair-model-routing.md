# 对话纠错复述与模型用途配置验收

日期：2026-12-01，2026-12-02 完成真机收尾。功能分支：`codex/conversation-repair-model-routing`，起点 `07bfebc`。

## 已实现行为

- 统一模型配置入口保存多项配置；语音通话和词汇释义分别选择已保存模型，初始跟随当前默认模型，固定后互不覆盖。
- 请求捕获实际配置、凭据、授权与版本，配置/密钥/许可变化会取消相关请求。结尾学习评估保留原模型身份，缺少原配置时等待处理。
- 对话每轮至多纠正一处，邀请等义重说；最多两次自动尝试，支持跳过、换题，静默结构化辅助不另播报回复。
- 纠错本保留原句、建议、解释、相邻上下文、话题和尝试。先显示场景，主动展开答案，支持查看原对话或另开练习。
- 复述是辅助证据，不提升独立能力；未核实回复暂缓独立评估，不计错误。结束、改句、删记录或撤权后，迟到结果不能附到其他会话。
- 旧档案可缺省新增字段；模型列表、API 密钥和许可保存在设备，不进入学习备份。
- 托管服务仍默认关闭。若部署方原已显式启用，纠错复用现有 `assessment` 结构化辅助通道和原始 lease；不要求服务端改动。

## 验证证据

构建及测试完整日志原保存在工作树忽略目录 `.build/repair-routing/`，收尾时随历史构建迁到项目外私有目录。此前离线验证使用合成凭据和受控网络处理器。后续获用户授权的真实供应商验证仅发送合成样例文本，个人学习档案不发送。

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
- 用户后续明确授权真机验证，通过后合并推送 main；又明确要求本机身份迁移为 `com.guodong.tide`。这些操作按后续授权执行，不部署服务。
- 增加可选回合 ID，防止快速复述与原句按旧时间窗口合并；旧档无 ID 继续原规则。成本是附加可选元数据。
- 至少保留一项默认配置，删除被引用项前提示并让相关用途恢复跟随。成本是删除最后一项前需要先添加替代配置。
- 仅空白差异不构成语言错误，避免无意义的打断。
- 旧服务若没有稳定转写回合与结束事件，保留字幕而不猜测来源。成本是这类旧流不能自动入纠错本，可用设备识别与朗读。
- 核对无法确定意图时继续对话并暂缓该回复的独立评估，不猜测回答错误。成本是该次不会贡献独立掌握证据。

## 硬件与在线边界

初始离线阶段未操作真机。后续真机验证与迁移记录见下节；签名团队、线上服务及账号开关不变。

Android 只有 JVM、lint、应用及隔离测试 APK 的离线验证；本机没有可用 Android 设备/模拟器系统镜像，instrumentation 未执行。iOS 初始阶段使用独立模拟器及离线场景。真实服务商断句/转写事件不符合约定时仍需现场排查，不能由构建或合成字幕证明硬件表现。

## 后续真机验证与身份迁移

用户授权在 iPhone 17（iOS 27.2.1）验证，通过后合并推送；又要求将旧本机安装标识迁移为 `com.guodong.tide`。最新私有回滚快照、签名材料、构建和诊断均保存在项目外私有目录，不提交个人资料。

- 迁移前后完整 JSON 学习档案、全部原有 UserDefaults 值及 SQLite integrity 核对通过，包含 65 条会话及 30 秒语音停顿设置。偏好文件按新 Bundle ID 重命名。
- 临时 DEBUG 候选只在手机内迁移当前双模型所需的两项密钥，逐项核对字节和访问策略；5 项当前应用不使用的历史条目不读取。最终 Debug build 23 的签名已去掉临时共享组。项目生成器的本机覆盖变量实际解析值和最终包 Info.plist 均核对。
- 项目外合成 Keychain harness 独立重跑 51 项通过：精确契约、无关元数据跳过、源角色存在、相同值幂等、不同值冲突、原 ACL/Accessible 保留、目标策略不同拒绝、全路径禁止认证交互。它不是硬件 Keychain 的替代证据；实际手机迁移另有无内容计数报告。
- 新身份 build 22 的真实麦克风/朗读检查通过三轮：输出完成 3 次、识别恢复 3 次、恢复后 15 次采音回调、转换失败 0，断开后释放输入。该轮配置变化通知计数为 0，未声称在该轮强制触发硬件格式变化；新增配置变化恢复分支另经编译和静态检查。
- 最终 iOS Debug 测试构建、Release 真机架构无签名构建、Python 110 项、跨端契约和 Android 资源导出检查通过。Android 代码本轮未再变更，沿用上述 549 项与构建结果。

最终新身份双模型合成链路全部通过：语音 Gemini、词汇 DeepSeek，2 次主回复、1 次纠错提取、1 次复述判断，保存 1 条纠错，等义复述 accepted、上下文 retained、assisted、词汇结果和 archive roundtrip 均为 true。`physical-ui-tide-network-confirmed.xcresult` 的完整真机 UI 用例 1/1 通过：两个角色入口、账号默认关闭、上下文、先藏答案再展开、已改正状态以及原对话导航均验证；已查看设置和重说结果截图。等待网络请求时用临时内存学习库，诊断截图只含合成样例。

新身份 Gemini 独立探测的 chat、structured、streaming、token 和 live 检查亦通过，确认去掉临时共享组后模型密钥仍可用。这些是合成文本和接收帧验证，不代表真人发音评分或端到端语音音质。

网络/时限边界保留：首次真实模型失败用户确认为手机网络；词汇未获授权时正确拦截，用户授权后才请求。新身份首次主回复 -1001 超时，后一次判断 -999 取消而未 accepted，均未视为成功。用户再次确认网络并解锁后最终整条流程通过。诊断修正为捕获请求自身阶段，避免判断取消晚到时误记为反馈阶段；不延长或绕过生产 8 秒保护。

最后正常启动并停止新应用后，再次导出新旧容器比对：完整学习 payload、65 条会话、30 秒停顿、全部原偏好、7 份非诊断原文档均一致，两个 SQLite integrity_check 均为 ok。确认原安装没有新增用户数据后，移除旧安装及测试运行器，正常启动 `com.guodong.tide` build 23。旧二进制、档案及历史构建在项目外私有目录保留回滚。当前源码、本机配置、文件名及缓存扫描均无旧品牌命中，Git 历史不改写。

权限弹窗自动化首次因同名父子按钮匹配失败，定位改为 firstMatch 后通过；免费开发者应用数量上限通过移除旧测试运行器腾出名额，学习应用保留。保留这些失败诊断，不把首次运行描述为通过。

访问策略依据：[Apple Keychain access control](https://developer.apple.com/documentation/security/ksecattraccesscontrol)、[Apple audio engine configuration change](https://developer.apple.com/documentation/foundation/nsnotification/name-swift.struct/avaudioengineconfigurationchange)。

合并收尾：2026-12-02 快进合并 main，合并后重跑 Swift 473/473、工具 110/110、双端契约、资源导出及项目生成一致性检查均通过，已推送并核对远端。
