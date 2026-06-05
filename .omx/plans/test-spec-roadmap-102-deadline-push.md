# Test spec — roadmap 102 deadline push

## Verification targets
1. `omx team ...` launch succeeds, or a concrete runtime blocker is captured with exact evidence.
2. Any new code changes pass targeted regression tests.
3. Repository-level verification is rerun after each substantial batch:
   - `python -m pytest engine/tests/test_ipc_contract.py -q`
   - `npm run ui:build`
   - `node ./node_modules/typescript/bin/tsc --noEmit -p ui/tsconfig.json --pretty false --diagnostics`
   - `npm run tauri:smoke`
4. Final report maps backlog claims to concrete artifacts/evidence.

## Not covered
- Full proof of 102/102 completion unless all items are directly evidenced.
- Open-ended roadmap aspirations that have no implemented artifact by the deadline.
