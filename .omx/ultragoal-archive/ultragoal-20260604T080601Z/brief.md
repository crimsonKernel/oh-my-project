# Deep Interview Spec: 当前项目功能缺陷排序审查

## Metadata

- Mode: deep-interview / brownfield grounding
- Profile: standard
- Final ambiguity: 0.24 before user priority confirmation
- Threshold: 0.20
- Context snapshot: see latest `.omx/context/current-project-defects-*.md`
- Execution boundary: 本文只做审查与排序，不做实现、不做重构、不写 Product Memory。

## Intent

用户认为当前项目的功能实现仍“不够深”，需要知道现在还有哪些功能缺陷，并按修复优先级排列。审查必须以产品真实闭环为标准：真实工作区、真实运行、真实阶段产物、真实 Product Memory、真实工程执行说明、透明详情页。

## Evidence-backed Defect Ranking

### P0-1 — 缺少统一的用户可见状态与策略实体，核心闭环仍围绕 Pain 结束

**证据**

- `engine/ohmyproduct/reason/artifacts.py`：`ArbiterDecision.outcome` 仍是 `final_pain | next_round | no_actionable`。
- `engine/ohmyproduct/ipc.py`：`final_state = "success" if decision.outcome == "final_pain" else decision.outcome`。
- `engine/ohmyproduct/ipc.py`：缺少 `strategy.list`、`loop.detail`、`memory.timeline`。
- `ui/src/App.tsx`：运行完成后多处 `setPage("pain")`，主路径仍进入 Pain 页面。

**为什么是缺陷**

产品目标已经不是“只找一个 Pain”，而是形成：Desire → Pain → Feedback/Strategy → 工程执行说明 → Product Memory → Details 回溯。当前状态模型无法表达 `ready_to_compile` / `implementation_brief_ready`，也没有 Strategy 一等实体，因此 UI 只能围绕 Pain 展示。

**验收方向**

- 用户可见状态统一为 `project_required | running | ready_to_compile | implementation_brief_ready | needs_more_evidence | blocked | cancelled`。
- 内部结果必须映射为用户可见状态，并带解释。
- 新增或补齐 `strategy.list`、`strategy.compile`、`loop.detail`、`memory.timeline` 或等价接口。

---

### P0-2 — Product Memory 不是真正的产品运行记忆，只是 Pain/history 的局部读回

**证据**

- `engine/ohmyproduct/memory/store.py` 主要提供 `recall`，按 scope 查询 goal/pain/outcome/feedback/snapshot/runtime evidence。
- `engine/ohmyproduct/ipc.py` 只在 `decision.outcome == "final_pain"` 时写入 `OmpPain`、`OmpPainEvidence` 和 `memory_version`。
- `ui/src/components/HistoryDrawer.tsx` 通过 `listPains(projectId)` 展示历史；不是 Product Memory 事件流。
- `engine/ohmyproduct/ipc.py` 缺少 `memory.timeline`。

**为什么是缺陷**

用户要求每次有效项目载入和产品运行都留下可回看的项目运行记录，包括阶段产物、策略、工程执行说明、反馈、验证结果、失败原因。现在 `no_actionable`、`next_round`、`blocked` 等状态不能保证写入完整记忆，UI 也无法查看运行级 Product Memory。

**验收方向**

- 定义 `MemoryEvent`：`project_id/run_id/event_type/timestamp/source_status/payload/artifact_refs`。
- 每次 project open / loop stage / strategy compile / failure / verification 都写入或明确暴露写入失败原因。
- UI Memory/History 不再只等同于 Pain 列表。

---

### P0-3 — 工程执行说明仍是 Pain 直接拼接出的任务提示，未从 Strategy 生成，也不可完整回溯

**证据**

- `engine/ohmyproduct/ipc.py` `task.compile` 只接收 `painId`。
- 同处创建 `OmpImprovement(... prompt=f"Fix: {pain_title}\n\n{pain_description}")`。
- `engine/ohmyproduct/db/models.py` `OmpImprovement` 字段仍是 `prompt: str`。
- `ui/src/components/TaskView.tsx` 展示 `Agent Prompt / 交接提示词`，使用 `task.prompt`。
- `engine/ohmyproduct/compile/compiler.py` 仍以 `FinalPain` 为输入构造 prompt。

**为什么是缺陷**

用户要的是从策略生成的工程执行说明，而不是把 Pain 包装成提示词。当前说明缺少 Desire/Pain/Feedback/Strategy 的来源链、取舍、拒绝方案、证据路径和 Product Memory 事件引用。

**验收方向**

- `CompiledImplementationBrief` 明确包含：项目、策略、目标态、当前差距、证据、约束、验收、验证、风险、来源 run_id/strategy_id/artifact refs。
- 编译入口基于 Strategy，而不是只基于 Pain。
- UI 文案与数据字段改为“工程执行说明”。

---

### P0-4 — Home 仍是复杂自评仪表盘，不是“策略编译 / 工程执行说明优先”主界面

**证据**

- `ui/src/App.tsx` 默认 `page` 是 `overview`。
- `ui/src/App.tsx` 左侧导航平铺 Overview、Desire、Pain、Evidence、Actions、Agents、Terminal、Feedback、History、Learning、Diagnostics 等。
- `ui/src/components/OverviewPage.tsx` 仍展示 Top Pain、Health、Event Stream、Terminal、Agent Log 等复杂面板。
- `ui/src/components/PrimaryView.tsx` 的主展示仍是 Pain recommendation console。

**为什么是缺陷**

