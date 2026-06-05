# PRD: Interaction Flow Repair Vertical Slice

## Objective
Analyze current app operation interactions, decompose the main flows, and repair a concrete incorrect interaction logic through a complete vertical slice.

## Interaction inventory
1. Startup / runtime gate
   - `AppInner` starts at `splash`, pings the Tauri sidecar, then opens `project-picker` or shows setup/diagnostics.
2. Project selection
   - `ProjectPickerWindow` opens/saves a project, writes `strategyPickerContext`, reveals `strategy-picker`, then hides itself.
3. Strategy selection
   - `StrategyPickerWindow` auto-initializes project understanding, ensures at least one strategy, lets user select a strategy, and sends `project-selected` plus `strategy-selected` context to main.
4. Main workspace
   - `AppInner` consumes pending project selection and loads pains/strategies, then runs auto-init for selected project.
5. Strategy details
   - Main can open `strategy-details` with selected strategy context.
6. Run/cancel/close
   - Main runs loop, polls status, supports cancel confirmation and close-after-cancel.
7. Proposal review
   - Strategy picker can open rejected proposal review for the current project.

## Incorrect interaction logic selected for this slice
When a user chooses a strategy in `strategy-picker`, the selected strategy id is sent to main through localStorage/events. Main initially tries to select that id during `refreshStrategies(nextProjectId, null)`, but then `handleAutoInit` performs another strategy refresh. That later refresh can replace the user-selected strategy with the first strategy from the auto-init run or any fallback list. The `strategy-selected` event emitted by the picker is also not independently consumed by main. Result: a user can select a concrete strategy and land in main with a different selected strategy/details target.

## Desired behavior
- A user-selected `strategyId` must be treated as a pending interaction intent until it is either matched or proven unavailable.
- Main must preserve that selected strategy across project selection, auto-init, and subsequent strategy refreshes.
- If a `strategy-selected` event arrives after project selection, main must update selected strategy when the strategy exists in the current strategy list.
- Strategy details should open against the preserved selected strategy.

## Scope
- Primary source: `ui/src/App.tsx`.
- Add a small pure helper module if useful to keep selection logic testable and less error-prone.
- No engine API changes.
- No new dependencies.
- No visual redesign.

## Acceptance criteria
1. Interaction map is documented in this PRD.
2. Main preserves a selected strategy id from strategy picker through auto-init and refreshes.
3. Main can handle a later `strategy-selected` event without requiring a full project-selected replay.
4. Build/type checks pass: `npm run ui:build`, `npx tsc -p ui/tsconfig.json --noEmit`.
5. Engine regression tests remain green: `python -m pytest engine/tests`.
6. Browser/static QA confirms the app still renders in non-Tauri preview with no mock data injection.
7. Code review returns APPROVE/CLEAR; UltraQA passes or records concrete evidence.

## Non-goals
- Do not redesign the strategy picker UI.
- Do not change engine strategy generation semantics.
- Do not add mock project data.
- Do not broaden cleanup or generated-artifact policy.


## Architect blocker incorporated
Architect review returned BLOCK because the first plan identified the race but did not yet make the fix safe to implement. The revised plan explicitly requires:
- durable pending strategy intent in main (`pendingStrategyIdRef`) instead of treating the picker event as a one-time side effect;
- a first-class `strategy-selected` listener in main;
- deterministic reconciliation through a pure helper shared by initial refresh, auto-init refresh, run refresh, and late events;
- refreshed row data must replace stale selected objects when an id matches.

## Revised implementation plan
1. Add `ui/src/strategySelection.ts` with `strategyIdentity` and `resolveSelectedStrategy`.
2. In `App.tsx`, keep `pendingStrategyIdRef` until a refreshed row matches it; do not clear intent just because the first refresh missed.
3. Reconcile every strategy list refresh using the helper and prefer the matching refreshed row.
4. Add a main-window `strategy-selected` event listener that updates pending intent independently of `project-selected`.
5. Ensure manual in-main selection clears pending picker intent.


## Review cycle 1 implementation clarification
A clean fix must not replace an unresolved picker intent with the first strategy row. The selected strategy may be `null` while pending intent is unresolved; this is preferable to opening details or compiling against the wrong strategy. Main-window manual selection remains an explicit way to clear pending picker intent and choose a visible row.
