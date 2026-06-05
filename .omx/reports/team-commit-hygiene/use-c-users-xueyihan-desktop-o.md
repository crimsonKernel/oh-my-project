# Team Commit Hygiene Finalization Guide

- team: use-c-users-xueyihan-desktop-o
- generated_at: 2026-06-05T06:58:18.560Z
- lore_commit_protocol_required: true
- runtime_commits_are_scaffolding: true

## Suggested Leader Finalization Prompt

```text
Team "use-c-users-xueyihan-desktop-o" is ready for commit finalization. Treat runtime-originated commits (auto-checkpoints, merge/cherry-picks, cross-rebases, worker clean rebase scaffolds, leader integration signals, shutdown checkpoints) as temporary scaffolding rather than final history. Do not reuse operational commit subjects verbatim. Completed task subjects: remaining actionable-loop/lifecycle/reminder closure, | Phase 2 trigger policy plus safe background scheduler MVP, | Phase 3 path-based runtime observation plus re-verification MVP, | tests/regression/integration verification. Preserve local-first owner-controlled. Rewrite or squash the operational history into clean Lore-format final commit(s) with intent-first subjects and relevant trailers. Use task subjects/results and shutdown diff reports to choose semantic commit boundaries and rationale.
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

- task-1 | status=completed | owner=worker-1 | subject=remaining actionable-loop/lifecycle/reminder closure,
  - description: remaining actionable-loop/lifecycle/reminder closure,
  - result_excerpt: Changes Made:
- engine/ohmyproduct/ipc.py: reminder-only currentAction now respects project followUpReminders while preserving follow_up_scheduled lifecycle/history.
- engine/tests/test_ipc_contract.py: added regression coverage for snooze…
- task-2 | status=completed | owner=worker-2 | subject=Phase 2 trigger policy plus safe background scheduler MVP,
  - description: Phase 2 trigger policy plus safe background scheduler MVP,
  - result_excerpt: Completed Phase 2 trigger policy plus safe background scheduler MVP.

Changes:
- engine/ohmyproduct/ipc.py — added trigger-policy settings, background trigger entrypoint, trigger metadata persistence, and normalized changed-path metadata
-…
- task-3 | status=completed | owner=worker-2 | subject=Phase 3 path-based runtime observation plus re-verification MVP,
  - description: Phase 3 path-based runtime observation plus re-verification MVP,
  - result_excerpt: Path-based runtime observation and re-verification MVP is covered by the integrated repo state: project.background.trigger now persists changedPaths/repoChanged/followUpDue/blockedPathMatch metadata in engine/ohmyproduct/ipc.py, owner-faci…
- task-4 | status=completed | owner=worker-3 | subject=tests/regression/integration verification. Preserve local-first owner-controlled
  - description: tests/regression/integration verification. Preserve local-first owner-controlled behavior, add no dependencies, and report evidence continuously.
  - result_excerpt: Completed verification-only task with no repository edits.

Subagent skip reason: Native subagent spawning in this thread requires an explicit user request for delegation/parallel agents; serial verification was safer and sufficient for th…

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
