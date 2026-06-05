# 完整交付方案：让 oh-my-product 的核心闭环真正达标

## Document Scope / 文档边界

本文是 oh-my-product 的产品与工程需求方案，只描述产品应实现的真实工作流、真实数据、真实界面和真实 Product Memory。

边界要求：

- 文档中的 **Memory** 均指 oh-my-product 产品内部面向项目运行记录的 Product Memory：只记录项目事实、阶段产物、策略、工程执行说明、用户反馈、验证结果和失败原因等产品运行事件。
- 文档中的 运行阶段、来源记录、决策依据、证据链 均指产品运行时可展示给用户的工作流透明度，不指非产品运行过程。
- 开发原则只作为工程约束存在，不属于产品运行记录。
- 本文不要求引入或暴露任何非产品运行概念。

## 1. Intent / 为什么要做

当前产品的核心承诺是：软件产品能够观察自己、理解愿景、识别当前阻力，并主动提出下一步改进需求。

用户当前的主要不满不是单个 UI 或小 bug，而是核心闭环没有形成稳定、可解释、可查看、可编译的产品体验：跑完后可能没有 Pain，也没有 Memory；Desire / Pain / Feedback 的职责与用户期望不一致；开发者无法在界面中逐步查看每个阶段的真实产物。

## 2. Desired Outcome / 期望状态

完整交付边界内，打开一个有效项目/工作区并运行一次分析，产品必须稳定产出并展示完整链路：

1. **Workspace / Project Selection**：像 IDE 一样选择本次查看的有效项目、工作区或任务。
2. **Desire**：展示产品的空中楼阁、野心、愿景与目标态。
3. **Pain**：展示项目当前真实情况、阻碍、证据与后果。
4. **Feedback / Strategy**：展示从当前状态走向愿景的候选策略、优先级、取舍与下一步建议。
5. **Task Compile**：用户点击策略详情后，可以选择把策略编译成工程执行说明 / implementation brief。
6. **Product Memory**：每次产品运行都能留下可回看的项目运行记录，包括项目目标、阶段产物、历史 Pain、策略、任务、用户反馈、验证结果或失败原因；不得混入非产品运行记录。
7. **Failure Explanation**：如果某阶段没有产出，必须明确说明阻塞原因、证据不足点、下一步如何恢复，而不是静默无结果。


## 2.1 Updated UI Direction / 主界面更新边界

用户最新确认：**目前的主界面太复杂，应作为详情页来看；真正主页面只需要编译策略，用户主要需要相关工程执行说明。**

因此完整交付 UI 信息架构应改为：

- **Home / Main**：极简策略编译页，只帮助用户选择策略并生成工程执行说明。
- **Details**：将当前复杂主界面的信息重组为 overview-first 的运行检查页，用于查看 Desire、Pain、Feedback、Memory、证据、运行状态和恢复详情。
- **Implementation Brief-first UX**：用户不需要先理解完整分析链路，也能从主页面拿到可执行工程说明。
- **Progressive disclosure**：复杂信息默认收起，只有点击详情时进入。

- **Product Run Transparency**：详情页必须清晰展示产品运行正在到哪一步、每一步输出了什么、系统基于什么证据/规则/摘要做出判断。这里的“思考”应实现为可审查的决策摘要、决策依据、evidence links、rejected alternatives 和 confidence/uncertainty，而不是未结构化的原始模型思维链。


## 2.2 Final UI IA Contract / 最终界面信息架构契约

本节为最终 UI 信息架构准则，优先级高于前文中任何“把旧主界面搬到详情页”的简写。

### Home / Strategy Compiler

Home 是 P0，不是次级改造。Home 只服务一个主任务：让用户从当前工作区选择策略，并生成可复制、可追溯的工程执行说明。

Home 模块顺序：

