# Multi-Perspective Review: features-not-up-to-standard

## Overall Verdict

**方向正确，但原始方案仍需收敛为单一、完整、可执行的产品规格后再进入核心重构。**

四个视角的共同结论：

- 用户真正目标已经收敛为：**Home 只做策略选择与工程执行说明获取；Details 负责透明展示产品运行详情。**
- 核心失败是：跑完无 Pain、无 Product Memory、无解释，且 Desire/Pain/Feedback 没有形成可回溯的完整闭环。
- 进入实现前必须补齐：状态机、数据/API 契约、Strategy 一等实体或兼容映射、Product Memory 写入契约、真实优先的端到端链路、UI no-placeholder-as-real-data 验收。
- 内部施工可以有顺序，但首次交付边界必须包含完整可用垂直闭环；Product Memory、工程执行说明、运行透明度都不能后置为非核心。

## Perspective Findings

### Architecture

Verdict: 方向正确，但不够可实现。

Key findings:

- ProductState / LoopState 仍是概念，需要状态机、存储、API、UI 契约。
- 用户可见状态必须统一为 `ready_to_compile`、`implementation_brief_ready`、`needs_more_evidence`、`blocked`、`cancelled`，内部历史状态必须映射后再展示。
- Product Memory 必须是显式写入契约，而不是多个表或运行副产物的偶然组合。
- Strategy 需要成为可查看、可编译、可追溯的一等产物。
- Failure Explanation 必须有持久化模型，不能只存在于运行输出中。
- 需要新增 API contract：`loop.detail`, `strategy.list`, `strategy.compile`, `memory.timeline`, `project.validate`。

### Test Engineering

Verdict: 方向合理，但需要转成可执行测试规格。

Key findings:

- 状态枚举不一致会导致测试无法落地。
- Product Memory 验收必须包含字段、事件、关联、读回规则。
- UI 验收必须覆盖默认路由、空状态、失败状态、详情入口和工程执行说明内容断言。
- 生产运行必须连接真实工作区、真实数据、真实生成链路；边界状态测试可使用测试专用确定性替身。
- 工程执行说明验收必须定义必含结构。
- 需要负向验收：不能把 mock/template/placeholder Desire、Pain、Strategy、Memory、Implementation Brief 当成真实产物展示。

### Design

Verdict: UX 方向正确，但需要明确 Home 与 Details 的最终信息架构。

Key findings:

- Home 应提升为 P0：只做当前工作区、最新状态、推荐策略、生成工程执行说明、来源详情入口。
- 必须定义从无项目、无策略、运行中、证据不足、阻塞到可生成说明/已生成说明的路径。
- Details 不能直接搬运旧复杂主界面，必须重组为 overview-first 的产品运行检查体验。
- 编译体验需定义 loading、disabled reason、copy、regenerate、source link、Product Memory write status。
- Workspace picker 需要定义有效项目、最近项目、无效项目恢复、切换工作区时 stale strategy 处理。

### Critic

Verdict: 拒绝作为直接执行方案；可以作为问题定义和 PRD 输入。

Key findings:

- 核心闭环必须一次性交付到可用状态，不能把 Product Memory、运行透明度或工程执行说明后置。
- 三阶段哲学重写只有在阻塞完整闭环时才进入核心交付；否则应聚焦产物契约、状态映射和可追溯展示。
- Desire 的“空中楼阁”需要输出结构约束：愿景可以野心勃勃，但必须能连接到 Pain 诊断和 Feedback 策略。
- Product Memory 只能记录产品运行事件，不能记录开发过程或非产品运行原则。

## Consolidated Amendments Required Before Implementation

### 1. Reframe the document

当前文档应整理为：

> Implementation Brief-first Complete Core Loop PRD + Test Specification + Architecture Appendix

目标不是做小而残缺的版本，而是定义一个可一次性交付到可用状态的真实垂直闭环。

### 2. Define the complete delivery boundary

Complete delivery scope:

