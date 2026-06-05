# oh-my-product · Design Document

Version: v0.2
Status: Reviewable, no implementation yet
Source of truth for: architecture, contracts, decision lockfile, acceptance criteria

---

## 0. Product Goal Recap

`oh-my-product` is a local-first product self-improvement system. It reads a codebase, observes the running UI, remembers historical product state, identifies the highest-impact product pain, and compiles that pain into an executable task for a third-party code agent.

Core loop:

```
Observe -> Analyze -> Compile -> Execute/Review -> Verify -> Remember
```

It is not a project manager, not a code review tool, not an autonomous coding agent.

---

## 1. Decision Lockfile

The architecture below is the consequence of these locked decisions. Any change must be a new versioned design document with a changelog.

### 1.1 Architectural Hard Constraints

| ID | Decision | Value |
|----|----------|-------|
| D1 | Three agents run on heterogeneous models from day one | Yes |
| D2 | Second-pass review default | On |
| D3 | Pain agent reads `outcome_history` | Forbidden |
| D4 | Aspirational channel ships in v1 | Yes |
| D5 | Arbiter form | Pure rules, no LLM |

### 1.2 Operational Defaults (locked)

| ID | Topic | Locked Value |
|----|-------|--------------|
| E1 | LLM API failure handling | Never auto-switch provider; exponential retry then alert owner |
| E2 | Aspiration promotion threshold | snapshot delta >= 15% (changed-file ratio) |
| E3 | Arbiter max rounds per loop run | 3 |
| E4 | `memory_version` increment granularity | Every pain/feedback/verification write |
| E5 | Schema document format | OpenRPC for IPC; JSON Schema for artifacts; DBML for DB |
| E6 | Design doc location | `docs/design.md` (this file) |
| E7 | Retry schedule | `[1m, 5m, 15m, 1h, 6h]`, max attempts 5; owner can replace via settings, no per-call override |

---

## 2. Architecture Overview

```
+-----------------------------------------------+
|  Tauri Shell  (Rust + React + TS + Vite)      |
|  - windowing/notifications/tray/permissions   |
|  - IPC bridge                                 |
+-----------------------+-----------------------+
                        | JSON-RPC over stdio
+-----------------------v-----------------------+
|  Python Local Engine (sidecar)                |
|  +-- ingest        repo scan / summaries      |
|  +-- observe       Playwright + OpenAI Vision |
|  +-- memory        SQLite Neural Memory       |
|  +-- reason        Desire/Pain/Feedback loop  |
|  +-- arbiter       pure-rule decision tree    |
|  +-- compile       task compiler              |
|  +-- verify        verification runner        |
|  +-- adapter       GitHub/Email/CLI dispatch  |
|                                               |
|  Persistence: SQLite at                       |
|    ~/.oh-my-product/<project_id>/db.sqlite    |
+-----------------------------------------------+
```

Boundaries:
- Tauri does presentation, approval, dispatch only.
- Python engine owns ingestion, memory, reasoning, compilation, verification.
- CLI/TUI reuse the same engine entry, no second implementation.

---

## 3. Engineering Baseline

| Concern | Choice |
|---------|--------|
| Python | 3.11+ |
| Type contracts | Pydantic v2 |
| ORM | SQLModel (SQLAlchemy 2.x) |
| Migrations | Alembic |
| CLI | Typer |
| Local repo | GitPython |
| Remote repo | gh REST + PyGithub (M9) |
| Browser automation | Playwright (chromium) |
| LLM | OpenAI Responses + Vision; LiteLLM-style adapter for fanout |
| Tests | pytest + pytest-asyncio + Playwright fixtures |
| Frontend | React 18 + TypeScript + Vite + Tailwind |
| Desktop shell | Tauri v2.x |
| Packaging | Tauri bundler + PyInstaller (sidecar) |
| Logging | structlog with file rotation |
| Settings | pydantic-settings + per-user `config.toml` |
| Secret storage | OS keychain via `keyring` |
| Cross-platform paths | `platformdirs` |

---

## 4. Modules and Milestones

Order follows roadmap section 10.

### M1 Desktop Shell + Engine Handshake
- Tauri app skeleton (React + TS + Vite).
- Python sidecar `ohmyproduct-engine` with Typer entry.
- IPC over stdio JSON-RPC.
- Workspace layout: `~/.oh-my-product/<project_id>/{db.sqlite, screenshots/, logs/}`.
- UI must reach engine within 3 s of startup.