1. **Workspace Header**：当前工作区、有效性状态、切换入口。
2. **Run Status Card**：用户可见状态只使用：`project_required`, `running`, `ready_to_compile`, `implementation_brief_ready`, `needs_more_evidence`, `blocked`, `cancelled`。
3. **Recommended Strategy**：推荐策略摘要、优先级、风险、缺失证据提示。
4. **Compile Action**：生成工程执行说明按钮；证据不足或阻塞时必须显示 disabled reason。
5. **Implementation Brief Panel**：生成后的工程执行说明、copy/regenerate/source details。
6. **Details Link**：进入对应产品运行详情，不在 Home 平铺完整阶段调试信息。

Home 状态规则：

- 无有效工作区：只展示工作区选择和恢复动作，不展示伪策略。
- 运行中：展示当前产品阶段和最近真实输出摘要，不展示模板结果。
- 可编译：展示策略摘要和生成入口。
- 已生成：展示工程执行说明，并能回溯到 run_id、strategy_id、stage artifacts 和 Product Memory event。
- 证据不足：展示缺什么、为什么不能生成可靠说明、如何补证据。
- 阻塞：展示阻塞阶段、错误类型、恢复动作和 Product Memory 写入状态。

### Details / Product Run Inspection

Details 不是旧复杂主界面的原样搬家，而是 overview-first 的产品运行检查页。

Details 模块顺序：

1. **Run Overview**：本次运行目标、结论、最终状态、关键风险。
2. **Timeline**：observe → desire → pain → feedback → strategy → compile → remember 的状态、时间戳、失败/跳过说明。
3. **Current Stage Artifact**：当前或选中阶段的输入摘要、输出摘要、结构化产物。
4. **Evidence Chain**：文件、历史记录、用户输入、验证结果等证据来源。
5. **Decision Summary**：为什么选择该策略、拒绝了哪些方案、信心和不确定性。
6. **Product Memory Events**：本次运行写入或更新了哪些产品记忆；失败时说明原因。
7. **Failure / Recovery**：阻塞原因、恢复动作、用户下一步。

界面文案规则：用户界面使用“产品阶段、策略判断、决策摘要、证据来源、被拒绝方案、不确定性、恢复动作、工程执行说明”。偏底层工程术语只能出现在架构附录或代码证据中，不作为用户主路径文案。

### Canonical State Mapping / 状态映射

| 内部/历史结果 | 用户可见状态 | UI 要求 |
| --- | --- | --- |
| 有可选策略但尚未生成说明 | `ready_to_compile` | 展示策略、证据、生成入口 |
| 已生成工程执行说明 | `implementation_brief_ready` | 展示说明、复制/重新生成、来源回溯 |
| 信息不足、需要继续观察或补证据 | `needs_more_evidence` | 展示缺失证据和补证据动作 |
| 配置、项目有效性、生成服务、存储或运行错误 | `blocked` | 展示错误类型、阻塞阶段、恢复动作 |
| 用户取消 | `cancelled` | 展示取消时间和可重启入口 |

API/UI 不应把 `no_actionable`、`next_round` 等内部状态作为最终用户可见结论直接暴露；必须映射为上述状态并提供解释。

## 3. Target Role Model / 三阶段目标语义

采用用户选择的 **混合方案**：三个产品阶段/智能模块 保留职责分工，但共享一个可持久化、可展示的 `ProductState / LoopState`。

### Desire

Desire 代表产品的“空中楼阁”：

- 产品想成为什么。
- 用户是谁。
- 核心承诺是什么。
- 理想状态、野心、长期方向是什么。
- 缺失的关键能力是什么。

Desire 不应该只是列几个可执行缺口，也不应该过早收敛成工程任务。

### Pain

Pain 代表项目当前真实情况：

- 当前产品距离 Desire 的差距是什么。
- 哪些证据说明这个差距真实存在。
- 当前最大阻力是什么。
- 如果不解决，产品体验或目标会怎样失败。

Pain 不应该只被动验证 Desire 的候选项；它需要能形成当前状态诊断。