1. Select/load one valid project or workspace.
2. Run the real product loop or inspect existing real artifacts.
3. Always produce one of:
   - `ready_to_compile`
   - `implementation_brief_ready`
   - `needs_more_evidence`
   - `blocked`
   - `cancelled`
4. Home shows only:
   - current workspace
   - latest status
   - recommended strategy summary
   - generate implementation brief action
   - generated implementation brief
   - details link
5. Persist Product Memory events or explicit Product Memory failure reason.
6. Details allows source traceability from strategy and implementation brief back to product run, phase outputs, evidence, decision summary, and Product Memory events.

### 3. Canonical state mapping

| Internal outcome | User-facing canonical state |
| --- | --- |
| Strategy exists but no brief generated yet | `ready_to_compile` |
| Brief generated from real strategy/run context | `implementation_brief_ready` |
| Low confidence, missing evidence, or real next observation required | `needs_more_evidence` |
| generation service/API/config/storage/invalid-project error | `blocked` |
| user cancellation | `cancelled` |

API/UI must not expose internal exploratory outcomes as final user-facing states without explanation.

### 4. Contracts to add before coding

Define:

- `ProductState`
- `LoopState`
- `StageState`
- `StrategyArtifact`
- `FailureReason`
- `MemoryEvent`
- `CompiledImplementationBrief`

### 5. Engineering execution说明 acceptance

Generated implementation brief must include:

- project name/path
- selected strategy
- Desire/product goal summary
- current Pain/gap or uncertainty
- relevant files/evidence refs
- implementation constraints
- acceptance criteria
- verification steps
- known risks / missing evidence if any
- source run_id / strategy_id / artifact refs

### 6. UI information architecture

Required IA:

- Workspace Picker
- Home / Strategy Compiler
- Details / Product Run Inspection
  - Run Overview
  - Timeline
  - Stage Artifacts
  - Evidence Chain
  - Decision Summary
  - Product Memory Events
  - Failure / Recovery
- Memory / History, if separate

Important: the old complex main page must not be moved wholesale into Details; it must be reorganized into navigable overview-first details.

### 7. Required test spec additions

Tests must include:

- unit/contract tests for status mapping, LoopState, StrategyArtifact, implementation brief compiler, Product Memory events
- integration tests with test-only deterministic stage runners for `ready_to_compile`, `implementation_brief_ready`, `needs_more_evidence`, `blocked`, memory write failure, invalid project
- UI tests for workspace picker, Home, Details sections, no-placeholder-as-real-data empty states, implementation brief generation/copy
- real-link smoke test with a tiny fixture project to prove the real product run path is connected

## Final Recommendation

Do **not** proceed directly to implementation from the current spec until it is converted into a formal PRD/test-spec/architecture artifact and reviewed by the user, because the user explicitly allows direct fixes but requires prior review for core refactor plans.

Recommended next artifact based on `.omx/specs/deep-interview-features-not-up-to-standard.md`:

1. Implementation Brief-first Complete Core Loop PRD.
2. Canonical state + API/data contract.
3. Test spec with test-only deterministic stage runners and real-link smoke verification.
4. Architecture appendix for ProductState/LoopState/Product Memory/Strategy contracts required by the complete loop.

## Complete Delivery Policy / 禁止残缺式小步交付

User directive: 后续规划禁止使用小步残缺交付作为目标。该项目核心闭环应一次性完整开发到可用状态；可以多花时间、收敛更慢，但不得留下大量小到不可使用的功能。

Implications:

- Planning may still sequence work internally for risk/order, but the user-facing delivery target must be a complete usable core loop.
- Do not present “先做一个很小但不可完整使用的版本” as a recommendation.
- Any staged implementation must preserve end-to-end usability at the delivery boundary: workspace selection, product run transparency, Desire/Pain/Feedback/Strategy, implementation brief generation, Product Memory, failure explanation, and details traceability.
- Deferrals are allowed only for non-core polish or explicitly approved future enhancements, not for core loop usability.
