# Test Spec: Domain Leadership + Skill Runtime

## Objective

Verify that the roadmap can be executed without collapsing product integrity, and that the first skill runtime actually strengthens the product's differentiators.

## Verification Strategy

### Unit
- skill manifest parser accepts valid manifests and rejects malformed or over-permissive ones
- stage validator enforces allowed stages: `sense`, `judge`, `act`
- skill provenance is persisted on strategy, improvement, and verification records
- ACL checks still deny forbidden evidence scopes even when a skill is active

### Integration
- repo-local built-in skill can be discovered, loaded, and run through the existing loop
- a skill-enhanced loop can produce a strategy and compile a task without bypassing evidence rules
- feedback and verification writeback preserve the skill identifier
- invalid skill outputs fail safely and surface actionable diagnostics

### End-to-end
- user opens a project, selects the flagship skill, runs diagnosis, compiles a handoff, and sees skill provenance in the UI
- owner feedback on a skill-backed recommendation affects later ranking or suppression behavior
- verification can attribute healed/unchanged outcomes back to the originating skill

### Observability
- audit/memory events record skill activation, validation result, and output provenance
- failed skill loads are inspectable from diagnostics/history

## Acceptance Criteria

### Category focus
- no primary surface describes the product as a generic autonomous coding agent
- core copy presents downstream code agents as execution targets rather than the product's identity

### Skill runtime MVP
- at least one built-in skill is loadable from disk without hardcoding new engine logic
- one flagship skill can influence the loop through bounded extension points only
- all skill outputs remain evidence-backed and traceable

### Flagship skill quality
- the flagship `activation-clarity` skill produces at least one additional, specific product-facing finding compared with generic mode on the same fixture project
- compiled task output includes the skill lens and relevant evidence

### Memory and calibration
- owner feedback and verification results are queryable by skill id
- repeated low-value recommendations from a skill can be downgraded or suppressed in later iterations

## Test Fixtures

### Fixture projects
- a UI with weak first-screen value communication
- a project with dead-end onboarding/empty states
- a mobile layout regression fixture

### Regression fixtures
- invalid skill manifest
- skill requesting forbidden evidence scope
- skill returning schema-invalid output
- generic mode and skill mode disagreeing on prioritization

## Risks To Probe

- skill runtime accidentally becomes an unrestricted prompt injection surface
- provenance becomes partial or invisible after compile/verify stages
- flagship skill produces noisier output than generic mode
- positioning copy drifts back toward coding-agent language

## Release Gate

The roadmap is ready for execution when:
- the skill substrate design is approved
- the flagship skill pack scope is frozen
- validation, provenance, and ACL requirements are testable before UI polishing begins
