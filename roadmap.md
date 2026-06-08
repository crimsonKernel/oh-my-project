# oh-my-product Technical Roadmap

## Product Goal

`oh-my-product` is a **roadmap agent**.

It reads the codebase, observes the running product, understands product goals and historical context, and keeps producing one answer:

> **What is the single roadmap item most worth advancing next?**

That roadmap item may be:

- a new feature direction
- a critical capability completion
- a severe issue that must be repaired first
- a structural reshape required for the next stage of growth

The product is not a generic PM system, not a bug-only tool, and not an autonomous coding agent.
Its role is to make the **next roadmap judgment**.

Core loop:

```text
Observe -> Analyze -> Rank -> Compile -> Review/Dispatch -> Verify -> Remember
```

---

## 0. Unified Object: Roadmap Item

The external product should revolve around a unified `RoadmapItem`.

Recommended categories:

- `expand` — new feature expansion
- `complete` — critical capability completion
- `repair` — severe issue repair
- `reshape` — structural or experience rework

The goal is not to split “new feature” and “fix”. The goal is to answer:

> **Which roadmap item is most worth doing now?**

---

## 1. Project Ingestion

Goal: build a reliable snapshot of the current product and repository.

Inputs:

- local project directory or GitHub repository
- README / docs / config / scripts
- source tree and key files
- recent commit diff
- user-provided product goal
- historical memory and owner feedback

Responsibilities:

- build a structured project snapshot
- summarize important files instead of sending entire repositories to models
- support incremental scan after the first full scan
- preserve source references for later evidence

Output:

- product snapshot
- file tree summary
- key file summaries
- recent change summary

---

## 2. Runtime and Vision Observation

Goal: understand the product as an operator and end user would experience it.

Inputs:

- local running app or deployed URL
- key routes / flows / windows
- screenshots
- DOM / accessibility information
- console and network signals

Responsibilities:

- visit or launch the product when possible
- capture screenshots and runtime signals
- judge clarity, flow completeness, and blocking defects
- detect severe issues that should compete with roadmap expansions

Output:

- UI observation summary
- runtime evidence
- severe usability blockers
- product clarity findings

---

## 3. Product Memory

Goal: preserve long-term product context so roadmap judgment does not restart from zero.

Memory stores:

- product identity and goal
- project structure summary
- core user paths
- historical recommendations
- accepted / rejected / ignored roadmap items
- owner feedback
- verification outcomes
- recurring patterns

Responsibilities:

- build memory from the initial scan
- update memory after diffs, owner feedback, and verification
- track whether a recommendation was adopted, deferred, superseded, invalidated, or completed
- support correction when the system misunderstands the product

Output:

- current long-term product state
- historical planning context
- evidence for future ranking decisions

---

## 4. Roadmap Reasoning Loop

Goal: use structured reasoning to produce one trustworthy roadmap recommendation.

The system should not act like a generic report generator.
It should act like a product planning loop over shared product state.

### Desire Agent

Role: infer what the product is trying to become.

Responsibilities:

- interpret product goal
- infer target users and core use cases
- identify missing capabilities
- generate candidate evolution directions

Output:

- product goal interpretation
- missing capabilities
- candidate roadmap directions
- aspirational directions

### Priority / Problem Validation Agent

Role: validate candidate directions against current evidence.

Responsibilities:

- test whether a candidate is real and worth doing now
- compare growth opportunities against blocking defects
- determine whether the candidate is:
  - expansion
  - completion
  - repair
  - reshape
- estimate consequence of inaction

Output:

- validated roadmap candidates
- evidence and confidence
- consequence
- type classification

### Feedback Agent

Role: calibrate recommendations using history and owner response.

Responsibilities:

- check whether similar recommendations were already handled
- prevent repetitive low-value suggestions
- adjust priority based on historical outcomes
- decide whether the current item is ready to compile

Output:

- loop decision
- historical calibration
- readiness for compilation

Loop pattern:

```text
Desire proposes
Validation narrows
Feedback calibrates
Arbiter ranks
One roadmap item survives
```

---

## 5. Ranking and Arbitration

Goal: choose the single best next roadmap item.

The arbiter should compare candidates across types, not just within one type.

Examples:

- a new collaboration feature
- a missing onboarding capability
- a broken strategy flow blocking core value
- a structural UI refactor required for future evolution

The winning item should be the one that best improves the product’s next stage, not simply the noisiest defect.

Output:

- one next roadmap item
- confidence
- item type
- rationale summary
- competing candidates

---

## 6. Task Compiler

Goal: convert the chosen roadmap item into an actionable proposal.

Inputs:

- selected roadmap item
- evidence
- project context
- owner constraints
- target code-agent or execution target

Responsibilities:

- generate a clear title
- explain why this item matters now
- define expected scope
- define non-goals
- produce an executable prompt / brief
- provide acceptance criteria and verification plan

Output:

- roadmap proposal
- implementation brief
- scope
- non-goals
- acceptance criteria
- verification plan

---

## 7. Execution Adapter

Goal: connect the roadmap proposal to humans or external execution tools.

Initial mode:

- proposal generation only
- owner reviews, edits, and dispatches

Later modes:

- create GitHub issue
- create implementation brief / PR draft
- invoke external coding agent
- create branch
- follow external execution status

Responsibilities:

- keep human approval by default
- record all external actions
- avoid uncontrolled autonomous execution

---

## 8. Verification Runner

Goal: decide whether the chosen roadmap item actually moved the product forward.

Verification signals:

- relevant files changed
- missing flow / capability now exists
- build / test / lint pass when available
- product flow is reachable
- screenshots show visible improvement
- acceptance criteria are satisfied

Responsibilities:

- re-run relevant checks
- compare before and after product state
- mark the roadmap item as:
  - completed
  - partially completed
  - unchanged
  - failed
  - invalid
- feed result back into memory

---

## 9. Owner Interface

Goal: make the next roadmap decision clear, calm, and actionable.

Core display should revolve around:

- next roadmap item
- why now
- evidence
- item type
- expected product impact
- proposal / prompt
- acceptance criteria
- verification status
- history

Owner actions:

- approve
- edit
- dispatch
- defer
- ignore
- mark done
- correct misunderstanding

The interface should feel like a **local product planning console**, not a generic dashboard.

---

## 10. Local-First Desktop Technical Stack

Architecture:

```text
Local Product Engine
  -> Desktop UI
  -> CLI
  -> TUI
```

Chosen stack:

- Tauri desktop shell
- Python local engine
- SQLite local persistence
- React + TypeScript renderer

Why this stack:

- Tauri is lighter and more desktop-native than Electron
- Python is strong for model orchestration, Playwright, file analysis, and iteration speed
- SQLite keeps the product local-first and inspectable
- a shared engine allows desktop + CLI + future TUI without duplicating logic

---

## 11. Implementation Order

1. Desktop shell and local workspace
2. Project ingestion
3. Product memory
4. Roadmap reasoning loop
5. Runtime and vision observation
6. Ranking / arbiter model
7. Task compiler
8. Owner interface
9. Verification runner
10. Execution adapter

---

## Technical North Star

`oh-my-product` should become the product’s **roadmap intelligence layer**.

It should observe the codebase and UI, understand the product’s current stage, compare opportunities and critical blockers in one ranking system, recommend the strongest next roadmap item, compile it into an executable proposal, verify the result, and remember the outcome for the next cycle.
