# P0 real usable loop review — 2026-06-04

This review documents the current verified state of the "real usable loop" and the highest-priority contract gaps that remain. All findings below are grounded in repository evidence only.

## Verified current behavior

### 1. Strategy selection is protected against wrong-row UI drift

Evidence:
- `ui/src/strategySelection.ts`
- `ui/src/App.tsx`
- `.omx/tests/strategy-selection-regression.cjs`

Observed behavior:
- Pending strategy intent is preserved during refresh instead of silently switching to the first returned row.
- If the intended refreshed strategy is not yet present, the UI keeps the stale selection or disables selection instead of auto-selecting another strategy.
- Strategy details do not open when selection is unresolved.

Regression evidence:
- `.omx/tests/strategy-selection-regression.cjs` covers:
  - pending strategy winning over stale current selection,
  - stale selection preservation while refresh is unresolved,
  - unresolved pending selection returning `selected: null`,
  - refreshed current strategy preservation,
  - empty rows preserving stale selection.

### 2. The engine now guarantees at least one actionable strategy after a completed pass

Evidence:
- `engine/ohmyproduct/ipc.py` in `_canonical_loop_state`
- `engine/ohmyproduct/ipc.py` in the fallback `final_pain_id is None` branch
- `engine/tests/test_ipc_contract.py::test_full_vertical_chain_persists_strategy_memory_detail_and_brief`
- `engine/tests/test_ipc_contract.py::test_fallback_strategy_is_actionable_but_distinct_and_bumps_memory`

Observed behavior:
- A successful confirmed final-pain run surfaces `ready_to_compile`.
- A completed fallback run surfaces `actionable_fallback`, not `ready_to_compile`, so the UI can communicate that the recommendation is useful but not a confirmed final pain.
- When the arbiter does not promote a final pain, the engine persists the primary pain plus a fallback strategy tagged with `strategy_required_fallback`.
- The fallback strategy remains compile-capable, writes `pain.persisted` and `strategy.created`, and increments `memory_version`.

### 3. Verification and memory writeback have real engine coverage

Evidence:
- `engine/ohmyproduct/verify/runner.py`
- `engine/tests/test_ipc_contract.py::test_verify_run_executes_real_runner_and_persists_memory`
- `engine/tests/test_ipc_contract.py::test_feedback_record_increments_memory_version`
- `engine/tests/test_e2e.py`

Observed behavior:
- `verify.run` executes the real verification runner path and persists verification artifacts.
- Successful verification writes `verification.completed`.
- Owner feedback increments `memory_version`.
- There is real subprocess E2E coverage gated by `OMP_E2E=1`.

## P0 contract gaps closed in this pass

### A. Compile-ready status is no longer broader than “confirmed final pain”

Evidence:
- `engine/ohmyproduct/ipc.py` in `_canonical_loop_state`
- `engine/ohmyproduct/ipc.py` fallback strategy creation path

Resolution:
- Confirmed final-pain outcomes still expose `ready_to_compile`.
- Fallback outcomes expose `actionable_fallback`, while the fallback strategy itself remains compile-capable so the product does not lose the usable loop.
- UI copy now labels the fallback state as a candidate recommendation instead of a confirmed final pain.

### B. The production compile path still lives in IPC, but default task contract is shared

Evidence:
- `engine/ohmyproduct/ipc.py` in `_compile_strategy_or_task`
- `engine/ohmyproduct/compile/compiler.py`

Resolution:
- Runtime IPC still synthesizes the concrete implementation brief in `ipc.py` because it needs persisted DB strategy/evidence rows.
- The reusable compile defaults now live in `engine/ohmyproduct/compile/compiler.py` and are imported by IPC, reducing verification-plan/non-goal/acceptance drift.

Remaining follow-up:
- A deeper unification can move all brief synthesis into a DB-aware compiler service later.

### C. Verification-plan contract drift — fixed in this pass

Evidence:
- `engine/ohmyproduct/ipc.py` in `_compile_strategy_or_task`
- `engine/tests/test_ipc_contract.py::test_loop_task_and_verify_shapes_are_ui_consumable`

Resolution:
- The compiled task now emits canonical runner-supported verification kinds: `file_diff` and `test`.
- This removes the previous `manual_review` / `tests` drift from the user-visible task payload.

### D. `FinalPain` model/schema drift — fixed in this pass

Evidence:
- `engine/ohmyproduct/reason/artifacts.py`
- `docs/artifacts.schema.json`

Resolution:
- `FinalPain` now exposes schema-aligned fields: `pain_id`, `scope_paths`, `confidence`, `flags`, and `feedback_decision`.
- Backward-compatible `confidence_eff` and `flag` properties remain for existing arbiter/compiler callers.
- `engine/tests/test_schema_contracts.py::test_final_pain_matches_authoritative_schema_fields` locks the contract.

### E. Owner feedback persistence is permissive — fixed in this pass

