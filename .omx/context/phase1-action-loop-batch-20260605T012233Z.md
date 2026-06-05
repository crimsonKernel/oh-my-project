# phase1-action-loop-batch

Task statement
Use OMX team to quickly implement the next real Phase 1 batch after the completed runtime-policy slice. Do not claim the historical 102-item roadmap is fully complete.

Desired outcome
- Strategy dispatch has a clearer lifecycle and owner-visible audit/status surface.
- Pending / awaiting-owner / dispatched / verification-needed states are surfaced coherently.
- The main owner workflow makes it obvious what action to take next.
- Tests and build/typecheck evidence cover the new slice.

Current truth
- The stale 102-item roadmap was already closed as planning-only and must not be reported as shipped.
- A real execution slice was already completed and verified for per-project runtime settings and auto-init policy.
- Current verified files from the latest slice include engine IPC + UI settings + tests.
- We are under OMX runtime and tmux is available.

Constraints
- No new dependencies.
- Keep diffs small and reversible.
- Preserve local-first, owner-controlled behavior.
- Keep default behavior safe and traceable.
- One worker must focus on tests/verification evidence.
- Avoid broad redesign unrelated to the actionable loop.

Recommended lanes
1. engine/IPC/DB lifecycle for dispatch + follow-up state
2. owner-facing UI surfaces for current action / pending follow-up / verification-needed states
3. integration glue and payload/audit traceability
4. tests, typecheck, build, and verification evidence

Likely touchpoints
- engine/ohmyproduct/ipc.py
- engine/ohmyproduct/adapter/dispatch.py
- engine/ohmyproduct/adapter/github.py
- engine/ohmyproduct/db/models.py
- engine/tests/*
- ui/src/ipc.ts
- ui/src/App.tsx
- ui/src/components/PrimaryView.tsx
- ui/src/components/OperationsConsolePage.tsx
- ui/src/components/RunDetailsPage.tsx
- ui/src/components/SettingsPage.tsx

Stop condition
- Team tasks reach terminal state.
- New batch is integrated and verified with concrete evidence.
- Final report explicitly distinguishes completed batch vs remaining roadmap work.