### Feedback

Feedback 代表如何走向愿景：

- 基于 Desire 的目标态、Pain 的当前态、历史 Memory 和用户反馈，判断下一步策略。
- 给出候选策略、优先级和取舍。
- 判断哪些策略应生成任务，哪些应延后，哪些应丢弃。
- 形成可生成工程执行说明的明确策略输入。

Feedback 不应再只是只看历史的校准器。

## 4. In Scope / 完整交付范围

### P0 — 核心闭环必须稳定产出

- 审查并修正 `Observe/Analyze/Compile/Remember` 链路。
- 每次完整运行至少产生一个可解释的最终状态：
  - `ready_to_compile`：有可选策略，可编译工程执行说明。
  - `needs_more_evidence`：证据不足，但说明缺什么。
  - `blocked`：运行阻塞，但说明具体原因和恢复动作。
- 不允许“运行完成但无 Pain、无 Memory、无解释”。

### P0 — ProductState / LoopState 方案

先设计并提交给用户审查，不直接大改：

- `ProductState`：项目身份、目标、工作区、关键文件摘要、历史记忆。
- `LoopState`：一次运行中的 Desire/Pain/Feedback/Strategy/Task/Verification 阶段产物。
- 每个阶段都要有：`status`, `summary`, `details`, `evidence_refs`, `created_at`, `failure_reason?`。

### P0 — 三阶段产物契约重审

- Desire 阶段契约 改为愿景/野心/目标态导向。
- Pain 阶段契约 改为当前状态/差距/阻力诊断导向。
- Feedback 阶段契约 改为“愿景 + 当前态 + 历史 + 用户反馈 → 下一步策略”。
- 更新 artifact schema，使 阶段产物可以被 UI 和 工程执行说明生成器 稳定消费。

### P0 — Product Memory 必须真实存在

- 每次有效项目载入和产品 loop 运行都要写入或更新 Product Memory。
- Product Memory 至少记录：项目目标、工作区、阶段产物摘要、Pain/Strategy 历史、用户反馈、验证结果或失败原因。
- Product Memory 只记录产品运行产生的项目状态、用户输入、阶段产物、验证结果和失败原因。
- UI 需要可查看 Product Memory / History 详情。

### P0 — 主界面只做策略编译 / 工程执行说明获取

- 当前复杂主界面应作为详情页，而不是默认首页。
- 真正主页面只服务一个核心动作：选择/编译策略，拿到交给 工程实现使用的执行说明。
- 主页面不展示完整调试堆叠，不把 Desire/Pain/Feedback/Memory 全量细节平铺出来。
- 主页面可以展示极简策略摘要、推荐策略、编译按钮、生成后的 implementation brief。
- 点击详情后，用户再进入原复杂信息架构，查看 Desire/Pain/Feedback 证据链、Memory、运行状态和阶段详情。

### P0 — 工作区/项目选择体验

- 刚打开应用时，像 IDE 一样选择本次查看的项目/工作区/任务。
- 通过载入的有效项目进入分析，而不是默认展示空壳或伪数据。
- 最近项目、有效性检查、缺失配置提示应清晰。

### P2 — UI/视觉体验

- UI 美化和视觉重设计排在后面。
- 但必须保证每个阶段详情页可访问、可理解、不会展示假数据。


### P0 — 详情页运行透明度

- 详情页必须展示一次 产品运行流程 的运行时间线：queued、observe、desire、pain、feedback、strategy、compile、remember、complete/blocked。
- 用户能看见当前正在运行的阶段、已完成阶段、失败阶段、跳过阶段。
- 每个阶段都必须展示：输入摘要、输出摘要、结构化 artifact、证据引用、confidence/uncertainty、失败原因和恢复动作（如适用）。
- “当中思考了什么”应展示为结构化可审查信息：决策摘要、决策依据、规则命中记录、rejected alternatives、tradeoffs、missing evidence、why this strategy。
- 不要求展示原始模型不可验证的内部推导；如果阶段执行中存在内部推导，应转化为安全、简洁、可验证的决策摘要和证据链。
- 详情页应支持从主页面策略/implementation brief 回溯到生成该 implementation brief 的 产品运行记录、阶段输出和决策路径。