Evidence:
- `engine/ohmyproduct/ipc.py` in `feedback.record`
- `engine/tests/test_ipc_contract.py::test_feedback_record_increments_memory_version`
- `engine/tests/test_ipc_contract.py::test_feedback_record_rejects_invalid_action_and_missing_target`

Resolution:
- Owner feedback now accepts only known UI actions: `approve`, `mark_fixed`, `correct_misunderstanding`, `snooze`, `ignore`.
- Feedback targets must be an existing `pain`, `strategy`, or `improvement`.
- Valid feedback writes an `owner_feedback.recorded` Product Memory event and increments `memory_version`.

### F. Fallback pain persistence now advances `memory_version`

Evidence:
- `engine/ohmyproduct/ipc.py` success path near persisted promoted pain write
- `engine/ohmyproduct/ipc.py` fallback `final_pain_id is None` branch
- `docs/design.md`

Resolution:
- `engine/ohmyproduct/ipc.py` now uses a shared `_bump_memory_version()` helper for memory-producing paths.
- The fallback persisted-pain path writes `pain.persisted`, writes `strategy.created`, and increments `memory_version`.
- `engine/tests/test_ipc_contract.py::test_fallback_strategy_is_actionable_but_distinct_and_bumps_memory` verifies this.

## Remaining regression coverage gaps

## Phase 1 actionable-loop audit

This section audits the current repository against the approved Phase 1 roadmap in `.omx/plans/product-enhancement-roadmap-20260604.md`.

### What the repo already has for Phase 1

Evidence:
- `engine/ohmyproduct/ipc.py`
- `engine/ohmyproduct/adapter/dispatch.py`
- `engine/ohmyproduct/db/models.py`
- `engine/ohmyproduct/verify/runner.py`
- `ui/src/ipc.ts`
- `ui/src/components/PrimaryView.tsx`
- `ui/src/components/RunDetailsPage.tsx`
- `ui/src/components/TaskView.tsx`

Observed behavior:
- The product already has the primitive surfaces needed to close the action loop:
  - strategies can be listed and compiled,
  - compiled tasks can be preview-dispatched,
  - owner feedback can be recorded,
  - verification runs persist results and signals,
  - run details already render evidence chains and memory events.
- `ui/src/ipc.ts` already exposes `LoopStatus.needs_owner_action`, which is the strongest existing sign that the UI contract is ready for a richer owner-facing lifecycle.
- `TaskView.tsx` already presents dispatch preview, verification trigger, scope, acceptance criteria, and evidence references in one owner-facing surface.

### What is still missing from the current contract

#### 1. No unified durable lifecycle across pain, strategy, improvement, dispatch, and verification

Evidence:
- `engine/ohmyproduct/db/models.py`
- `engine/ohmyproduct/ipc.py`
- `.omx/plans/product-enhancement-roadmap-20260604.md`

Current gap:
- The roadmap requires a unified recommendation lifecycle state model.
- The current persistence model still splits truth across:
  - `OmpPain.status`,
  - `OmpStrategy.status`,
  - `OmpImprovement.status`,
  - `OmpVerification.result`,
  - `OmpOwnerFeedback.action`,
  - `OmpMemoryEvent.event_type`,
  - `OmpAuditLog.event_type`.
- There is no single documented state machine that defines canonical transitions such as:
  - `ready_to_compile`
  - `dispatch_drafted`
  - `dispatched`
  - `awaiting_owner`
  - `awaiting_verification`
  - `verified`
  - `stale`
  - `blocked`
  - `superseded`

Risk:
- IPC, UI, memory, and audit surfaces can each render different meanings of “needs action”, “done”, or “stale”.

#### 2. Dispatch transport exists, but dispatch lifecycle semantics do not

Evidence:
- `engine/ohmyproduct/adapter/dispatch.py`
- `docs/ipc.openrpc.json`
- `ui/src/components/TaskView.tsx`

Current gap:
- `engine/ohmyproduct/adapter/dispatch.py` is a thin transport wrapper.
- The OpenRPC contract exposes `task.dispatch` with statuses `sent | drafted | rejected`.
- The current repo does not document how those transport outcomes map into the owner-facing lifecycle, memory events, or verification follow-up.

Risk:
- A drafted issue, a sent issue, and an externally accepted task can be treated as the same product state.

#### 3. Reminder and follow-up behavior is not yet defined as a contract

Evidence:
- `.omx/plans/product-enhancement-roadmap-20260604.md`
- `engine/ohmyproduct/db/models.py`
- `ui/src/ipc.ts`

Current gap:
- The roadmap requires reminders for blocked, stale, verified, and awaiting-action cases.
- No durable reminder entity or reminder metadata contract is documented in the DB, IPC, or UI types.
- No precedence or dedupe rules are defined for overlapping follow-up states.

Risk:
- Owners can receive duplicate or conflicting prompts for the same improvement.

#### 4. Owner action closure is still pain-centric

Evidence:
- `ui/src/components/PrimaryView.tsx`
- `engine/ohmyproduct/db/models.py`
- `ui/src/ipc.ts`

