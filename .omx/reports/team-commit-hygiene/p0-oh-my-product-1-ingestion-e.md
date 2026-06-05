# Team Commit Hygiene Finalization Guide

- team: p0-oh-my-product-1-ingestion-e
- generated_at: 2026-06-04T05:07:08.684Z
- lore_commit_protocol_required: true
- runtime_commits_are_scaffolding: true

## Suggested Leader Finalization Prompt

```text
Team "p0-oh-my-product-1-ingestion-e" is ready for commit finalization. Treat runtime-originated commits (auto-checkpoints, merge/cherry-picks, cross-rebases, worker clean rebase scaffolds, leader integration signals, shutdown checkpoints) as temporary scaffolding rather than final history. Do not reuse operational commit subjects verbatim. Completed task subjects: P0 lane 1: ingestion/evidence refs | P0 lane 2: run loop/strategy selection | P0 lane 3: task compiler/owner feedback | P0 lane 4: verification runner/memory writeback | P0 lane 5: tests/regression/build verification. Rewrite or squash the operational history into clean Lore-format final commit(s) with intent-first subjects and relevant trailers. Use task subjects/results and shutdown diff reports to choose semantic commit boundaries and rationale.
```

## Commit Hygiene Vocabulary

### Operational commit kinds

- `auto_checkpoint` (auto-checkpoint) — A worker-local checkpoint commit created by the team runtime to preserve dirty worktree changes.
- `integration_merge` (integration merge) — A leader-side runtime merge commit that integrates a worker branch or checkpoint into the team branch.
- `integration_cherry_pick` (integration cherry-pick) — A leader-side runtime cherry-pick used when the normal worker merge path cannot be used cleanly.
- `cross_rebase` (cross-rebase) — A runtime rebase operation that moves worker work across the current leader branch baseline.
- `worker_clean_rebase` (worker clean rebase) — A runtime rebase that refreshes a clean worker branch onto the current leader branch baseline.
- `leader_integration_attempt` (leader integration attempt) — A leader-side integration attempt recorded for auditability even when it does not create a final semantic commit.
- `shutdown_checkpoint` (shutdown checkpoint) — A shutdown-time checkpoint commit that preserves remaining worker worktree changes before cleanup.
- `shutdown_merge` (shutdown merge) — A shutdown-time runtime merge that preserves worker changes on the leader branch before teardown.

### Operational commit statuses

- `applied` (applied) — The runtime operation changed repository history or preserved worker changes as intended.
- `noop` (no-op) — The runtime operation was unnecessary because there was no relevant change to preserve or integrate.
- `conflict` (conflict) — The runtime operation encountered conflicts that require human or leader-side reconciliation.
- `skipped` (skipped) — The runtime intentionally skipped the operation because prerequisites or safety checks were not met.

## Task Summary

- task-1 | status=completed | owner=worker-1 | subject=P0 lane 1: ingestion/evidence refs
  - description: Own ingestion/evidence refs. Verify scanner/persistence creates OmpPainEvidence rows with real source_path/source_type/snippet/metadata, no placeholder/mock-first evidence. Touchpoints: engine/ohmyproduct/ingest/*, engine/ohmyproduct/ipc.py, engine/ohmyproduct/db/models.py. Produce code/tests and report exact evidence paths.
  - result_excerpt: Leader-integrated completion for ingestion/evidence refs after worker-1 pane hit external model quota 403. Implemented traceable evidence helpers in engine/ohmyproduct/ipc.py: repo refs resolve to real files under project root, include sou…
- task-2 | status=completed | owner=worker-2 | subject=P0 lane 2: run loop/strategy selection
  - description: Own run loop and strategy selection. Ensure opening a real project can run/background-run loop, status is actionable, strategy selection is derived from persisted pain/evidence and never empty placeholder. Touchpoints: _loop_run/_loop_run_worker/_ensure_strategy_from_pain, reason/*, UI run restore.
  - result_excerpt: Verification lane completed with real project evidence.
Subagent spawn evidence: 2 probes attempted (run-loop/strategy evidence, test-coverage probe); both failed due external model quota 403s, so findings were integrated via direct local …
- task-3 | status=completed | owner=worker-3 | subject=P0 lane 3: task compiler/owner feedback
  - description: Own task compiler and owner feedback. Ensure recommendation inbox exposes biggest project problem + directly usable prompt tied to selected strategy/pain/evidence, and owner feedback can be persisted/used. Touchpoints: _compile_strategy_or_task, StrategyCompilerPage, TaskView, ipc types.
  - result_excerpt: Completed Task 3 by adding docs/p0-real-usable-loop-review-2026-06-04.md with evidence-backed review notes for strategy-selection safety, fallback compile-ready semantics, compile-path split-brain, verification-plan/schema drift, FinalPain…
- task-4 | status=completed | owner=worker-4 | subject=P0 lane 4: verification runner/memory writeback
  - description: Own verification runner and memory writeback. Ensure verification results are persisted as OmpVerification/OmpMemoryEvent with traceable inputs/outputs and no fake success. Touchpoints: verification IPC, loop detail, memory event writes, diagnostics UI if needed.
  - result_excerpt: Leader-integrated completion for verification runner/memory writeback after worker-4 pane hit external model quota 403. verify.run now flushes OmpVerification id before memory writeback and stores verification_id, signals, and verification…
- task-5 | status=completed | owner=worker-5 | subject=P0 lane 5: tests/regression/build verification
  - description: Own tests/regression/build verification. Add/update regression tests covering no-placeholder real evidence loop, project latest loop persistence, strategy/task prompt traceability, memory writeback. Run engine tests, UI typecheck/build, Tauri smoke feasibility check and report commands/output.
  - result_excerpt: Leader-integrated completion for tests/regression/build verification after worker-5 pane hit external model quota 403. Added/updated engine regression assertions for no-placeholder evidence blocking, traceable sourcePath/snippet in strateg…

## Runtime Operational Ledger

- No runtime-originated commit activity recorded.

## Finalization Guidance

1. Treat `omx(team): ...` runtime commits as temporary scaffolding, not as the final PR history.
2. Reconcile checkpoint, merge/cherry-pick, cross-rebase, and shutdown checkpoint activity into semantic Lore-format final commit(s).
3. Use task outcomes, code diffs, and shutdown diff reports to name and scope the final commits.

## Recommended Next Steps

1. Inspect the current branch diff/log and identify which runtime-originated commits should be squashed or rewritten.
2. Derive semantic commit boundaries from completed task subjects, code diffs, and shutdown reports rather than from omx(team) operational commit subjects.
3. Create final commit messages in Lore format with intent-first subjects and only the trailers that add decision context.
