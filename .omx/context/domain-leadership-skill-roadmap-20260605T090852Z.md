## Team Context Snapshot

Task statement
Define a consensus-grade product enhancement roadmap that makes oh-my-product category-leading in a specific domain instead of competing head-on with Codex, while adding a first-class skill system.

Desired outcome
Produce a durable roadmap that sharpens domain focus, identifies the moat against general coding agents, and sequences the core capability work needed for skill support and category leadership.

Known facts / evidence
- The product is intentionally not an autonomous coding agent; it observes, reasons about product pain, compiles tasks, verifies outcomes, and remembers history.
- The current architecture already has strong foundations in repository ingestion, runtime observation, structured memory, role-separated reasoning, arbiter rules, task compilation, and verification.
- The current differentiation is strongest in product judgment, evidence traceability, and longitudinal memory rather than direct code execution.
- The repository already contains prompt assets, strategy artifacts, and local skill assets under `.codex/skills`, but oh-my-product does not yet expose its own installable skill runtime.

Constraints
- Preserve the local-first and owner-controlled product stance.
- Do not reposition the product as a generic coding agent clone.
- Skill support must reinforce objectivity, evidence traceability, and structured reasoning instead of becoming an unbounded prompt slot.
- Roadmap should prefer narrow, category-defining leadership over broad but shallow parity chasing.

Unknowns / open questions
- Which single beachhead domain should be the public-facing category claim at launch.
- How much skill execution should remain judgment-only versus action/dispatch capable.
- Whether future skills should be repo-local, user-installed, or marketplace-distributed first.

Likely codebase touchpoints
- `docs/design.md`
- `roadmap.md`
- `engine/ohmyproduct/reason/*`
- `engine/ohmyproduct/observe/*`
- `engine/ohmyproduct/memory/*`
- `engine/ohmyproduct/compile/*`
- `engine/ohmyproduct/ipc.py`
- `ui/src/components/*`
