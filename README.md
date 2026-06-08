# oh-my-product

[简体中文](./README.zh-CN.md)

`oh-my-product` is a **local-first roadmap agent** for desktop products.

It reads a repository, observes the running product, remembers prior context, and keeps answering one product question:

> **If the team can only advance one roadmap item next, what should it be?**

That roadmap item can be:

- a new feature expansion
- a critical capability completion
- a severe issue repair
- a structural reshape needed for the next stage

This is **not** a generic project-management tool, bug tracker, or autonomous coding shell.
It is a product-planning system designed to decide **the next move worth making**.

---

## Positioning

Short version:

> **It does not manage a roadmap. It generates the next roadmap move.**

Longer version:

> `oh-my-product` is a local-first roadmap intelligence layer. It combines repository evidence, runtime observation, owner goals, and historical feedback to rank mixed candidate moves and compile the strongest next roadmap item into an actionable proposal.

---

## What problem it solves

Many teams do not lack data. They lack decision clarity:

- Should the next step be expansion or repair?
- Should the product close a core capability gap before chasing a new scenario?
- Which change most improves the next stage of the product?
- Which issue is severe enough to outrank feature work?

`oh-my-product` compresses those signals into one recommendation with evidence.

---

## Core loop

```text
Observe -> Analyze -> Rank -> Compile -> Review/Dispatch -> Verify -> Remember
```

- **Observe**: inspect the repository, product surface, and runtime evidence
- **Analyze**: interpret product goals, current capability, blockers, and opportunities
- **Rank**: compare mixed roadmap candidates in one frame
- **Compile**: turn the winning item into an execution brief
- **Verify**: check whether the chosen move actually improved the product
- **Remember**: feed outcomes back into long-term product memory

---

## Roadmap item model

The external product model should converge on a unified `RoadmapItem`, not a bug-only or pain-only model.

Recommended item types:

- **Expand** — new feature or scenario expansion
- **Complete** — critical capability completion
- **Repair** — severe defect or blocking experience fix
- **Reshape** — structural or experience rework

The product should answer:

> **What single roadmap item best advances the product now?**

---

## Architecture

Current stack:

- **Desktop shell**: Tauri + Rust
- **UI**: React + TypeScript + Vite
- **Local engine**: Python
- **Persistence**: SQLite

High-level shape:

```text
Desktop UI (Tauri + React)
        ↓
IPC / JSON-RPC bridge
        ↓
Python local engine
  ├─ ingest
  ├─ observe
  ├─ memory
  ├─ reason
  ├─ arbiter
  ├─ compile
  ├─ verify
  └─ adapter
```

Important product constraint:

- final validation for UX quality should happen in the **real desktop app**, not as a browser-only substitute

---

## Repository layout

```text
.
├─ ui/                # React + TypeScript desktop renderer
├─ src-tauri/         # Tauri shell, windowing, native bridge
├─ engine/            # Python roadmap engine
├─ docs/              # Design, IPC, schema, and DB references
├─ dist/              # Frontend build output
└─ roadmap.md         # Product and technical roadmap
```

Key areas:

- `ui/`: product-facing desktop experience
- `src-tauri/`: native shell, windows, sidecar lifecycle, IPC
- `engine/`: repository understanding, reasoning, ranking, compilation, verification, memory

---

## Local development

### Prerequisites

- Node.js
- Python 3.11+
- Rust / Cargo

### Install dependencies

```bash
npm install
```

### Run the desktop app

```bash
npm run dev
```

### Useful commands

```bash
npm run ui:dev
npm run ui:typecheck
npm run ui:build
npm run build
npm run tauri:smoke
```

`tauri:smoke` currently runs:

- `cargo check --manifest-path src-tauri/Cargo.toml`
- `cargo test --manifest-path src-tauri/Cargo.toml`

---

## Documentation map

- `docs/design.md` — product framing, architecture intent, terminology bridge
- `docs/ipc.openrpc.json` — IPC contract
- `docs/artifacts.schema.json` — structured artifact schema
- `docs/db.dbml` — database structure
- `roadmap.md` — product / technical roadmap and implementation order

---

## Product language vs internal language

The repository still contains some legacy `pain` terminology in engine and schema surfaces.

Use roadmap-centric language in product-facing docs and UX:

- roadmap item
- recommendation
- next move
- roadmap direction
- product opportunity

Treat older terms such as `pain`, `final_pain`, and `PainArtifact` as implementation-era compatibility names until a full migration is worth the churn.

---

## Repository hygiene

- do not commit local runtime state or verification junk
- keep desktop screenshots and ad-hoc logs out of source control
- treat `.omx/`, `.omc/`, and `.neuralmemory/` as local runtime directories
- keep repo-local skills and durable docs, remove stale planning snapshots when they stop helping

---

## License

This project is licensed under the [Apache License 2.0](./LICENSE).
