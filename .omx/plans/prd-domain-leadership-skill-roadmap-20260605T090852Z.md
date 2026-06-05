# PRD: Domain Leadership + Skill Runtime

## Goal

Make `oh-my-product` category-leading as the best product-improvement brain for software projects, with a first-class skill system that lets the product apply specialized lenses without collapsing into a generic coding-agent shell.

## Decision

Position the product as:

`The best local-first product diagnosis and improvement orchestrator for software teams and indie builders.`

Not:
- a generic autonomous coding agent
- a general-purpose model shell
- a coding IDE competitor

## Why This Direction

General coding agents win on implementation breadth, tool count, and direct execution speed. `oh-my-product` has a stronger chance of leading where continuity, product judgment, evidence traceability, and longitudinal memory matter more than raw code generation.

The moat should come from:
- persistent product memory
- evidence-backed prioritization
- owner-aware calibration
- reusable domain lenses via skills
- better product judgment handoffs into downstream coding agents

## Target Category

Primary beachhead:

`Product improvement operating system for live software products`

Initial subdomain to dominate:

`UI/UX clarity + activation-path diagnosis for real software projects`

Why this subdomain:
- it fits the current repo/runtime/vision architecture
- it is legible to users and demo-friendly
- it is not where Codex is naturally strongest
- it creates a strong bridge from observation -> judgment -> handoff -> verification

## Product Principles

1. Product judgment beats generic code generation.
2. Longitudinal memory beats one-shot chat context.
3. Skills extend structured reasoning, not unbounded prompting.
4. Every recommendation must stay evidence-traceable.
5. The owner stays in control of irreversible actions.

## Decision Drivers

1. Defensibility against increasingly strong coding agents.
2. Fit with the existing architecture and product story.
3. Ability to produce visible, verifiable user value early.

## Viable Options

### Option A: Compete as a broader coding agent

Pros
- larger apparent market
- easier comparison narrative

Cons
- loses to stronger general execution surfaces
- weakens the current product identity
- requires a much larger tools/runtime investment

Verdict
- Rejected as the primary strategy.

### Option B: Become the best product diagnosis and improvement brain

Pros
- strongest match to current architecture
- creates a durable upstream position over Codex-like executors
- naturally benefits from memory, vision, evidence, and skills

Cons
- requires tighter positioning
- needs clear vertical proof before broad expansion

Verdict
- Chosen.

### Option C: Become a general prompt/skill marketplace

Pros
- flexible extension model
- faster ecosystem story

Cons
- easy to degrade into prompt sprawl
- weak moat without stronger core opinionation

Verdict
- Useful only after a structured core skill runtime exists.

## User Outcome

A user opens a project and receives:
- the most important product problem now
- why it matters
- what evidence proves it
- which specialized skill lens produced the judgment
- a dispatch-ready task for Codex, Claude Code, or a teammate
- verification that the change really improved the product

## Roadmap

### Phase 1: Narrow the category claim

Outcome
- oh-my-product clearly owns `product diagnosis + next-best-improvement` instead of generic agent territory

Work
- rewrite product copy around category ownership
- promote `product memory`, `evidence`, and `owner calibration` as core value
- explicitly frame code agents as downstream executors
- define one public beachhead workflow: `Activation and clarity diagnosis`

Exit criteria
- all primary surfaces consistently express the narrowed category
- first-run flow makes the beachhead workflow obvious

### Phase 2: Build the skill substrate

Outcome
- the engine can load specialized product lenses safely and predictably

Work
- add `skills/` runtime with manifest-based loading
- define three bounded skill extension points:
  - `sense`
  - `judge`
  - `act`
- enforce ACL and schema boundaries per skill stage
- persist which skill influenced each strategy/improvement/verdict

Suggested manifest fields
- `id`
- `name`
- `version`
- `category`
- `domain`
- `triggers`
- `required_evidence`
- `allowed_stages`
- `output_contract`
- `compatible_targets`

Exit criteria
- at least one built-in skill can be loaded without code edits
- skill provenance is visible in strategy/task detail
- invalid or overreaching skills are rejected by validation

### Phase 3: Ship one category-winning skill pack

Outcome
- one best-in-class vertical use case

Initial skill pack
- `activation-clarity`

