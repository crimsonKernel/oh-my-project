# Autopilot Context Snapshot: Interaction Flow Repair

- Created: 20260603T104455Z
- Task seed: $autopilot 垂直切片，分析当前所有操作的交互情况，细分交互流程，修复错误的交互逻辑
- Original task status: activation-prompt
- Desired outcome: analyze all current operation interactions, decompose interaction flows, and repair incorrect interaction logic via one complete vertical slice.
- Known facts/evidence:
  - Project is Tauri + React + TypeScript UI plus Python engine.
  - User prefers complete vertical slices and real workflows over placeholders.
  - Previous cleanup verified build/type/tests and removed generated artifacts.
- Constraints:
  - No new dependencies.
  - Preserve real workflow behavior; avoid placeholder-only fixes.
  - Fix interaction logic with tests/build/browser evidence.
  - Keep source changes scoped and reviewable.
- Unknowns/open questions:
  - Which UI operation currently has incorrect interaction sequencing/state.
  - Current operation inventory and window/state transitions.
  - Whether wrong logic is in UI state, Tauri window orchestration, or engine IPC handling.
- Likely codebase touchpoints:
  - ui/src/App.tsx, ui/src/ipc.ts, ui/src/i18n.tsx, ui/src/index.css
  - src-tauri/src/lib.rs, src-tauri/tauri.conf.json
  - engine/ohmyproduct/ipc.py and engine tests
- Initial acceptance criteria:
  1. Produce an interaction-flow map for the current app operations.
  2. Identify and fix at least one concrete incorrect interaction logic in a complete vertical user flow.
  3. Add/adjust regression coverage where feasible.
  4. 
pm run ui:build, 
px tsc -p ui/tsconfig.json --noEmit, and relevant Python tests pass.
  5. Browser/UI evidence confirms the fixed flow behaves coherently.
  6. Code review returns APPROVE/CLEAR; UltraQA passes or records evidence-based skip only if no runtime behavior changed.
- Scope note: this seed is the Autopilot activation prompt, not guaranteed prior conversation context.

- Deep-interview gate complete: user delegated scope; repo evidence identifies strategy selection preservation as the vertical interaction fix.
