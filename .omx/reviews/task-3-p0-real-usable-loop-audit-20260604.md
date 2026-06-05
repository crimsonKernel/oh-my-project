# Task 3 Review — P0 真实可用闭环 audit (2026-06-04)

## Scope
Review and document the current real-usable-loop state for `C:\Users\xueyihan\Desktop\oh-my-product`, with evidence focused on:
- run loop / strategy selection
- task compiler / owner feedback
- verification runner / memory writeback
- regression / build / Tauri feasibility

## Overall verdict
**The closure is partially real and traceable, but still not a complete P0 '真实可用闭环'.**

What is already real:
- real workspace opening and Tauri multiwindow wiring
- real Desire/Pain/Feedback loop persistence
- real strategy persistence and memory timeline writeback
- real `verify.run` execution path through the verification runner
- passing engine tests, UI typecheck/build, and Tauri cargo feasibility check

What is still not fully real:
- `strategy.compile` / `task.compile` still bypass the richer compiler module and synthesize a fixed brief/task contract in `engine/ohmyproduct/ipc.py`
- compiled verification plans still emit placeholder/native-mismatch kinds (`manual_review`, `tests`) instead of runner-native kinds like `test`, `build`, `playwright`, etc.
- loop fallback can still create `ready_to_compile` strategy output from primary pain when arbiter does not promote a final pain
- summarization failures in run/autoinit can still be silently skipped
- full real E2E remains opt-in (`OMP_E2E=1`), so the always-on regression path is incomplete

## Evidence-backed findings

### 1) Compiler-first main flow is wired and strategy-details subwindow exists
- `ui/src/App.tsx:52-73` defines `openStrategyDetailsWindow(...)` and emits `strategy-details-context`.
- `ui/src/App.tsx:484`, `553`, `594`, `647`, `703` repeatedly route back to `compiler`.
- `ui/src/main.tsx:42-45` mounts `StrategyDetailsWindow` for the `strategy-details` label.
- `ui/src/components/StrategyCompilerPage.tsx:132-153,191` exposes strategy selection and details actions.

### 2) Strategy selection regression was already recognized and has a dedicated helper/test
- `ui/src/strategySelection.ts` preserves selection intent using `strategyId/strategy_id/id` normalization.
- `.omx/tests/strategy-selection-regression.cjs` directly checks stale/current/pending strategy reconciliation cases.
- `ui/src/App.tsx:422-449` uses `resolveSelectedStrategy(...)` plus `pendingStrategyIdRef` to reconcile refreshes.

### 3) Real run-loop persistence exists, but closure still allows fallback readiness
- `engine/ohmyproduct/ipc.py:1112-1164` creates a persisted running loop and returns immediately.
- `engine/ohmyproduct/ipc.py:1178-1384` runs snapshot -> desire -> pain_primary -> feedback -> arbiter -> persistence.
- `engine/ohmyproduct/ipc.py:1384+` marks fallback strategies with `strategy_required_fallback` when no final pain is promoted.
- This means the UI can still surface `ready_to_compile` output even when the deeper arbiter path did not confirm a final pain.

### 4) Compile path is still the biggest product-contract gap
- `engine/ohmyproduct/ipc.py:796-919` (`_compile_strategy_or_task`) synthesizes the improvement/task/brief directly from persisted strategy evidence.
- It hardcodes:
  - non-goals
  - acceptance criteria
  - `verification_plan: [{"kind": "manual_review"}, {"kind": "tests"}]`
- `engine/ohmyproduct/compile/compiler.py:37-100` contains a richer LLM-backed compiler with critique and model-generated verification steps, but the live IPC compile path does not call it.
- Result: implementation brief generation is traceable to real persisted strategy data, but not yet using the richer compile contract already present in the codebase.

### 5) Verification runner is real now, but compile emits mismatched plan kinds
- `engine/ohmyproduct/ipc.py:548-570` routes `verify.run` into `ohmyproduct.verify.runner.run_verification`.
- `engine/tests/test_ipc_contract.py:261-308` verifies `verify.run` executes the real runner and persists `verification.completed` memory.
- `engine/ohmyproduct/verify/runner.py:36-56` supports `file_diff`, `docs_coverage`, `build`, `test`, `playwright`, `vision_diff`, and `acceptance`.
- But compiled tasks still emit `manual_review` and `tests` from `ipc.py:918-919`, which do not match the runner's richer native step taxonomy.

### 6) Memory writeback is present and traceable
- `engine/ohmyproduct/ipc.py` writes memory events for `loop.started`, `snapshot.created`, stage completion, `pain.persisted`, `strategy.created`, and `implementation_brief.compiled`.
- `engine/tests/test_ipc_contract.py:399-505` verifies the full vertical chain persists strategy, detail, evidence chain, and brief memory events.
- Missing nuance: direct owner feedback persistence and loop memory events still have different storage/access patterns, so feedback traceability is not as unified as strategy/brief traceability.

### 7) Verification/build posture is decent locally, but always-on end-to-end enforcement is incomplete
- Root `package.json` has no top-level `test`, `typecheck`, or smoke scripts.
- Engine coverage exists in `engine/tests/` and passed locally.
- Real E2E exists in `engine/tests/test_e2e.py` but is skipped unless `OMP_E2E=1` is set.
- I found no repo-local CI workflow enforcing the full loop in normal runs.

### 8) Tauri smoke feasibility is good
- `src-tauri/tauri.conf.json` wires `beforeDevCommand`, `beforeBuildCommand`, `frontendDist`, `devUrl`, and external sidecar binaries.
- `src-tauri/binaries` contains `ohmyproduct-engine` Windows binaries.
- `cargo check --manifest-path src-tauri/Cargo.toml` passes.
- This is a feasibility check, not a full runtime smoke of window startup + ping + IPC.

## Verification
- PASS: `python -m pytest engine/tests`
  - Result: `36 passed, 5 skipped in 3.01s`
  - Note: skips are the opt-in real E2E tests gated by `OMP_E2E=1`
- PASS: `npx tsc -p ui/tsconfig.json --noEmit`
  - Result: exited 0
- PASS: `npm run ui:build`
  - Result: Vite production build succeeded
- PASS: `cargo check --manifest-path src-tauri/Cargo.toml`
  - Result: finished successfully for `oh-my-product v0.1.0`
- PASS: sidecar feasibility inventory
  - Result: `src-tauri/binaries/ohmyproduct-engine*.exe` present
- FAIL / blocked process step: `git commit`
  - Result: workspace has no `.git` directory (`Test-Path .git` -> `False`)

## Recommended P0 follow-ups
1. Rewire `strategy.compile` / `task.compile` to the richer compiler module, or collapse the unused richer compiler if the simplified IPC contract is the intended product path.
2. Normalize compile-time `verification_plan` kinds to the real runner taxonomy (`test`, `build`, `playwright`, etc.).
3. Revisit `strategy_required_fallback` semantics if P0 requires compile-ready output only after truly confirmed final pain.
4. Stop silently swallowing summarizer failures when they materially affect real-evidence confidence.
5. Add an always-on smoke path for compile -> verify -> memory writeback, even if the full LLM E2E remains gated.
6. Add a Tauri runtime smoke that proves sidecar launch + basic IPC + key window flow.

## Subagent evidence
Subagent spawn evidence: 3 probes (`Curie` root-cause/workspace, `Mill` code-review/contract, `Carver` test/verification coverage); integrated findings on fallback strategy creation, compile-vs-runner contract mismatch, verification coverage shape, Tauri feasibility, and existing regression assets. One probe overstated an old verify placeholder gap; live code/test inspection corrected that before finalizing this review.
