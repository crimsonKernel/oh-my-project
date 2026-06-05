# Context Snapshot: enterprise blockers clearance

## Task statement
User requested `$team 6:executor` to clear enterprise pre-release blockers for the oh-my-product desktop app.

## Desired outcome
Make the desktop app genuinely usable, demoable, and deliverable today at enterprise quality, not MVP quality.

## Scope
- Main desktop path works: engine.ping, project.open, project.list, pain.list, loop.run, loop.status, task.compile, verify.run.
- UI / Python engine / Tauri / OpenRPC method names, params, and return shapes are consistent.
- Dev-only sidecar shim is replaced or clearly separated from acceptable release sidecar behavior; npm run build / cargo check / tauri dev do not fail because sidecar is missing.
- User-understandable recovery paths for engine unavailable, sidecar crash, Python missing, OpenAI key missing, invalid project path, loop blocked.
- docs/ipc.openrpc.json matches actual interfaces.
- Smoke tests cover Python IPC stdio, UI build, cargo check, and minimum end-to-end desktop call path.

## Acceptance criteria
- python -m pytest engine/tests -q passes.
- npm run ui:build passes.
- cargo check passes.
- At least one automated smoke test proves engine.ping / project.open / project.list / pain.list work through stdio IPC.
- loop.run / task.compile / verify.run return UI-consumable complete shapes even if internally simplified.
- Owner-facing errors are not naked exceptions or null.
- Architect final review says APPROVED.

## Constraints
- No new feature expansion.
- No marketing pages.
- No cheap dashboard.
- No new dependencies.
- Prioritize reliability, contract consistency, and release credibility.
- Runtime request is `$team`; this surface is outside tmux, so canonical `omx team` preconditions may fail unless an attached tmux OMX CLI shell exists.

## Unknowns/open questions
- Exact current contract drift between UI, Tauri, Python engine, and docs.
- Current test/build failures.
- Existing sidecar packaging structure and Tauri config.

## Likely codebase touchpoints
- engine/ Python IPC implementation and tests.
- src-tauri/ commands, sidecar config, Cargo/Tauri config.
- UI IPC caller/client files.
- docs/ipc.openrpc.json.
- package scripts and smoke tests.