### M2 Project Ingestion
- Local directory picker; remote GitHub deferred to M9-adjacent.
- Full first scan + incremental scan based on mtime + content hash.
- Summary tiering: small files in full, large files chunked then summarised.
- Output: `ProjectSnapshot` with file tree, key file summaries, recent change summary, `source_ref` pointers for every claim.

### M3 Neural Memory (self-built, not the MCP of the same name)
- SQLite schema described in section 8.
- Pain status state machine: `open | partially_healed | healed | recurring | ignored | invalid | candidate_only`.
- Every pain, improvement, verification must reach back to evidence rows.
- `memory.recall(project_id, scope, query, version)` is the only retrieval entrypoint. Scopes are ACL-gated, see section 6.

### M4 Desire / Pain / Feedback Loop
See section 5. This is the heart of the product and the place where objectivity is enforced.

### M5 Runtime + Vision Observation
- Playwright launches the local product or visits a URL.
- Captures desktop + mobile screenshots, DOM outline, accessibility tree, console + network errors.
- OpenAI Vision returns structured `VisionFinding[]` against a fixed checklist.
- If runtime is unreachable, the loop continues with `runtime_unavailable` flag, never crashes.

### M6 Task Compiler
- Inputs: `FinalPain`, `ProjectSnapshot`, `OwnerConstraints`, `agent_target`.
- Inputs explicitly exclude any agent reasoning text.
- Output: `CompiledTask` with title, motivation, evidence refs, scope, non-goals, prompt, acceptance criteria, verification plan.
- Self-critique pass marks the prompt executable or rejects it before surfacing.

### M7 Owner Interface
- Single primary view: "the most important thing now".
- Buttons: Approve, Edit, Dispatch, Mark Fixed, Ignore, Snooze, Correct, Promote (aspiration).
- History drawer.
- Optimistic updates with engine confirmation writeback.

### M8 Verification Runner
- Triggered by owner mark-fixed, by detected commits, or by manual re-verify.
- Six signal classes weighted in order: file diff in scope, docs coverage, build, test, Playwright re-run, vision diff, acceptance.
- Verifier is blind to PainArtifact evidence (see section 5).

### M9 Execution Adapter
- Default: generate task only.
- Later: GitHub Issue/PR, email draft, CLI invocation, branch creation.
- Every external action records in `omp_audit_log`.
- High-blast-radius adapters require explicit per-action confirmation.

---

## 5. Objectivity Architecture (the M4 core)

Objectivity is the product's only defensible quality. It is enforced as code-level invariants, not as guideline.

### 5.1 Hard Principle

**Agents must not share context. They communicate only through structured artifacts with evidence pointers.**

Concretely, agents do not see each other's prompts, reasoning, free-text rationales, confidence numbers, or memory views beyond their ACL.

### 5.2 Minimum Visible Set per Agent

| Agent | Allowed Inputs | Forbidden Inputs | Output |
|-------|----------------|------------------|--------|
| Desire | project goal, `ProjectSnapshot.summary`, `memory.recall(scope=goal_history)` | pain history, verification history, owner feedback, Pain/Feedback artifacts | `DesireArtifact` |
| Pain (primary) | `DesireArtifact.candidate_needs[]` (claim list only), independently fetched repo / runtime / vision evidence, `memory.recall(scope=pain_history)` | `outcome_history`, owner feedback, goal history, Desire reasoning text, Desire confidence | `PainArtifact` |
| Pain (second pass, D2) | identical input as primary | identical forbidden set as primary; additionally must run on different provider than primary | `PainArtifact` |
| Feedback | `PainArtifact.primary_pain` field only, `memory.recall(scope=outcome_history, owner_feedback, pain_history)` | snapshot files, runtime evidence, vision evidence, Pain evidence list, Pain reasoning text | `FeedbackArtifact` |
| Arbiter (rules) | all artifacts plus `memory_version`, `agent_track_record` (read-only metadata) | n/a | `ArbiterDecision` |
| Verifier | `improvement.scope`, `improvement.acceptance_criteria`, fresh runtime/repo/vision evidence | PainArtifact, FeedbackArtifact, Compiler intermediate state | `VerificationResult` |

### 5.3 Heterogeneous Models (D1)

