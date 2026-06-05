# Test Spec: Interaction Flow Repair Vertical Slice

## Behavior to protect
- Existing startup/setup behavior remains intact.
- Existing project open, auto-init, run loop, cancel, and details APIs are not changed.
- Non-Tauri browser preview must continue to show setup/runtime-required state instead of fake data.

## Regression target
Scenario: user selects strategy B in strategy picker while strategy A has higher priority.
1. Strategy picker sends `{ projectId, path, strategyId: B }` to main.
2. Main loads all strategies and selects B.
3. Main then auto-inits/refreshes strategies for the project.
4. Expected: B remains selected if B exists in any refreshed strategy list; it is not overwritten by A merely because A is first/highest priority.
5. If a later `strategy-selected` event with B arrives, main updates to B if present.

## Verification commands
- `npm run ui:build`
- `npx tsc -p ui/tsconfig.json --noEmit`
- `python -m pytest engine/tests`

## Browser QA
- Run/open Vite preview or dev server in browser plugin.
- Confirm non-Tauri preview renders the real setup/runtime-required state and does not inject mock strategies.
- Confirm no console/build errors introduced by the new interaction helper/listener.

## Review checks
- Selection preservation logic is deterministic and testable.
- No engine API changes.
- No new dependencies.
- No source of fake data or placeholder workflow.


## Architect blocker regression additions
The revised test target must prove deterministic reconciliation, not just final UI rendering:
- pending strategy B wins over fallback strategy A when B exists;
- matching B returns the refreshed B row, not the stale selected object;
- pending B remains pending when a temporary refresh does not contain B, and selection stays unresolved/null rather than defaulting to A when no current B exists;
- current selected strategy is preserved via refreshed row when no pending intent exists;
- late `strategy-selected` events are accepted independently and reconciled against current rows.


## Review cycle 1 contract decision
Code review found the regression artifact and helper contract disagreed. The intended UX contract is now explicit: when a pending or current strategy intent cannot be found in the latest strategy rows, main must not silently select `rows[0]` as the current strategy because that can open details/compile for the wrong target. If the prior selected strategy object exists, keep it visible while pending remains unresolved; if no current object exists, selection is `null` and primary detail/compile actions stay disabled until the intended row is matched or the user explicitly selects a row in main.