## 5. Out of Scope / 非目标

- 完整交付不追求额外视觉炫技或非核心视觉重设计。
- 不直接替换技术栈。
- 不在未审查方案前大改核心架构、数据库模型或三阶段协作协议。
- 不引入新依赖，除非后续方案明确说明必要性并获用户同意。
- 不做无法验证的“感觉更智能”的 产物契约调整；每个调整要能通过产物和测试证明。

## 6. Decision Boundaries / 决策边界

后续产品设计/工程执行可以默认决定：

- 审查代码并列出不达标点。
- 编写回归测试或契约测试来锁定当前失败。
- 修复明显 bug、错误处理、状态展示、持久化遗漏。
- 改善文案使阶段职责更符合用户定义。
- 对 UI 做小范围信息架构调整以显示真实产物。

必须先给用户方案审查后才能做：

- 核心架构重构。
- 数据模型/数据库迁移。
- `ProductState / LoopState` 协议重写。
- 三阶段 协作方式大改。
- 引入新依赖或替换生成服务、进程通信或存储方案。

## 7. Current Evidence / 当前代码证据

- `engine/ohmyproduct/ipc.py` 当前 loop 链路：`run_desire -> run_pain -> run_feedback -> arbiter.decide`。
- Pain 持久化只在 `decision.outcome == "final_pain"` 时发生；如果 arbiter 返回 `no_actionable` 或 `next_round`，用户可能得到“跑完无 Pain”的体验。
- `engine/ohmyproduct/reason/implementation briefs/feedback.md` 当前定义 Feedback 为 history-only calibrator，刻意看不到当前证据，与用户期望的“如何实现愿景”不一致。
- `engine/ohmyproduct/memory/store.py` 主要是 recall/query；需要审查是否存在足够明确的 Memory 写入路径。
- `engine/tests/test_e2e.py` 对 full loop 的断言允许 `success/no_actionable/next_round/blocked`，但没有把“有效运行必须产生可解释产物/记忆”作为硬验收。
- `roadmap.md` 已要求三个阶段形成紧密连接的重复控制闭环，但当前实现和工程执行说明偏隔离。

## 8. Prioritized Repair Plan / 修复优先级

### P0.1 审查并锁定“跑完无 Pain/Memory”的失败

验收：

- 新增或更新测试，复现有效项目运行后无 Pain/Memory/解释的失败。
- 测试至少覆盖：`final_pain`, `no_actionable`, `blocked`, `needs_more_evidence`。
- 每种状态都必须有 UI/API 可消费的详情字段。

### P0.2 设计 ProductState / LoopState 方案

验收：

- 方案文件列出字段、生命周期、写入时机、读取方式、UI 显示映射。
- 用户审查通过前，不做数据库/架构大改。

### P0.3 重定义阶段产物契约

验收：

- Desire 输出愿景/目标态/缺失能力/长期野心。
- Pain 输出当前状态诊断/差距/证据/后果。
- Feedback 输出策略/优先级/取舍/是否可编译。
- 工程执行说明生成器 不再直接依赖单一 Pain 结果，而是可以从 Strategy/Feedback 生成工程执行说明。

### P0.4 Memory 写入与回看

验收：

- 打开有效项目后记录项目身份/目标/工作区。
- 每次 loop 结束写入阶段产物摘要和最终状态。
- 用户反馈和编译任务进入历史。
- Memory 页面或详情区能查看这些记录。

### P1.1 主界面改为策略编译 / Implementation Brief 获取

验收：