| Role | Default provider/model | Temperature | Posture |
|------|------------------------|-------------|---------|
| Desire | OpenAI gpt-4o (or o4-mini) | 0.5 | exploratory, allowed ambition |
| Pain primary | OpenAI gpt-4o-mini in critic mode OR Anthropic claude-sonnet-4-5 | 0.2 | falsification-first, default-disbelieve |
| Pain second-pass | The other provider not used by Pain primary | 0.2 | same posture |
| Feedback | OpenAI gpt-4o-mini OR Anthropic claude-haiku-4-5 | 0.0 | structured, history-only calibration |

`llm.client.invoke(role)` validates that no two roles in one run resolve to the same `model_id` from the same provider. Violation raises `ModelRouteError`.

### 5.4 Second Pass Policy (D2)

Trigger if any:
- `PainArtifact.confidence >= 0.9`.
- `PainArtifact.primary_pain.title` similarity to any pain healed within the last 14 days >= 0.85.
- `FeedbackArtifact.decision == drop` while `PainArtifact.confidence >= 0.7`.

Second-pass execution:
- Same `snapshot_id`, `memory_version`, `candidate_needs[]`.
- Different provider (D1).
- Cannot read primary `PainArtifact`.

Arbiter merge:
- Same `capability_id` -> accept, `confidence_eff = avg`.
- Different `capability_id` -> mark `divergent`, `confidence_eff = min - 0.2`, surface both artifacts in UI.
- Second-pass failure -> see section 7 Provider Stickiness; the run waits, never falls back.

### 5.5 Aspirational Channel (D4)

`DesireArtifact` carries two lists:
- `candidate_needs[]`: actionable now, goes to Pain.
- `aspirational_needs[]`: large-scale, cross-version directions, does NOT enter Pain.

Aspirations are stored in `omp_aspirations`. The watcher promotes an aspiration into the next round's Desire prompt when:
- snapshot delta >= 15% (E2), measured as ratio of files changed since the snapshot the aspiration was born in, OR
- owner explicitly clicks `promote_now`.

UI exposes aspirations only in the "Long-term direction" drawer, never on the primary view.

### 5.6 Arbiter Decision Tree (D5, deterministic, no LLM)

Inputs: `DesireArtifact`, `PainArtifact[1..2]`, `FeedbackArtifact`, `MemoryMeta`.
Output: `ArbiterDecision = FinalPain | NextRoundDirective | NoActionable`.

Sequence:

1. Evidence integrity check. Any artifact with invalid `evidence_refs` is rejected; that single agent retries (max 2). Other agents are not redone.
2. Required-artifact gate. If any required artifact is missing because of `awaiting_retry`/`awaiting_second_pass`, the run does not advance. Arbiter emits no decision.
3. Second-pass merge (only if D2 triggered) per section 5.4.
4. Feedback decision routing:
   - `continue` -> step 5
   - `swap` -> `NextRoundDirective` excluding current `capability_id`
   - `defer` -> `NextRoundDirective` awaiting new snapshot or owner input
   - `drop` -> if `confidence_eff >= 0.85`, force second pass (if not already done), else `NoActionable`
5. Track-record weighting: `priority_eff = base_priority * agent_track_record_weight`. Track records are kept by the engine and never shown to the agents themselves.
6. Threshold gate:
   - `< 0.5` -> `NoActionable`, persisted as `pain.status = candidate_only`.
   - `0.5..0.7` -> `FinalPain.flag = low_confidence`.
   - `>= 0.7` -> `FinalPain.flag = standard`.
7. Round budget: if a project has run 3 rounds (E3) without producing a `FinalPain`, Arbiter emits `NoActionable` with reason `round_budget_exhausted` and writes a memory note for the next loop.

The Arbiter must be deterministic: same inputs produce identical outputs and identical `trace`. This is enforced by a 100-iteration replay test.

### 5.7 Runtime Objectivity Guards

| Guard | Trigger | Failure mode |
|-------|---------|--------------|
| Memory ACL | `memory.recall` entry | `ContextLeakError`, `agent_invocations.status=denied` |
| Heterogeneous model check | `llm.client.invoke` | `ModelRouteError`, run failed |
| Schema scrubber | artifact serialization | unknown fields stripped, audit recorded |
| Evidence pointer check | Arbiter ingress | retry that single agent (max 2) |
| Second-pass divergence | Arbiter section 5.4 | `confidence_eff` forced down |
| Determinism check | CI suite | 100-run replay must be byte-identical |
| Prompt static check | CI lint | Pain prompt template forbids any Desire free-text fields |

