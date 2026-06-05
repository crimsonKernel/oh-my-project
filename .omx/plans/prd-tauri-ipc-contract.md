# PRD: Tauri IPC contract MVP

## Goal
Make the desktop UI able to call the Python engine via canonical JSON-RPC methods for the minimum workspace flow.

## Scope
- Canonical methods: engine.ping, project.open, project.list, pain.list.
- React IPC wrapper maps UI-friendly functions to canonical methods and result shapes.
- Python engine accepts canonical params and backward-compatible aliases where cheap.
- Rust Tauri command sends JSON-RPC request to sidecar and returns parsed result.

## Non-goals
- Full loop.run completion.
- Real memory recall.
- Real task compiler/verification integration.
- Packaging/signing.

## Acceptance criteria
- engine-level IPC tests cover engine.ping, project.open, project.list, pain.list.
- UI TypeScript build passes.
- Rust cargo check passes or any blocker is concretely identified.
- No unrelated files are changed.
