# Autopilot task seed: autopilot-task

- activation prompt / task seed: $autopilot 用户上手后压根没看懂这个怎么用，优化交互逻辑，完成后用视觉去验证
- original task status: activation-prompt
- scope note: this seed captures the Autopilot activation prompt and is not guaranteed to include prior conversation context.
- desired outcome: complete the requested Autopilot workflow correctly with durable gate evidence.
- known facts/evidence: Autopilot was activated from a UserPromptSubmit keyword.
- constraints: follow deep-interview -> ralplan -> ultragoal -> code-review -> ultraqa; do not skip gates without persisted evidence.
- unknowns/open questions: to be resolved by the deep-interview gate.
- likely codebase touchpoints: to be discovered during pre-context intake and planning.