### 5.8 Anti-Echo Chamber

Despite isolation, all three agents could share the same model family bias. Mitigations:
- D1 heterogeneous routing.
- D2 second-pass on a different provider.
- LiteLLM adapter so providers can be swapped per role without code change.
- Agents never see their own historical hit rate.

---

## 6. Memory ACL

```
ACL = {
  Desire:   { allow: [goal_history, snapshot_files],
              deny:  [pain_history, outcome_history, owner_feedback, runtime_evidence, vision_evidence] },
  Pain:     { allow: [pain_history, snapshot_files, runtime_evidence, vision_evidence],
              deny:  [outcome_history, owner_feedback, goal_history] },
  Feedback: { allow: [pain_history, outcome_history, owner_feedback],
              deny:  [snapshot_files, runtime_evidence, vision_evidence] },
  Arbiter:  { allow: [* readonly metadata only] },
  Verifier: { allow: [improvement_scope, acceptance_criteria, runtime_evidence],
              deny:  [pain_history, pain_evidence, feedback_history] }
}
```

Enforcement points:
- `memory.recall(agent_id, scope, ...)` rejects unauthorized scopes at the kernel boundary.
- `omp_agent_invocations.requested_scopes` records every recall for audit.
- CI fuzz exercises the full agent x scope cartesian product.

D3 implication: Pain has no awareness of whether a similar pain was previously healed or ignored. It must judge solely from current evidence.

---

## 7. Failure Handling: Provider Stickiness

Locked under E1. Applies to every LLM call, not just second pass.

### 7.1 Principle

Each agent role is bound to a configured provider. The runtime never auto-switches providers on failure. Switching is an explicit owner action via settings.

Rationale: silent provider fallback would defeat D1 heterogeneity, defeat D2 second pass, and hide real outages from the owner.

### 7.2 Failure Classification

| Class | Examples | Behavior |
|-------|----------|----------|
| transient | 429, 5xx, network timeout | retry with backoff (E7), same provider |
| route | missing/invalid/expired API key, model id gone, billing out | immediate `blocked`, no retry, owner alert |
| contract | invalid JSON, schema violation | up to 2 schema-retries within the same run, then `blocked` |
| policy | provider safety refusal, content moderation refusal | immediate `blocked`, no retry |
| second-pass | any of the above for the second-pass invocation | run stays in `awaiting_second_pass`, primary verdict held, never published until success |

### 7.3 Retry Schedule (E7)

```
schedule       = [1m, 5m, 15m, 1h, 6h]
max_attempts   = 5
constraints:
  - same provider, same model_id, same input_hash on every attempt
  - results recorded in omp_retry_queue.attempts
  - exhaustion sets status = needs_owner; desktop notification fires
```

Owner-only actions (UI):
- Retry now: advance `next_attempt_at` to now.
- Reset and rerun: clear retry counter, restart the run from the same snapshot.
- Switch provider for this role: opens settings, displays explicit warning that this changes objectivity configuration.
- Cancel run: terminates run with `cancelled_by_owner`.

### 7.4 Loop Run State Machine

```
running
  +-> success
  +-> next_round
  +-> no_actionable
  +-> awaiting_retry
  |     +-> running (retry success) | blocked (exhausted)
  +-> awaiting_second_pass
  |     +-> running | blocked
  +-> blocked
  |     +-> running (after owner action) | cancelled
  +-> cancelled
```

Invariant: `FinalPain` is only emitted from state `running` reaching Arbiter step 6. Any pause state freezes Arbiter.

---

## 8. SQLite Schema

Authoritative DBML lives at `docs/db.dbml`. Below is the prose version for reviewers.

Tables (all prefixed `omp_`):

- `projects`: identity. id, name, root_path, repo_url, goal, timestamps.
- `snapshots`: scan record. id, project_id, taken_at, file_tree_hash, mode, stats_json.
- `file_summaries`: per-file summary with `ref_start`/`ref_end` and content hash.
- `loop_runs`: a single reasoning round. snapshot_id, memory_version, state, arbiter_outcome, final_pain_id.
- `agent_invocations`: every LLM invocation. agent_id, model_id, provider, input_hash, output_artifact_id, requested_scopes, status (`ok|denied|timeout|transient_failed|route_failed|contract_failed|policy_failed|superseded`).
- `artifacts`: serialized agent output. payload_json, evidence_refs.
- `pains`: pain ledger. status (`open|healed|partially_healed|recurring|ignored|invalid|candidate_only`), confidence, flags_json, source_run_id.
- `pain_evidence`: typed evidence rows (`repo|runtime|vision|memory`).
- `aspirations`: parked long-term directions. status (`parked|promoted|dropped`).
- `improvements`: compiled tasks. agent_target, prompt, scope_json, non_goals_json, acceptance_json, status.
- `verifications`: per-improvement results. signals_json, result.
- `owner_feedback`: owner actions. target_kind, target_id, action.
- `audit_log`: any externally visible event.
- `retry_queue`: see section 7. failure_kind, attempts, next_attempt_at, status.
- `schema_meta`: `schema_version`, `memory_version` rows.

