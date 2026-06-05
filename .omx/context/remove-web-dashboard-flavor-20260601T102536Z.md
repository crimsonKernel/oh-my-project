# Ralph Context Snapshot: Remove web/dashboard flavor

## Task statement
User invoked $ralph: "老板说我抄的网页，要解雇我。改掉所有的网页味道".

## Desired outcome
Make the default desktop app feel like native, polished desktop software rather than a web dashboard or IDE/web control panel. Remove scroll-panel/dashboard feel from main flows while preserving professional/technical details behind details/diagnostics/advanced surfaces.

## Known evidence
Prior multi-agent review consensus:
- Current shell is IDE-like: activity rail, explorer pane, editor tabs, signal.json/task.contract.
- Current content is dashboard-like: workbench-grid, metric-card, workbench-panel, panel-scroll, inspector-stack.
- Ordinary user path exposes technical internals: signal/evidence/decision, hash, weight, URI, prompt artifact, runtime/diagnostics.
- Multiple nested scroll regions create web/dashboard feel.

## Constraints
- Do not hide real problems cosmetically; fix interaction structure.
- Open-source technical transparency is fine, but default layer must be human and simple.
- Avoid frequent popups; use necessary modal dialogs only.
- No new dependencies unless explicitly requested.
- Verify with typecheck/build/tests where applicable.

## Unknowns/open questions
- Exact final visual reference is not provided; implement native desktop IA from agreed critique.
- Need maintain backend IPC behavior and existing data model.

## Likely codebase touchpoints
- ui/src/App.tsx
- ui/src/index.css
- ui/src/i18n.tsx
- ui/src/components/OverviewPage.tsx
- ui/src/components/PrimaryView.tsx
- ui/src/components/TaskView.tsx
- ui/src/components/ProjectSetup.tsx
- ui/src/components/SettingsPage.tsx
- ui/src/components/HistoryDrawer.tsx