- 主界面只展示极简策略摘要、推荐策略、编译入口和生成后的 工程执行说明。
- 用户在主界面完成主要任务：拿到相关工程执行说明。
- 当前复杂主界面迁移为详情页。
- 每个策略有“查看详情”和“编译为 工程执行说明”。
- 详情页能追溯 Desire/Pain/Feedback/Memory 证据。

### P1.2 项目/工作区选择入口

验收：

- 首次打开或无有效项目时，显示工作区选择界面。
- 可选择最近项目或打开本地项目。
- 无效项目显示原因和恢复动作。
- 载入成功后进入该项目的策略主界面。

### P2 UI polish

验收：

- 不展示伪数据。
- 空状态清晰。
- 每个阶段详情页可访问。

## 9. Testable Acceptance Criteria / 完整交付硬验收

1. 选择一个有效本地项目并运行完整 loop 后，至少产生一个最终策略状态：`ready_to_compile`, `implementation_brief_ready`, `needs_more_evidence`, 或 `blocked`。
2. 任何状态都不能静默：必须有 `summary`, `details`, `evidence_refs` 或 `failure_reason`。
3. Desire/Pain/Feedback 每一步都有稳定产物，并能在对应界面查看详情。
4. 主界面默认是策略编译/工程执行说明获取页，而不是复杂调试控制台。
5. 当前复杂主界面应迁移为详情页；用户需要细节时再点击进入。
6. 用户无需理解完整分析堆叠，也能在主页面拿到可交给 工程实现使用的执行说明。
7. 每次有效项目载入和产品 loop 结束都会写入 Product Memory，或展示 Product Memory 写入失败原因。
8. Feedback 能看到愿景、当前状态和历史，不再只是只看历史的校准器。
9. 如果没有 Pain，系统必须说明是证据不足、生成失败、仲裁拒绝、配置阻塞，还是项目无有效输入。
10. 工程测试覆盖核心状态转换和持久化，不允许 e2e 只检查“没有崩溃”。
11. 若需要核心重构，先产出方案并等待用户审查。


## 9.1 Product Run Transparency Acceptance / 运行透明度验收

1. Details 页面必须有 product run timeline，显示当前 phase、完成/失败/跳过状态和时间戳。
2. 每个 phase 至少展示 `status`, `input_summary`, `output_summary`, `artifact_id?`, `evidence_refs`, `decision_trace?`, `confidence?`, `failure_reason?`, `recovery_actions?`。
3. 用户能从主页面的策略或生成后的 implementation brief 跳转到对应 run details，并看到该 implementation brief 的来源阶段和策略决策路径。
4. `ready_to_compile/implementation_brief_ready` 状态必须展示 why-this-strategy：为什么选它、拒绝了什么、证据是什么、风险/不确定性是什么。
5. `needs_more_evidence` 状态必须展示缺少哪些证据、为什么不能生成可靠 implementation brief、下一步如何补证据。
6. `blocked` 状态必须展示阻塞阶段、错误类型、恢复动作，以及 Product Memory 是否写入成功。
7. 透明度展示不得伪造原始思维链；必须使用结构化 决策摘要 / 决策依据 / evidence refs。
8. UI 测试必须覆盖：运行中阶段变化、完成后阶段输出可见、失败阶段恢复动作可见、implementation brief 回溯到 run details。



## Real First + Vertical Slice Development Principles / 真实优先与垂直闭环原则

### Real First Principle

禁止：

- Mock First
- Template First
- Placeholder First

优先：

- Real API First
- Real Data First
- Real Product Run First

要求：

- 开发时优先接真实环境、真实 API、真实数据和真实 product run。
- 即使真实调用暂时失败，也必须让失败暴露为真实错误、真实阻塞原因和真实恢复动作。
- 不允许用 mock user、模板数据、placeholder strategy、fake memory、fake pain、fake implementation brief伪装功能完成（均禁止作为生产真实产物）。
- 临时 fallback 只能用于错误说明、恢复建议或测试 fixture；不能作为产品真实产物展示。
- UI 中任何看起来像生成结果的内容，都必须能回溯到真实 `run_id`、artifact/stage、created_at 和 source status。