`memory_version` (E4) increments on every successful write to `pains`, `owner_feedback`, `verifications`. `loop_runs.memory_version` snapshots the value at the start of the round.

Indices:
- `snapshots(project_id, taken_at DESC)`
- `file_summaries(snapshot_id, path)`
- `agent_invocations(run_id, agent_id)`
- `pains(project_id, status)`
- `retry_queue(status, next_attempt_at)`

Cascade deletes:
- Deleting a project cascades to all child rows.
- Deleting a snapshot cascades to its file_summaries only.

---

## 9. IPC Contract

Authoritative OpenRPC document at `docs/ipc.openrpc.json`. Summary below.

Transport: JSON-RPC over Tauri sidecar stdio.

Envelope:

```
Request  : { id, method, params, agent_id?, request_at }
Response : { id, result | error: { code, message, data } }
```

Methods (first release):

| Method | Purpose |
|--------|---------|
| `engine.ping` | health check |
| `engine.doctor` | environment + provider routes status |
| `project.open` | open or create project |
| `project.list` | list known projects |
| `snapshot.scan` | full or incremental scan |
| `snapshot.get` | load snapshot |
| `loop.run` | start a reasoning round |
| `loop.status` | current state and reason |
| `loop.retry` | owner forces immediate retry of paused run |
| `loop.cancel` | terminate paused run |
| `loop.reset` | clear retry counters and rerun the same snapshot |
| `pain.list` | list pains by project + status filter |
| `pain.detail` | pain plus evidence chain plus history |
| `aspiration.list` | list aspirations |
| `aspiration.promote` | owner promotes an aspiration |
| `task.compile` | compile a final pain into a CompiledTask |
| `task.dispatch` | dispatch with optional dry_run |
| `verify.run` | trigger verification |
| `feedback.record` | owner action on any target |
| `audit.tail` | tail audit log |
| `retry.queue` | inspect pending retries |
| `notification.history` | tail desktop notifications |

Custom error codes:

| Code | Name |
|------|------|
| -32001 | ContextLeakError |
| -32002 | EvidenceIntegrityError |
| -32003 | EngineNotReady |
| -32010 | ModelRouteError |
| -32011 | SecondPassUnavailable |
| -32020 | PolicyDenied |
| -32030 | RetryScheduled |
| -32031 | RetryExhausted |
| -32032 | RouteUnavailable |
| -32033 | ContractInvalid |
| -32034 | PolicyRefused |

`agent_id` in the envelope is engine-internal only. The IPC layer rejects requests carrying it from the UI.

---

## 10. Pydantic Artifact Contracts

Authoritative JSON Schema at `docs/artifacts.schema.json`. Prose summary below.

Common shape:

```
EvidenceRef:
  kind: "repo" | "runtime" | "vision" | "memory" | "verification"
  uri:  str
  hash: str

Capability:
  id:   str
  name: str
```

Agent outputs:

```
DesireArtifact:
  product_target: str
  missing_caps: Capability[]
  candidate_needs: CandidateNeed[]      // -> Pain
  aspirational_needs: AspirationalNeed[]// -> aspirations table only
  generated_at: datetime

PainArtifact:
  primary_pain: PrimaryPain
  evidence_refs: PainEvidence[]
  confidence: float
  rejected_candidates: { capability_id, reason_ref }[]
  generated_at: datetime
  // No reasoning text field.

FeedbackArtifact:
  decision: "continue" | "swap" | "defer" | "drop"
  calibrated_priority: int   // 1..5
  reason_refs: EvidenceRef[] // outcome_history / owner_feedback only
  generated_at: datetime
  // Schema forbids any pain.evidence field.

ArbiterDecision:
  outcome: "final_pain" | "next_round" | "no_actionable"
  final_pain?: FinalPain
  next_round_directive?: NextRoundDirective
  flags: string[]
  trace: string[]            // rule ids hit, deterministic
```