用户明确要求：当前复杂主界面应作为详情页；真正主页面只需要策略编译和工程执行说明。现在首页仍要求用户理解完整系统堆叠，违背主路径。

**验收方向**

- Home 只展示：当前工作区、运行状态、推荐策略、生成工程执行说明、生成结果、Details 入口。
- 旧复杂内容重组到 Details，不直接平铺在主界面。
- 无策略/证据不足/阻塞状态都有明确 CTA 和 disabled reason。

---

### P0-5 — Details 运行透明度不足，没有阶段时间线、阶段产物、决策摘要、证据链的统一接口和页面

**证据**

- `engine/ohmyproduct/ipc.py` `loop.status` 返回 `_loop_shape`：`run_id/state/outcome/final_pain_id/reason/needs_owner_action`，没有 stage timeline/artifact refs/decision summary/rejected alternatives。
- `engine/ohmyproduct/ipc.py` 缺少 `loop.detail`。
- `ui/src/components/OverviewPage.tsx` Event Stream / Terminal / Agent Log 更像静态 UI 片段，没有来自 `loop.detail` 的真实阶段事件。
- `ui/src/components/AnalysisConsolePage.tsx` 分散展示 Desire/Pain/Evidence/Actions，但不是运行详情页。

**为什么是缺陷**

用户要求“清晰查看工作流运行到哪一步、输出了什么、当中思考了什么”。当前只能知道 run state/outcome，不能透明审查每一步。

**验收方向**

- `loop.detail` 返回 observe/desire/pain/feedback/strategy/compile/remember 的 status、input_summary、output_summary、artifact_id、evidence_refs、decision_summary、failure_reason、recovery_actions。
- Details 页面按 Run Overview → Timeline → Stage Artifacts → Evidence Chain → Decision Summary → Product Memory Events → Failure/Recovery 组织。

---

### P1-1 — Feedback 仍偏历史校准，未稳定表达“如何实现愿景”的策略判断

**证据**

- `engine/ohmyproduct/reason/agents.py` `run_feedback` recall scopes 是 `owner_feedback/outcome_history/pain_history`。
- 当前 `FeedbackArtifact` 结构是 `decision/calibrated_priority/reason_refs`，缺少候选策略、取舍、下一步行动说明。

**影响**

Feedback 难以承担“愿景 + 当前态 + 历史 → 策略”的职责，导致 Strategy 缺位，后续编译只能回退到 Pain。

---

### P1-2 — 工作区选择已有入口，但不像 IDE 工作区体验，也没有完整的最近项目/有效性/切换状态语义

**证据**

- `ui/src/components/ProjectSetup.tsx` 提供 path 和 goal 输入。
- `ui/src/App.tsx` 有 `project.list` / `project.open` / `project.autoinit` 流程。
- 但主界面仍以 dashboard/overview 为入口；无效项目、最近项目、切换工作区后的 stale strategy 处理未形成完整产品契约。

**影响**

“打开项目时像 IDE 选择工作区”的用户路径还不稳定，真实项目载入与后续分析状态可能混在旧页面逻辑中。

---

### P1-3 — 测试通过但验收目标过低，不能证明核心产品闭环达标

**证据**

- `npm run ui:build` 通过，只证明 UI 可构建。
- `python -m pytest -q` 通过：32 passed, 5 skipped。
- `engine/tests/test_e2e.py` 允许 `success/no_actionable/next_round/blocked`，且仅在 `success` 时断言 `pain.list` 非空。
- `engine/tests/test_ipc_contract.py` 未覆盖 `loop.detail`、`strategy.list`、`memory.timeline`。

**影响**

当前测试不能捕捉用户最关心的问题：跑完无 Pain/Memory/解释、无工程执行说明、无详情透明度。

---

### P2-1 — 产品文案仍有旧目标残留

**证据**

- `ui/src/components/AnalysisConsolePage.tsx` 出现“代码 Agent 任务”。
- `ui/src/components/TaskView.tsx` 出现 `Agent Prompt / 交接提示词`。
- `roadmap.md` 和多处旧命名仍围绕 prompt/agent，但这是历史设计遗留；需要在产品 UI 和新规格中转为“工程执行说明 / 产品阶段”。

**影响**

会持续误导实现方向，把产品目标拉回“生成提示词/给工具”，而不是产品内部可追溯的工程执行说明。

## Current Verification

- UI build: passed.
- Engine tests: passed (`32 passed, 5 skipped`).
- Verification gap: passing tests do not prove complete product loop; they only prove current contracts do not crash.

## Recommended Priority Order

1. P0-1 Canonical state + Strategy/Loop detail contracts.
2. P0-2 Product Memory event model and readback.
3. P0-3 Strategy-based Implementation Brief compiler.
4. P0-5 Details transparency API and page.
5. P0-4 Home IA simplification.
6. P1-1 Feedback as strategy stage.
7. P1-2 IDE-like workspace selection semantics.
8. P1-3 Upgrade tests to complete-loop acceptance.
9. P2-1 Product language cleanup.

## Non-goals

- 不在本轮实现或重构。
- 不把开发原则写入 Product Memory。
- 不用 mock/template/placeholder 伪装生产结果。
- 不把通过构建/测试等同于产品达标。

## Decision Boundary Still Needing User Confirmation

接下来若进入规划，必须决定先按哪个 P0 入口组织方案：

- Backend contract first: 先修状态/API/Product Memory/Strategy，再改 UI。
- UI contract first: 先定义 Home/Details 页面契约，再反推 API。
- Full vertical chain first: 一次规划完整链路，但施工顺序从最能打通真实运行的窄链路开始。
