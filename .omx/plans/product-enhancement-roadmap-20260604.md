# Product Enhancement & Improvement Roadmap — oh-my-product

Date: 2026-06-04
Scope: Product capability enhancement roadmap for turning the current repo from a usable local analysis loop into a true product self-improvement operating system.
Source basis: `Readme.md`, `roadmap.md`, `docs/design.md`, `docs/p0-real-usable-loop-review-2026-06-04.md`, `ui/src/*`, `engine/ohmyproduct/*`.

## 1. Requirements Summary

### Product north star
`oh-my-product` should evolve from a local one-shot analysis/strategy compiler into a durable, trustworthy product nervous system that:
- continuously observes repo + runtime + UI reality
- identifies the highest-value product pain
- compiles that pain into an executable improvement path
- routes the work to humans or external code agents
- verifies whether the product was actually improved
- learns from owner feedback and historical outcomes

### What the current repo already proves
- local-first Tauri + Python engine structure exists
- repo/project open, loop run, loop detail, strategy listing/compile, verification, memory timeline, and owner feedback recording all exist through IPC
- UI already exposes primary pain, strategy compilation, run details, evidence traceability, diagnostics, and project overview surfaces
- fallback strategy flow exists when no final pain is confidently promoted

### What is still missing at product level
1. Continuous background observation and trigger policy
2. Real dispatch/collaboration loop to GitHub / PR / external code-agent workflows
3. Journey-level runtime understanding instead of mostly screenshot/checklist-level observation
4. Stronger owner-learning and decision personalization
5. A closed execution-to-verification-to-memory loop with low-friction reminders and follow-up

## 2. Roadmap Principles

1. Close the core loop before adding breadth.
2. Prefer product trustworthiness over cleverness.
3. Every recommendation must remain evidence-traceable.
4. Owner control stays explicit for external/destructive actions.
5. New capabilities should reuse the existing local-first engine + IPC + memory architecture.

## 3. Decision Drivers

1. Increase real-world usefulness frequency, not just analysis sophistication.
2. Reduce the gap between "found a pain" and "product actually improved".
3. Preserve local-first, auditable, owner-controlled behavior.

## 4. Viable Options

### Option A — Analysis-first expansion
Add richer Desire/Pain/Feedback reasoning and more UI pages first.
- Pros: fastest visible progress; low architectural risk
- Cons: increases intelligence theater without fixing action-loop weakness

### Option B — Execution-loop first
Invest first in dispatch, follow-up, notifications, verification, and owner workflow.
- Pros: highest practical utility gain; converts advice into outcomes
- Cons: needs more integration work and careful permission design

### Option C — Continuous nervous-system path (recommended)
Stage the roadmap so the first releases harden the execution loop, then deepen runtime understanding and owner learning.
- Pros: maximizes usefulness while preserving long-term vision
- Cons: requires disciplined sequencing and stronger verification

## 5. ADR

### Decision
Choose Option C: build the product into a continuous local product operating system in four phases.

### Drivers
- Current repo already has enough loop primitives to justify action-loop hardening.
- The biggest product gap is not missing analysis widgets; it is missing durable execution and learning closure.
- The current architecture already supports staged growth through engine/UI/IPC boundaries.

### Alternatives considered
- Analysis-first expansion
- Dispatch-first without continuous observation

### Why chosen
This path creates the largest practical improvement per unit effort while staying aligned with the existing north star.

### Consequences
- Roadmap work should prioritize orchestration, reminders, dispatch, and verification integrations before broad visual redesign.
- Runtime observation must evolve from page snapshots to flow-level checks.
- Memory must evolve from event ledger into reusable decision intelligence.

### Follow-ups
- Create execution slices per phase
- Use Team for parallel lanes once the first phase is approved
- Keep verification as a first-class lane, not a final afterthought

## 6. Enhancement Roadmap

## Phase 1 — Actionable Loop Completion (P0 / highest leverage)

### Goal
Make the current recommendation loop truly actionable and repeatedly usable.

### Deliverables
1. Unified recommendation lifecycle state model
   - align `pain`, `strategy`, `improvement`, `verification`, and `owner_feedback` surfaces into one owner-readable state machine
2. Real dispatch adapters
   - GitHub issue draft / task handoff
   - external code-agent prompt export and dispatch-ready payloads
   - audit log surfaced clearly in UI
3. Reminder + follow-up loop
   - notify owner when a run is blocked, stale, verified, or awaiting action
   - surface pending improvements and unverified outcomes
4. Owner action completion
   - ensure the full intended owner action set is implemented end-to-end where appropriate

### Likely touchpoints
- `engine/ohmyproduct/ipc.py`
- `engine/ohmyproduct/adapter/*`
- `engine/ohmyproduct/db/*`
- `ui/src/components/PrimaryView.tsx`
- `ui/src/components/OperationsConsolePage.tsx`
- `ui/src/components/RunDetailsPage.tsx`
- `ui/src/ipc.ts`

### Acceptance criteria
- A compiled strategy can be dispatched through at least one real external target beyond local brief viewing.
- Pending/blocked/awaiting-owner states are visibly surfaced in UI and memory.
- Owner can see what needs action now, what was dispatched, and what is awaiting verification.
- A dispatched improvement can be traced back to pain, strategy, evidence, and verification state.

## Phase 2 — Continuous Observation & Triggering (P1)

### Goal
Stop depending on mostly manual loop runs.

### Deliverables
1. Trigger policies
   - startup scan
   - scheduled scan
   - repo-diff / recent-change-triggered scan
2. Safe background run scheduler
3. stale-pain / stale-improvement reminders
4. lightweight per-project policies for allowed auto-actions and blocked paths