Compiled and verified shapes:

```
CompiledTask:
  task_id, pain_id
  agent_target: "claude_code" | "cursor" | "aider" | "generic"
  title, motivation
  evidence_refs: EvidenceRef[]
  scope_paths: string[]
  non_goals: string[]
  prompt: string
  acceptance_criteria: string[]
  verification_plan: VerificationStep[]

VerificationStep:
  kind: "file_diff" | "docs_coverage" | "build" | "test" | "playwright" | "vision_diff" | "acceptance"
  spec: object
  timeout_s: int

VerificationResult:
  improvement_id
  ran_at
  signals: { kind, status, ref }[]
  result: "healed" | "partially_healed" | "unchanged" | "failed" | "invalid"
```

Hard schema invariants (contract tests):
- `FeedbackArtifact` does not contain any `pain_*` field.
- `DesireArtifact.candidate_needs[*].scope_paths` all exist in the snapshot.
- `PainArtifact.evidence_refs` is non-empty and every ref's hash matches snapshot content.
- `FinalPain.evidence_refs` is a subset of the union of primary and second-pass `PainArtifact.evidence_refs`.
- `ArbiterDecision.trace` is non-empty and refers only to declared rule ids.

---

## 11. Risk Register

| ID | Severity | Risk | Mitigation |
|----|----------|------|------------|
| R1 | High | Objectivity erosion through context leak | ACL kernel + audit + CI lint of prompt templates |
| R2 | High | Echo chamber from same model family | D1 heterogeneous routes; D2 different-provider second pass; LiteLLM adapter |
| R3 | High | Sidecar process lifecycle (zombies, slow start) | Tauri owns sidecar handle, heartbeat, splash, Job Object on Windows |
| R4 | Medium | Playwright unavailable on user machine | Doctor command, optional path; loop continues with `runtime_unavailable` |
| R5 | Medium | OpenAI cost / rate limit | per-run token budget, summary tiering, exponential backoff (section 7) |
| R6 | Medium | Compiled task not executable | self-critique, mandatory non-goals, source_ref required |
| R7 | Medium | Sandbox safety in M8 | initial subprocess + path whitelist; later container/OS sandbox |
| R8 | Medium | Cross-platform packaging and signing | matrix CI, dev signing first, EV/notarization at GA |
| R9 | Low-Med | Schema migration data loss | Alembic + automatic db backup on startup |
| R10 | Low-Med | Owner feedback ignored | Feedback Agent reads owner_feedback ACL; ignored pains gated for default 14 d |
| R11 | Low | Privacy: code leaving the box | Local-only mode toggle, explicit consent on first run, log redaction |
| R12 | Low | Confusion with external `neural-memory` MCP | Module named `ohmyproduct.memory`, documented disambiguation |
| R13 | Medium | Falsification posture collapses to nitpicking | Aspiration channel surfaces long-term direction independently |

---

## 12. Acceptance Criteria

### 12.1 Per-Milestone

M1 Desktop Shell + Engine Handshake
- [ ] `pnpm tauri dev` runs on Windows, macOS, Linux.
- [ ] UI shows engine ready within 3 s.
- [ ] Closing the app kills the sidecar within 5 s on all platforms.
- [ ] IPC schema is the OpenRPC document; ping, get_version, project.open are exercised.

M2 Project Ingestion
- [ ] First scan of >=10k-file project completes in <=5 min with default exclusions.
- [ ] Incremental scan only summarizes mtime/hash-changed files.
- [ ] `ProjectSnapshot` fields all non-null when populated.
- [ ] Each summary is clickable back to source path:line.

M3 Neural Memory
- [ ] All tables created via Alembic migration.
- [ ] `memory.recall` enforces ACL with deny tests for every disallowed scope.
- [ ] State machine for `pains.status` rejects illegal transitions.
- [ ] Evidence chain reachable from any pain, improvement, verification.

M4 Desire / Pain / Feedback
- [ ] ACL violation raises `ContextLeakError` and is recorded.
- [ ] Each round produces three independent `agent_invocations` with distinct `input_hash`.
- [ ] Pain prompt template static check forbids Desire free-text fields.
- [ ] Same snapshot run three times: Desire candidate Jaccard >= 0.7, Pain primary agreement >= 0.8, Feedback decision agreement >= 0.9.
- [ ] Second-pass divergent results downgrade to `low_confidence` and surface both artifacts in UI.