Current gap:
- Current owner actions are wired primarily through `feedback.record`.
- `OmpOwnerFeedback` stores only `target_kind`, `target_id`, and `action`.
- The current contract is sufficient for feedback capture, but not for proving full owner-action completion across strategy dispatch, follow-up, external completion, and verification closure.

Risk:
- The UI can show an item as handled while dispatch or verification obligations remain open.

#### 5. Verification traceability exists, but the full dispatch-to-verification chain is not guaranteed

Evidence:
- `engine/ohmyproduct/verify/runner.py`
- `engine/ohmyproduct/db/models.py`
- `ui/src/components/RunDetailsPage.tsx`
- `docs/ipc.openrpc.json`

Current gap:
- Verification results and signals are persisted today.
- Evidence references are already rendered in the UI.
- But the current contracts do not require a durable, version-safe chain from:
  - source pain
  - selected strategy
  - compiled improvement
  - dispatch event
  - owner completion event
  - follow-up verification

Risk:
- A later re-dispatch, edit, or superseding improvement can cause verification artifacts to attach to the wrong execution attempt.

### Highest-priority Phase 1 contract decisions still needed

Before Phase 1 is considered truly complete, the implementation lanes should lock:

1. A canonical lifecycle state machine and transition table.
2. Explicit mapping from dispatch transport outcomes to owner-facing lifecycle states.
3. Reminder precedence, dedupe, and stale-threshold rules.
4. The exact owner action set for “completion” versus “feedback only”.
5. Mandatory provenance edges connecting pain -> strategy -> improvement -> dispatch -> owner action -> verification.

### Engine

Already added:
- fallback strategy semantics (`strategy_required_fallback`) and resulting `actionable_fallback` user state;
- compile output schema validation through UI-consumable `CompiledTask` and runner-supported `VerificationStep.kind`;
- invalid owner actions / nonexistent owner-feedback targets;
- fallback pain persistence incrementing `memory_version`.

Still useful to add:
- verification-runner result classification matrix:
  - `failed`
  - `healed`
  - `partially_healed`
  - `unchanged`
  - `invalid`
- `MemoryStore.recall()` scope behavior, especially `owner_feedback`, `runtime_evidence`, and `snapshot_files`;
- lifecycle contract tests that reject invalid transitions between dispatch, awaiting-owner, awaiting-verification, verified, stale, and superseded states;
- dispatch traceability tests that prove a single verification result points back to the correct dispatched improvement attempt;
- reminder/follow-up tests covering dedupe, stale detection, blocked precedence, and owner snooze behavior;

### UI

Current evidence:
- strategy-selection regression is present.
- `npm run ui:typecheck` is now a first-class typecheck command.

Still missing:
- automated UI regression coverage beyond the selection helper;
- explicit coverage that strategy-selection fallback does not regress through future event ordering changes.
- explicit lifecycle rendering coverage for:
  - dispatched vs draft-only improvements,
  - awaiting-owner vs awaiting-verification states,
  - stale/unverified reminders,
  - traceability metadata shown in task/run detail surfaces;

### Tauri

Current evidence:
- `src-tauri/tauri.conf.json` wires dev/build commands and sidecar binary integration.
- `src-tauri/src/lib.rs` has Rust unit coverage for sidecar parsing / timeout helpers.
- Existing local artifacts indicate desktop builds have been feasible in this workspace.
- `npm run tauri:smoke` now runs `cargo check` and Rust tests as the non-launch desktop feasibility smoke.

Still missing:
- a dedicated automated Tauri smoke test that launches the desktop shell and exercises real `ipc_call`.

## Recommended verification baseline for this repo today

Until scripts are consolidated, the practical verification baseline is:

1. Engine tests
   - `python -m pytest engine/tests`
2. UI typecheck
   - `npm run ui:typecheck`
3. UI production build
   - `npm run ui:build`
4. Tauri feasibility smoke
   - `npm run tauri:smoke`

For Phase 1 specifically, that baseline should be augmented with:

5. Focused IPC contract regression
   - `python -m pytest engine/tests/test_ipc_contract.py -q`
6. Phase 1 traceability review
   - confirm that dispatched improvement state, owner action state, and verification state can be explained from one durable evidence chain in `loop.detail` / memory timeline output
7. Owner-surface review
   - confirm the UI distinguishes “needs owner action now”, “already dispatched”, and “awaiting verification”

## Review conclusion

The P0 loop is materially stronger than before: the product now persists and surfaces a strategy end-to-end, compiled prompts are blocked when they lack traceable repo evidence, fallback recommendations are clearly labeled as `actionable_fallback`, the UI no longer auto-selects the wrong strategy row during refresh, and verification/memory-writeback have real repo-backed tests.

The remaining gaps are no longer P0 blockers for the usable loop, but they are still the main blockers for Phase 1 closure: define the lifecycle contract first, then lock dispatch/reminder/owner-completion traceability with IPC and regression tests. After that, add a launched Tauri GUI smoke for real `ipc_call`, deepen `MemoryStore.recall()` scope tests, and consider a future DB-aware compiler service to remove the remaining IPC/compiler split.