### Likely touchpoints
- `engine/ohmyproduct/ipc.py`
- `engine/ohmyproduct/settings.py`
- `engine/ohmyproduct/db/*`
- `src-tauri/src/lib.rs`
- `ui/src/components/SettingsPage.tsx`

### Acceptance criteria
- At least one project can auto-run the loop on a defined trigger without manual button press.
- Background-triggered runs are visible in history with cause metadata.
- Owner can disable or constrain automatic behavior per project.

## Phase 3 — Flow-Level Runtime Understanding (P1-P2)

### Goal
Upgrade from screenshot-based UI understanding to user-path understanding.

### Deliverables
1. path-based observation specs
   - first-run path
   - primary CTA path
   - empty-state recovery path
   - mobile path
2. richer Playwright journey capture
3. structured flow breakage evidence
4. better vision synthesis grounded in task completion, not just page aesthetics

### Likely touchpoints
- `engine/ohmyproduct/observe/browser.py`
- `engine/ohmyproduct/observe/vision.py`
- `engine/ohmyproduct/observe/models.py`
- `engine/ohmyproduct/verify/signals.py`
- `docs/design.md`

### Acceptance criteria
- The engine can record and report failure points in at least one multi-step user journey.
- Pain selection can cite runtime evidence that references path-level failure, not only static screenshot judgment.
- Verification can re-run at least one target path after an improvement.

## Phase 4 — Product Memory Intelligence & Personalization (P2)

### Goal
Make the system increasingly aligned with the owner and the product's evolution history.

### Deliverables
1. owner preference model
   - what kinds of pains the owner accepts/ignores
   - weighting by growth/stability/usability priorities
2. recurring-pain intelligence
3. recommendation de-duplication and better historical calibration
4. strategy ranking that uses real historical win-rate and owner preference signals

### Likely touchpoints
- `engine/ohmyproduct/db/*`
- `engine/ohmyproduct/reason/*`
- `engine/ohmyproduct/memory/*` (or equivalent memory modules)
- `ui/src/components/HistoryDrawer.tsx`
- `ui/src/components/OverviewPage.tsx`

### Acceptance criteria
- Similar ignored/healed pains influence future ranking deterministically.
- UI can explain why a current recommendation is prioritized using history, not only current evidence.
- Recommendation quality measurably improves across repeated runs on the same project.

## 7. Cross-cutting Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Over-expanding analysis without closing execution loop | high | enforce phase order; do not prioritize cosmetic analysis breadth over dispatch/verification closure |
| Background automation feels unsafe | high | explicit project policy, dry-run defaults, owner-visible audit trail |
| Runtime observation becomes flaky | medium | path specs, bounded retries, graceful degraded evidence states |
| Memory becomes noisy instead of useful | medium | scope discipline, dedupe rules, evidence-linked writes only |
| Dispatch integrations add brittle external dependencies | medium | start with drafts/dry-run modes and one real target first |

## 8. Verification Strategy

### Unit
- IPC contract additions
- state transition rules
- dispatch payload shaping
- memory prioritization/ranking logic

### Integration
- project -> run -> strategy -> dispatch -> verify -> memory roundtrip
- blocked/awaiting-owner reminder scenarios
- trigger policy persistence and execution

### E2E
- Tauri GUI smoke around primary owner workflow
- at least one real journey observation + re-verification path

### Observability
- memory timeline reflects new lifecycle events
- audit logs remain traceable
- run detail explains trigger source and follow-up state

## 9. Recommended Execution Slices

### Slice A
Dispatch-ready strategy lifecycle

### Slice B
Background trigger + reminder framework

### Slice C
Path-based runtime observation MVP

### Slice D
Historical ranking/personalization layer

## 10. Follow-up Staffing Guidance

Available-agent-types roster for execution:
- `executor` — feature implementation
- `architect` — contracts / boundaries / sequencing review
- `debugger` — root-cause and flaky runtime behavior
- `test-engineer` — regression, contract, e2e coverage
- `verifier` — completion evidence and exit gate
- `researcher` — official docs / integration evidence when needed

Recommended Team staffing for Phase 1:
- 2 × `executor`
  - lane 1: engine/IPC/DB lifecycle + dispatch
  - lane 2: UI/owner workflow surfaces
- 1 × `test-engineer`
  - contract tests, integration coverage, verification-path updates
- 1 × `verifier`
  - run evidence, regression check, merge-readiness

Suggested reasoning levels by lane:
- executor lanes: medium
- test-engineer: medium
- verifier: high
- architect/researcher on-demand: high

## 11. OMX Launch Hints

### Planning / durable goal handoff
Recommended default durable follow-up:
```bash
omx ultragoal create "Deliver Phase 1 of the oh-my-product enhancement roadmap: actionable loop completion, dispatch-ready strategy lifecycle, reminder/follow-up loop, and owner-facing state closure."
```

### Team parallel implementation (from OMX CLI tmux runtime)
Canonical launch shape:
```bash
omx team 4:executor "Implement Phase 1 of the oh-my-product product enhancement roadmap: close the actionable loop with dispatch-ready strategy lifecycle, reminder/follow-up states, owner action completion, and verification traceability. Keep one worker focused on tests/verification evidence."
```

### Team verification path
Before shutdown, the team must prove:
- pending tasks = 0
- in-progress tasks = 0
- failing lanes either resolved or explicitly reported
- tests/verification evidence collected
- owner-facing state flow demonstrably coherent

Then:
```bash
omx team status <team-name> --json
omx team shutdown <team-name>
```

## 12. Stop Condition

This roadmap is complete when Phase 1 is approved for execution and can be split into parallel slices without re-deriving product intent.
