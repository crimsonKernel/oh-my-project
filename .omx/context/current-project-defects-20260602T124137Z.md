# Deep Interview Context: current project defects

Task: 审查当前项目还有哪些问题，并排列功能缺陷。

Scope: 只做 brownfield 事实审查与缺陷排序，不实现、不重构、不写 Product Memory。

Evidence commands:
- `npm run ui:build` passed: Vite build completed.
- `python -m pytest -q` under `engine/` passed: 32 passed, 5 skipped.

Key evidence:
- `engine/ohmyproduct/ipc.py` has `loop.run`, `loop.status`, `task.compile`; missing `loop.detail`, `strategy.list`, `memory.timeline`.
- `engine/ohmyproduct/reason/artifacts.py` still defines outcomes as `final_pain`, `next_round`, `no_actionable`.
- `engine/ohmyproduct/ipc.py` writes Pain only when `decision.outcome == "final_pain"`.
- `ui/src/App.tsx` defaults to `overview` and routes completed runs to `pain`.
- `ui/src/components/HistoryDrawer.tsx` loads memory via `listPains`.
- `ui/src/components/TaskView.tsx` still centers on `task.prompt` / handoff prompt terminology.

Unknown needing user judgment:
- Whether the next planning artifact should prioritize backend contract first or UI shell first when both are P0 blockers.
