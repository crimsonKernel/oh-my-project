# p0-real-usability-loop

Task: 按 P0 修复 oh-my-product 的真实可用闭环。

User command:
omx team 5:executor "按 P0 修复 oh-my-product 的真实可用闭环。分工：1 ingestion/evidence refs，2 run loop/strategy selection，3 task compiler/owner feedback，4 verification runner/memory writeback，5 tests/regression/build verification。禁止 mock-first 和 placeholder 输出；所有结论必须可追溯到真实项目证据；完成后运行 engine tests、UI build/typecheck、Tauri smoke 可行性检查。"

Desired outcome:
- ingestion/evidence refs are real and traceable
- run loop/strategy selection produces a real usable next action
- task compiler/owner feedback closes the owner-action loop
- verification runner and memory writeback persist real results
- tests/regression/build verification run with evidence

Constraints:
- No mock-first or placeholder outputs.
- All conclusions trace to real project evidence.
- Tauri desktop app, not a webpage.
- No new dependencies unless unavoidable and justified.
- Current workspace may not be a git repo; do not let commit-required workflow block delivery.

Recent known changes:
- Project Console auto background workflow and latestLoop persistence.
- Recommendation Inbox main workbench with current pain/strategy/prompt.
- Regression tests: project-console, strategy-selection, project-persistence.

Likely touchpoints:
- engine/ohmyproduct/ipc.py
- engine/ohmyproduct/ingest/*
- engine/ohmyproduct/reason/*
- engine/ohmyproduct/db/models.py
- ui/src/App.tsx
- ui/src/components/StrategyCompilerPage.tsx
- ui/src/components/ProjectPickerWindow.tsx
- ui/src/ipc.ts
- .omx/tests/*
