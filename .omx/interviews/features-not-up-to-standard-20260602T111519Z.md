# Deep Interview Transcript Summary: 核心功能不达标审查

- Profile: standard
- Context type: brownfield
- Final ambiguity: 0.14
- Threshold: 0.20
- Context snapshot: `.omx/context/features-not-up-to-standard-20260602T104911Z.md`

## 原始目标

用户认为当前项目许多功能实现不达标，希望梳理哪些功能不达标，并形成验收标准和修复优先级。

## 关键轮次

### Round 1 — 优先级

问题：第一轮只能判断一个最不达标方向时，优先压测哪个产品承诺？

回答：`1+3优先其次4，2`

解释：优先评估核心闭环是否成立与 Desire/Pain/Feedback 智能判断质量；工程可靠性次之；UI/体验最后。

### Round 2 — 典型失败例子

问题：跑完 Observe → Analyze → Compile 后，什么输出让用户觉得不准、不深或不可执行？

回答：跑完后无 Pain 也无 Memory；希望整体检查审查，确保开发足够深。

解释：核心失败信号是完整运行后没有 Pain、没有 Memory。后续范围应覆盖核心功能深度审查，而不是只修局部 UI。

### Round 3 — 改动边界与 agent 语义

回答：可以直接重构，但如果有这个打算，需要先和用户商量方案并等待审查。用户希望：

- Desire 代表产品的空中楼阁、野心和愿景。
- Pain 代表项目当前的情况。
- Feedback 表示项目该如何去做以实现愿景。
- 三个 agent 可能需要互相连结。

### Round 4 — agent 关系

问题：三 agent 关系目标选择哪种？

回答：`3`

解释：采用混合方案。Desire/Pain/Feedback 保留分工，但共享 `ProductState / LoopState`；Feedback 可以同时看愿景、现状、历史，再决定下一步。

### Round 5 — 验收线

回答：每一个步骤都需要稳定产出，开发者可以打开对应界面查看详情。主界面应该是待选择的策略，点击详情后可选择生成/编译为交给 coding agent 的提示词。刚打开项目时，需要像 IDE 一样选择本次查看的项目/工作区/任务，通过载入的有效项目来选择。

## 已发现的代码事实

- `engine/ohmyproduct/ipc.py` 的 loop worker 运行链路是 `run_desire -> run_pain -> run_feedback -> arbiter.decide`。
- Pain/Memory 的持久化明显受 `decision.outcome == "final_pain"` 门控影响；`no_actionable` 可能导致“跑完但无 Pain”。
- `engine/ohmyproduct/reason/prompts/feedback.md` 当前把 Feedback 定义为 history-only calibrator，并刻意不看当前证据；这和用户希望的“如何走向愿景”存在偏差。
- `roadmap.md` 已写明 agents 应是 tightly connected repeated control loop，但当前 prompt/实现更偏隔离链式报告。

## Readiness Gates

- Non-goals: 第一阶段不以 UI 视觉重设计为主，不做未审查的核心架构/数据模型/agent 协作方式大改。
- Decision boundaries: 可以深度审查并提出优先级；若要核心重构，必须先给方案让用户审查。
- Pressure pass: 完成。最初“不达标”已压测为“完整运行后无 Pain/Memory + agent 语义断裂”。
