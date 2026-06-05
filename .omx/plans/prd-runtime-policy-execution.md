# Runtime policy execution slice

This is a real implementation slice derived from the archived 102-item roadmap.

## Goal
Ship a truthful, user-visible first execution slice for roadmap items around trigger policy persistence and owner-facing runtime control.

## Scope
1. Add per-project runtime policy persistence without adding dependencies.
2. Expose runtime policy controls in the desktop Settings runtime tab.
3. Wire at least one policy into real app behavior: auto-init on project open.
4. Keep defaults behavior-preserving for existing users.
5. Add IPC contract tests and UI type/build verification.

## Non-goals
- Do not claim the full 102-item roadmap is complete.
- Do not add a background scheduler daemon yet.
- Do not add new dependencies.
- Do not redesign unrelated pages.

## Acceptance
- Project settings can be read and updated through IPC.
- Settings persist per project and do not leak across projects.
- Selecting a project respects the stored auto-init-on-open policy.
- The runtime settings UI is readable in English and Chinese.
- Regression tests cover defaults, roundtrip persistence, and project isolation.
