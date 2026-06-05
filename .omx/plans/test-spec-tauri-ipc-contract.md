# Test spec: Tauri IPC contract MVP

## Required checks
1. Python IPC direct test: engine.ping returns a result with ok/version or status/version.
2. Python IPC direct test: project.open creates/returns project for a temp directory.
3. Python IPC direct test: project.list includes that project.
4. Python IPC direct test: pain.list returns an array for that project.
5. npm run ui:build passes.
6. cargo check in src-tauri passes if sidecar bridge API compiles.

## Manual reasoning checks
- UI wrapper uses canonical dotted methods.
- Engine accepts UI params: path/goal and returns camelCase where UI expects it or wrapper maps it.
- Tauri bridge no longer returns null on successful engine response.
