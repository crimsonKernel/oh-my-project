# oh-my-product · Design Document

Version: v0.3
Status: active product-direction rewrite
Source of truth for: product framing, architecture intent, terminology bridge, planning constraints

---

## 0. Product Definition

`oh-my-product` is a **local-first roadmap agent**.

It reads a codebase, observes the running product, remembers historical context, and recommends the **single most valuable roadmap item to tackle next**.

That roadmap item may be:

- a new feature direction
- a missing capability
- a severe functional or UX defect that must be fixed first
- a structural reshape needed for the next stage of growth

The product is **not**:

- a generic PM system
- a bug tracker
- a code review tool
- an autonomous coding agent

Its role is to answer:

> **What should this product do next?**

Core loop:

```text
Observe -> Analyze -> Rank -> Compile -> Review/Dispatch -> Verify -> Remember
```

---

## 1. Product Language vs Internal Language

The repository currently contains legacy internal terminology inherited from an earlier “pain-first” model.

### Product-facing language

Use these terms in docs, UX, and positioning:

- roadmap item
- recommendation
- next move
- next capability
- roadmap direction
- product opportunity

### Legacy internal language

The current engine and schemas still contain terms such as:

- `pain`
- `final_pain`
- `PainArtifact`

These should be treated as **implementation-era field names**, not the product’s public identity.

### Terminology bridge

Until a full code/schema migration happens, use this mental mapping:

| Internal term | Product meaning |
|---|---|
| `pain` | candidate roadmap item, often repair-weighted |
| `final_pain` | selected next roadmap item |
| `PainArtifact` | validated recommendation artifact |
| `pain status` | lifecycle state of a selected recommendation |

Rule:

> Prefer roadmap-centric language everywhere user-facing; tolerate pain-centric naming only inside backward-compatible implementation surfaces.

---

## 2. Core Object: Roadmap Item

The product’s real object model should converge on `RoadmapItem`.

### Recommended item types

- `expand` — new feature or scenario expansion
- `complete` — critical capability completion
- `repair` — severe defect or blocking experience fix
- `reshape` — structural or experience rework

Why this matters:

- it prevents the product from collapsing into a bug-fix assistant
- it preserves the ability to surface severe blockers
- it unifies planning under one ranking system

The system should not ask:

> “What hurts most?”

It should ask:

> “What single roadmap item best advances the product now?”

---

## 3. Product Boundary

### Upstream signals

The roadmap agent may consume:

- repository structure
- docs and README
- package scripts and config
- recent diffs
- runtime signals
- screenshots and UI observations
- owner goal input
- historical recommendations
- verification results

### Downstream actions

The roadmap agent may output:

- a recommendation
- a ranked candidate set
- a compiled implementation brief
- a task for a coding agent
- a GitHub issue / dispatch payload

### What it must not become

- a noisy analytics dashboard
- a pure issue inbox
- a replay debugger
- a general-purpose coding shell

The value is not more data.
The value is a stronger decision.

---

## 4. Architecture Intent

```text
+-----------------------------------------------+
| Tauri Shell  (Rust + React + TS + Vite)       |
| - desktop windows                             |
| - local UX surfaces                           |
| - IPC bridge                                  |
+-----------------------+-----------------------+
                        | JSON-RPC over stdio
+-----------------------v-----------------------+
| Python Local Engine                           |
| +-- ingest      project understanding         |
| +-- observe     runtime / UI observation      |
| +-- memory      long-term context             |
| +-- reason      desire / validation / feedback|
| +-- arbiter     ranking + next-move decision  |
| +-- compile     proposal / task generation    |
| +-- verify      result verification           |
| +-- adapter     external dispatch             |
+-----------------------------------------------+
```

Boundary:

- Tauri owns presentation and desktop-native behavior
- Python owns product intelligence and decision logic
- CLI/TUI should reuse the same engine

---

## 5. Reasoning Model

The existing Desire / Pain / Feedback structure is still useful, but it should be reinterpreted through a roadmap lens.

### Desire

Purpose:
- understand what the product wants to become
- infer target users, missing capabilities, and evolution paths

### Validation layer

Purpose:
- test whether a candidate direction is real, timely, and valuable
- compare opportunities and severe blockers in one frame

This layer may still use legacy `pain` structures internally, but the product meaning is:

> validated roadmap candidate

### Feedback

Purpose:
- learn from owner actions and prior outcomes
- prevent repetitive or stale recommendations
- raise or lower confidence based on what happened before

### Arbiter

Purpose:
- select one next roadmap item from a mixed candidate set
- compare expand vs complete vs repair vs reshape

---

## 6. Ranking Principle

The system should rank candidates according to product advancement, not just defect severity.

A strong candidate may win because it:

- unlocks a missing core capability
- removes a severe blocker on the main path
- opens a strategic new use case
- makes the product coherent enough for the next phase

The arbiter should always answer:

> If only one item can be advanced next, which one most improves the product’s next stage?

---

## 7. Owner Experience

The primary surface should center on:

- **Next roadmap item**
- item type
- why now
- evidence
- expected product impact
- proposal / implementation brief
- competing alternatives

The UX should feel like:

- a calm product planning console
- a desktop-native decision workspace
- something validated in the real Tauri desktop app when visual quality matters

It should not feel like:

- a web analytics board
- a backlog manager
- a bug triage inbox

---

## 8. Documentation Direction

All high-level docs should progressively align with:

- roadmap agent
- roadmap item
- recommendation
- next move
- planning intelligence

Avoid overusing:

- pain
- heal
- fix-first framing
- “self-improvement system” as the primary identity label

Those words can still exist inside legacy implementation details, but they should not define the product.

---

## 9. Near-Term Documentation / Product Tasks

1. Replace bug-centric external positioning with roadmap-agent positioning
2. Align README, roadmap, and design docs around roadmap item language
3. Keep internal schema compatibility until product language is stable
4. Later, migrate internal contracts from `pain` to `roadmap_item` if code churn is justified

---

## 10. North Star

`oh-my-product` should become the product’s **local roadmap intelligence layer**.

It should sit above raw feedback, raw runtime signals, and raw repository evidence, and turn them into one trustworthy answer:

> **This is the next product move worth making.**
