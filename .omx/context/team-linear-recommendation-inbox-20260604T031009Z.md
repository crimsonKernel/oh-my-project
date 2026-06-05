# team-linear-recommendation-inbox-20260604T031009Z

Task statement: Improve oh-my-product as a Linear-style desktop background project steward. It should run project workflows quietly in the background and push the current biggest project problem plus a usable prompt.

Desired outcome:
- Project Console is a background project/task control center, not a web dashboard.
- Main workbench emphasizes current recommendation and prompt.
- Internal analysis pages are demoted/merged where possible.
- Data persistence stays correct: projects, latest runs, cancellation/paused state, recommendations can be restored.

Known facts/evidence:
- User clarified core scenario: open a project, it continuously analyzes in background and pushes next suggestions; app may run silently in background.
- User clarified final output: biggest project problem + prompt.
- User wants Linear desktop style.
- Recent changes added Project Console auto-run/pause/select and project.list latestLoop persistence.
- Verification already passed: project-console regression, strategy-selection regression, project-persistence regression; UI build outputs success but npm wrapper may not exit.

Constraints:
- Desktop app / Tauri multi-window; do not treat as webpage.
- No new dependencies.
- Keep diffs small and reversible.
- Preserve persistence and background task lifecycle.
- Theme light/dark must remain supported.

Unknowns/open questions:
- Exact recommendation schema may not exist; likely need derive from current Pain + Strategy + compile prompt first.
- Need inspect current pages to decide minimal demotion/aggregation.

Likely code touchpoints:
- ui/src/App.tsx
- ui/src/components/ProjectPickerWindow.tsx
- ui/src/components/StrategyCompilerPage.tsx
- ui/src/components/OperationsConsolePage.tsx
- ui/src/components/TaskView.tsx
- ui/src/components/RunDetailsPage.tsx
- ui/src/ipc.ts
- ui/src/projectWorkflow.ts
- engine/ohmyproduct/ipc.py
- .omx/tests/*
