# launch-ready-action-loop

Task statement
Continue in Ralph mode until oh-my-product reaches a launch-ready level for the current desktop actionable-loop scope.

Desired outcome
- Task handoff supports project-configured preview-only vs real dispatch behavior.
- Owner can reopen a project and immediately see pending / awaiting-verification / awaiting-owner tasks.
- The main UI makes the next action obvious and recoverable.
- Verification evidence covers IPC, UI build, typecheck, and Tauri smoke where feasible.

Known facts / evidence
- UI/i18n/icon/layout cleanup slice already landed.
- Per-project runtime settings IPC and settings UI are already implemented and tested.
- Improvement lifecycle detail already exists, but resumable owner inbox flow is still weak.
- Task page currently hardcodes github_issue dry-run preview behavior.

Constraints
- No new dependencies.
- Keep diffs small and reversible.
- Preserve local-first, owner-controlled behavior.
- Verify before claiming completion.

Unknowns / open questions
- Whether existing UI state is enough to restore actionable improvements without a new IPC list/resume method.
- Whether Tauri smoke will pass fully in this environment.

Likely touchpoints
- engine/ohmyproduct/ipc.py
- engine/tests/test_ipc_contract.py
- ui/src/ipc.ts
- ui/src/App.tsx
- ui/src/components/TaskView.tsx
- ui/src/components/StrategyCompilerPage.tsx
- ui/src/index.css
