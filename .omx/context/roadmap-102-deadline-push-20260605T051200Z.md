# roadmap-102-deadline-push

Task statement
Use Ralph plus team execution to push the oh-my-product 102-goal backlog to true completion as far as possible before the June 5, 2026 15:00 Asia/Shanghai deadline, without falsely claiming completion.

Desired outcome
- Launch OMX team on the real remaining roadmap backlog.
- Prioritize real feature delivery over roadmap theater.
- Keep verification evidence current while driving parallel execution.
- If full 102/102 is impossible by the deadline, produce the highest-truth completion status and the maximum verified implementation progress.

Known facts / evidence
- Current local time is 2026-06-05 13:09 Asia/Shanghai.
- Archived backlog file `.omx/ultragoal-archive/ultragoal-20260605T000818Z-stale-roadmap-closure/goals.json` contains 102 items with 1 in_progress and 101 pending.
- Many of those 102 items are roadmap statements, acceptance criteria, staffing metadata, and file touchpoints, not 102 independent shippable features.
- Recent verified work already completed launch-ready slices for UI clarity, runtime policy, and actionable-loop resumption/dispatch.
- Team runtime skill is available through `omx team`, but this Codex session is currently outside tmux (`TMUX` empty), so team launch must be verified with real shell evidence.

Constraints
- Deadline: before 2026-06-05 15:00 Asia/Shanghai.
- No false claim that all 102 are complete unless real evidence proves it.
- No new dependencies.
- Preserve local-first, owner-controlled behavior.
- Must use Ralph persistence and Team when runtime allows.

Unknowns / open questions
- Whether `omx team` can launch successfully from this outside-tmux shell/runtime on Windows in the remaining time.
- Which subset of the 102 backlog is truly implementable vs descriptive/derived roadmap text.
- How much verified implementation can be added before the deadline.

Likely codebase touchpoints
- engine/ohmyproduct/ipc.py
- engine/ohmyproduct/db/*
- engine/ohmyproduct/observe/*
- engine/ohmyproduct/verify/*
- ui/src/components/*
- ui/src/ipc.ts
- src-tauri/src/lib.rs
- docs/design.md
- .omx/ultragoal-archive/ultragoal-20260605T000818Z-stale-roadmap-closure/goals.json