M5 Runtime + Vision
- [ ] Given `http://localhost:3000`, produces >=2 screenshots and a console error list.
- [ ] Vision returns `VisionFinding[]` with severity and screenshot ref.
- [ ] Runtime unreachable yields `runtime_unavailable` and does not crash.

M6 Task Compiler
- [ ] Compiled task contains all seven required fields.
- [ ] Self-critique pass rate >= 0.9.
- [ ] At least claude_code and generic templates ship.

M7 Owner Interface
- [ ] First paint of primary view <200 ms after IPC ready.
- [ ] All 8 owner actions trigger engine and persist to `owner_feedback`.
- [ ] History drawer lists last 50 events.

M8 Verification Runner
- [ ] Each of the six signal classes has fixtures.
- [ ] Subprocess timeouts default 5 min; stdout/stderr persisted.
- [ ] Result writes back to `pains.status` and consolidates memory.

M9 Execution Adapter
- [ ] Default dispatch is off, with explicit toggle in UI.
- [ ] Every external action writes to `audit_log`.
- [ ] Dry-run mode for GitHub issue path.

### 12.2 Cross-Cutting

- [ ] All LLM calls go through `llm.client`, mockable in tests.
- [ ] Local-only mode disables all outbound model calls (verified with network monitor fixture).
- [ ] CI matrix on three platforms runs lint + unit + minimum Playwright e2e.
- [ ] `oh-my-product doctor` checks Python, Node, Playwright, OpenAI key, disk, provider routes, and confirms `pain_second.distinct_from_pain == true`.

### 12.3 Failure Handling (E1, E7)

- [ ] Inject 429 -> run enters `awaiting_retry`, schedule [1m,5m,15m,1h,6h] obeyed.
- [ ] Inject 401 -> immediate `blocked`, desktop notification fires.
- [ ] Inject second-pass total failure -> run never publishes `FinalPain`; stays in `awaiting_second_pass` then `blocked`.
- [ ] Configure same `model_id` for primary and second-pass -> doctor red, `loop.run` rejects with `RouteUnavailable`.
- [ ] Inject invalid JSON -> at most 2 schema-retries, then `ContractInvalid` -> `blocked`.
- [ ] `loop.retry` advances `next_attempt_at` and executes within 5 s.
- [ ] `loop.cancel` cleanly stops paused runs; `retry_queue.status='cancelled'`.
- [ ] `awaiting_retry` past 30 min produces a desktop notification logged to `notification.history`.
- [ ] After cancel, `loop.reset` produces a new `run_id` reusing the same `snapshot_id`.
- [ ] CI mock provider can inject all five failure classes; one fixture per class.

### 12.4 Determinism

- [ ] Arbiter replay test: 100 iterations on identical inputs produces byte-identical decisions and traces.
- [ ] `memory_version` advances exactly once per pain, owner_feedback, or verification write.

---

## 13. Implementation Order

1. M1 Desktop shell + sidecar handshake (M2 and M3 schemas drafted in parallel).
2. M2 Project ingestion.
3. M3 Neural Memory.
4. M4 Desire / Pain / Feedback (with M5 vision developed in parallel as optional input).
5. M6 Task Compiler.
6. M7 Owner interface.
7. M8 Verification Runner.
8. M9 Execution Adapter.

---

## 14. Glossary

- **Snapshot**: Immutable record of the project state at a point in time. All evidence resolves through it.
- **Memory version**: Monotonically increasing integer that pins the memory view used by a single loop run, enabling replay.
- **Final pain**: The single pain the system asks the owner to act on this round.
- **Aspiration**: A long-term direction the system records but will not act on now (D4).
- **Provider stickiness**: The rule that a given agent role's provider is bound by config and never auto-switched (E1).
- **Track record**: Per-agent historical accuracy used by Arbiter for weighting; never visible to the agents themselves.

---

## 15. Changelog

- v0.1: initial ralplan with shared-context loop. Superseded.
- v0.2: lockfile (D1-D5, E1-E7). Objectivity hard constraints. Provider Stickiness for failure handling. Arbiter as pure rules. Aspirational channel as first-release. Schema and IPC contracts referenced as `docs/db.dbml`, `docs/ipc.openrpc.json`, `docs/artifacts.schema.json`.
