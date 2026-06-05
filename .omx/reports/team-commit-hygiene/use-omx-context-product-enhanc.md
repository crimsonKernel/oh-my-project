# Team Commit Hygiene Finalization Guide

- team: use-omx-context-product-enhanc
- generated_at: 2026-06-04T10:22:01.811Z
- lore_commit_protocol_required: true
- runtime_commits_are_scaffolding: true

## Suggested Leader Finalization Prompt

```text
Team "use-omx-context-product-enhanc" is ready for commit finalization. Treat runtime-originated commits (auto-checkpoints, merge/cherry-picks, cross-rebases, worker clean rebase scaffolds, leader integration signals, shutdown checkpoints) as temporary scaffolding rather than final history. Do not reuse operational commit subjects verbatim. Completed task subjects: Implement: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as th | Test: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as the tas | Review and document: Use .omx/context/product-enhancement-phase1-20260604T080340. Rewrite or squash the operational history into clean Lore-format final commit(s) with intent-first subjects and relevant trailers. Use task subjects/results and shutdown diff reports to choose semantic commit boundaries and rationale.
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

- task-1 | status=completed | owner=worker-3 | subject=Implement: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as th
  - description: Implement the core functionality for: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as the task context. Implement only roadmap Phase 1: close the actionable loop with dispatch-ready strategy lifecycle, reminder and follow-up states, owner action completion, and verification traceability. Keep one lane focused on tests and verification evidence.
  - result_excerpt: Implemented and verified the remaining Phase 1 actionable-loop lifecycle work in the live implementation lane.

Implementation evidence:
- `engine/ohmyproduct/ipc.py` now exposes and persists the improvement lifecycle flow used by the owne…
- task-2 | status=completed | owner=worker-3 | subject=Test: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as the tas
  - description: Write tests and verify: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as the task context. Implement only roadmap Phase 1: close the actionable loop with dispatch-ready strategy lifecycle, reminder and follow-up states, owner action completion, and verification traceability. Keep one lane focused on tests and verification evidence.
  - result_excerpt: Added focused Phase 1 regression coverage and fixed one real traceability bug in the lifecycle path.

Changes made:
- `engine/tests/test_ipc_contract.py`: added `test_improvement_detail_tracks_snoozed_follow_up_state`, which proves a snooz…
- task-3 | status=completed | owner=worker-3 | subject=Review and document: Use .omx/context/product-enhancement-phase1-20260604T080340
  - description: Review code quality and update documentation for: Use .omx/context/product-enhancement-phase1-20260604T080340Z.md as the task context. Implement only roadmap Phase 1: close the actionable loop with dispatch-ready strategy lifecycle, reminder and follow-up states, owner action completion, and verification traceability. Keep one lane focused on tests and verification evidence.
  - result_excerpt: Updated `docs/p0-real-usable-loop-review-2026-06-04.md` with a new Phase 1 actionable-loop audit that documents the current contract gap between the approved roadmap and the repo's present lifecycle surfaces. The review now explicitly call…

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
