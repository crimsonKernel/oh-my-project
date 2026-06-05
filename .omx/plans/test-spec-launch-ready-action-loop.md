# Test spec — Launch-ready actionable loop

## Engine / IPC
- improvement.list returns persisted improvements for a project ordered by recency with lifecycle/current-action metadata.
- task.resume rebuilds a task payload for a persisted improvement.
- task.dispatch still records audit + memory events, and non-dry-run dispatch remains awaiting verification.

## UI
- TaskView respects dispatchDryRunOnly and supports dispatch target / repo input.
- Strategy workspace shows actionable inbox rows for persisted improvements.
- Reopening a persisted task restores the task workspace.

## Verification commands
- python -m pytest engine/tests/test_ipc_contract.py -q
- npm run ui:build
- npm run ui:typecheck
- npm run tauri:smoke