Scope
- first-screen clarity
- CTA clarity
- onboarding friction
- empty-state and dead-end diagnosis
- mobile layout/path visibility

Why this pack
- highly demoable
- tightly aligned with current vision/runtime observation
- yields actionable outputs without needing full coding autonomy

Exit criteria
- skill produces more precise findings than the default generic loop
- users can compare `default` vs `activation-clarity` results
- verification can assess whether the diagnosed issue improved

### Phase 4: Add owner-intent and business-context weighting

Outcome
- recommendations become business-aware, not just interface-aware

Work
- add explicit owner goal modes:
  - activation
  - retention
  - trust
  - conversion
  - usability debt
- weight strategy selection and pain arbitration by active goal mode
- feed accepted/rejected owner decisions back into skill-specific calibration

Exit criteria
- the same repo can produce meaningfully different priorities under different goal modes
- feedback history changes future ranking quality

### Phase 5: Create downstream execution superiority

Outcome
- oh-my-product becomes the best upstream planner for downstream coding agents

Work
- generate target-specific handoffs for Codex, Claude Code, and human teammates
- include skill-specific evidence framing in compiled tasks
- support follow-up reminders, closure states, and re-verification loops
- add comparative prompt-quality checks for executability and traceability

Exit criteria
- downstream execution success rate is measurably higher with oh-my-product briefs than generic prompts

### Phase 6: Expand skill ecosystem carefully

Outcome
- growth without losing product integrity

Candidate packs
- `retention-diagnosis`
- `desktop-usability`
- `saas-onboarding`
- `trust-and-credibility`
- `developer-tool-onboarding`

Guardrails
- no unrestricted prompt bundles
- no skill can bypass evidence requirements
- no skill can write directly outside allowed action contracts

Exit criteria
- multiple skills coexist without degrading consistency
- provenance and quality remain inspectable

## Functional Requirements

### Core positioning
- The app must present itself as a product-improvement system, not a general coding shell.
- Every strategy/improvement surface must show the responsible skill lens when applicable.

### Skill runtime
- The engine must discover repo-local and user-local skills from configured directories.
- The engine must validate skill manifests before activation.
- Skills must plug into bounded stages rather than replacing the whole loop.
- Skill outputs must be schema-checked and auditable.

### Comparison and transparency
- Users must be able to see whether a recommendation came from the default loop or a specific skill.
- Users must be able to compare at least two candidate lenses on the same snapshot in later phases.

### Memory and calibration
- Memory writes must retain skill provenance.
- Feedback and verification outcomes must be queryable per skill.

## Risks

### Risk 1: Skill system turns into prompt chaos

Mitigation
- bounded stages
- manifest validation
- schema enforcement
- provenance logging

### Risk 2: Category focus is too broad

Mitigation
- launch with `activation-clarity` as the flagship skill pack
- defer broader verticals until one domain has clear win signals

### Risk 3: Users still compare it to Codex on raw coding

Mitigation
- explicitly treat Codex as a downstream executor in copy and workflow
- demonstrate better diagnosis, prioritization, and verification rather than raw editing

## Success Metrics

### Product metrics
- users complete the primary diagnosis loop on a real project
- strategy-to-compile conversion rate increases
- compiled task dispatch rate increases
- verified-healed rate improves for skill-backed recommendations

### Category metrics
- users describe the product as helping them know what to build next, not just how to code it
- flagship skill pack is repeatedly chosen over generic mode

### Quality metrics
- lower repeated-invalid recommendation rate
- higher owner acceptance rate for top recommendations
- higher verification pass rate for dispatched improvements

## ADR

Decision
- Lead with product diagnosis and skill-backed prioritization, not general coding execution.

Drivers
- better defensibility
- stronger fit to current architecture
- clearer route to category leadership

Alternatives considered
- broad coding-agent parity
- generic prompt/skill marketplace

Why chosen
- it turns current strengths into a moat and uses Codex-like systems as downstream leverage instead of competitors on their home turf

Consequences
- narrower category positioning
- stronger investment in memory, observation, and skill-runtime infrastructure
- slower move into broad automation, but higher defensibility

Follow-ups
- implement skill manifest/runtime
- ship flagship vertical skill pack
- add skill-aware memory and verification
