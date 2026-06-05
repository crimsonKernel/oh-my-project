# Autopilot context: onboarding interaction clarity

- activation prompt / task seed: $autopilot 用户上手后压根没看懂这个怎么用，优化交互逻辑，完成后用视觉去验证
- original task status: activation-prompt
- desired outcome: First-run desktop user can understand what the product does, what to click first, what background workflow is doing, and where to get the biggest project problem plus usable prompt.
- known facts/evidence: oh-my-product is a Tauri desktop app; prior work established project console, background workflows, real evidence refs, strategy compiler, light/dark support, and P0 real usable loop.
- constraints: no new dependencies; keep desktop app framing; preserve existing real evidence gating; verify with tests/build and visual screenshot.
- unknowns/open questions: exact current visual confusion points must be inspected from code/runtime.
- likely codebase touchpoints: ui/src/App.tsx, ui/src/components/StrategyCompilerPage.tsx, ProjectPickerWindow, PrimaryView, i18n/styles.
- scope note: this seed is the Autopilot activation prompt, not guaranteed prior conversation context.