示例：

错误：

```ts
const mockUser = { name: "test" }
```

正确：

```ts
const user = await supabase.auth.getUser()
```

即使暂时失败，也应先连接真实环境：

```ts
try {
  const user = await realAuthProvider.getUser()
} catch (error) {
  // expose real failure reason + recovery action
}
```

### Roadmap Slice Principle / 垂直切片原则

禁止：

```text
功能切片
↓
小版本
↓
小版本+
↓
小版本++
```

改成：

```text
垂直切片
↓
真实完整闭环
```

错误示例：

```text
登录页
→ Dashboard
→ Chat
→ AI
```

正确示例：

```text
用户注册
↓
真实登录
↓
真实 AI 调用
↓
真实数据库
↓
真实支付
```

对 oh-my-product 的含义：

- 先做一条完整真实链路，而不是堆一组彼此未接通的页面/功能壳。
- 对当前核心重构，垂直闭环至少包括：选择真实工作区 → 真实项目扫描/观察 → 真实 Desire/Pain/Feedback/Strategy 产物 → 真实 implementation brief 编译 → 真实 Product Memory 写入 → 详情页真实运行记录与证据链 → 失败时真实解释。
- 内部可以分步骤施工，但交付边界必须是可用完整闭环，不是不可使用的横向功能片段。

## Complete Delivery Policy / 禁止残缺式小步交付

User directive: 后续规划禁止使用小步残缺交付作为目标。该项目核心闭环应一次性完整开发到可用状态；可以多花时间、收敛更慢，但不得留下大量小到不可使用的功能。

Implications:

- Planning may still phase work internally for risk/order, but the user-facing delivery target must be a complete usable core loop.
- Do not present “先做一个很小但不可完整使用的版本” as a recommendation.
- Any staged implementation must preserve end-to-end usability at the delivery boundary: workspace selection, 运行透明度, Desire/Pain/Feedback/Strategy, 执行说明生成, Product Memory, failure explanation, and details traceability.
- Deferrals are allowed only for non-core polish or explicitly approved future enhancements, not for core loop usability.


### Real-first / Vertical-slice Acceptance Addendum

1. No production UI may show mock/template/placeholder Desire, Pain, Strategy, Memory, or Implementation Brief as real output.
2. Every generated-looking artifact must be backed by real run/workspace context and traceable source metadata.
3. The first implementation delivery must complete a vertical chain: real workspace → 真实产品运行 → real stage outputs → 真实策略/执行说明 → real Product Memory or real failure reason.
4. Test fixtures may use deterministic test doubles only in automated tests; product runtime must use real integrations and expose real failures.


### Product Memory Pollution Guard / Product Memory 防污染验收

1. Product Memory 只允许记录产品运行时产生的项目事实、阶段产物、策略、工程执行说明、用户反馈、验证结果和失败原因。
2. Product Memory 不得记录非产品运行事件。
3. 需求文档中的开发原则只作为工程约束存在，不得自动写入 Product Memory。
4. UI 中 Memory/History 的每条记录都必须来自真实产品运行事件，并带有 project_id/run_id/event_type/timestamp/source_status。

## 10. Recommended Next Planning Artifact

推荐下一步产出一份正式产品规划与测试规格文档，内容必须基于本文件，并在任何核心重构实现前先给用户审查。

目标是先明确 PRD、状态/API/data contract、测试规格和架构方案，再进入实现。由于用户允许重构但要求先审查方案，任何核心架构、数据模型或三阶段协作方式调整都必须先提交方案。

## 11. Residual Risks

- 当前只做了需求澄清和有限代码证据采样，尚未完整审查所有 UI、engine、进程通信和数据库代码。
- ProductState / LoopState 很可能涉及 schema 和 UI 协议，需要专门方案审查。
- Memory 写入路径需要进一步验证，不能仅凭 `MemoryStore` 召回代码下结论。
- 如果 生成结果不稳定，单靠 产物契约调整不够，需要 artifact validation、fallback 和可解释失败状态。


---

## 12. Multi-Perspective Review Addendum / 多角度审查附录

Review artifact: `.omx/reviews/multi-perspective-review-features-not-up-to-standard-20260602T112949Z.md`

### Review Verdict

多角度产品/架构/测试/体验审查后，本方案结论更新为：

- **方向正确**：核心问题确实是闭环不稳定、无 Pain/Memory/解释，以及主界面过复杂。
- **不应直接实现**：当前文档更适合作为 PRD 输入，不够作为可执行实现规格。
- **完整交付必须完整但需要更清晰分层**：核心运行、阶段产物、Product Memory、界面、工作区和测试必须围绕同一完整闭环组织，避免无连接的横向重构。
- **真正交付目标应完整实现为 Implementation Brief-first Complete Core Loop**：确保用户能从有效项目完成真实工作区→真实工作流→真实策略→真实工程执行说明→真实 Product Memory/详情回溯的完整闭环。

### Required Amendments Before Implementation

1. 把当前方案视为 **Target architecture / complete delivery+2 roadmap**，应整理为单一完整闭环交付计划；非核心增强放入后续附录。
2. 将 **主界面策略编译 / Implementation Brief 获取** 提升为产品 P0。
3. 定义 canonical user-facing states：`implementation_brief_ready` 或 `strategy_ready`, `needs_more_evidence`, `blocked`, `cancelled`。
4. 明确旧状态映射：`success/final_pain`, `no_actionable`, `next_round`, `blocked` 如何转成新状态。
5. 补完整闭环必需的 `LoopState`, `StageState`, `StrategyArtifact`, `FailureReason`, `MemoryEvent`, `CompiledImplementationBrief` 契约。
6. Product Memory 必须在同一完整交付中可写入、可回看、可追溯；可延后的是非核心高级筛选/美化，不是核心记忆能力。
7. 三阶段 哲学重写不要作为 complete delivery 必做项；覆盖完整闭环必需契约，优先修复阻塞执行说明生成和可追溯展示的问题。
8. Details 不能直接搬运旧复杂主界面，必须重组为 overview-first run-inspection experience。
9. 补 deterministic test-double pipeline 测试，真实模型端到端测试用于验证真实链路可运行；边界状态用测试专用 deterministic doubles 覆盖。
10. 补 UI no-placeholder-as-real-data 验收：没有真实 artifact 时不得展示伪推荐/伪 Memory/伪 Pain。
11. 补 运行透明度 验收：Details 必须展示运行时间线、阶段输出、决策摘要、决策依据、证据链和 implementation brief 来源回溯；不得展示或伪造原始模型思维链。

### Revised Complete Delivery Definition

**Implementation Brief-first Complete Core Loop**：

- 选择/载入一个有效项目。
- 运行真实产品 loop，并在必要时读取已有真实 artifacts。
- 产出 `implementation_brief_ready/strategy_ready`、`needs_more_evidence` 或 `blocked`，且必须有解释。
- Home 只展示当前 workspace、最新状态、推荐策略摘要、生成执行说明 按钮、生成后的 implementation brief、Details 入口。
- 用户无需打开 Details，也能拿到一个结构化 工程执行说明。
- 如果无法生成 implementation brief，必须显示缺失证据或阻塞原因；不得展示假 implementation brief。

### Revised Next Planning Target

下一步规划文档的目标应是：

1. Implementation Brief-first Complete Core Loop PRD。
2. Canonical state + API/data contract。
3. Test spec with 仅用于测试的确定性替身。
4. Architecture appendix for ProductState/LoopState/Product Memory/Strategy contracts required by the complete loop.
