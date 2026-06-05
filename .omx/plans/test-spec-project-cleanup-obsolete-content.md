# Test Spec: Project Cleanup — Obsolete Content Vertical Slice

## Pre-edit behavior lock
- `npm run ui:build` must pass before cleanup. Status: PASS (Vite build completed; deprecation warning only).

## Post-edit verification
1. File/reference checks
   - Removed scratch file names must not be referenced by live source/config/docs except cleanup artifacts.
   - Required files remain:
     - `package.json`, `package-lock.json`
     - `ui/vite.config.ts`, `ui/src/*`
     - `src-tauri/tauri.conf.json`, `src-tauri/build.rs`, `src-tauri/binaries/ohmyproduct-engine-x86_64-pc-windows-msvc.exe`
     - `engine/pyproject.toml`, `engine/ohmyproduct/*`, `engine/tests/*`
2. Build check
   - Run `npm run ui:build` after cleanup; expect PASS.
3. Type/static check
   - Run TypeScript compile if available via `npx tsc -p ui/tsconfig.json --noEmit`; expect PASS or document pre-existing config mismatch.
4. Engine regression check
   - Run `python -m pytest engine/tests`; expect PASS or document environmental/pre-existing failures.
5. Cleanup recurrence check
   - `.gitignore` contains generated/runtime patterns for cleaned artifacts.
6. Review/QA gates
   - Code review must approve cleanup as behavior-preserving.
   - UltraQA may be skipped with evidence because no runtime behavior or UI flow was intentionally changed.

## Failure handling
- If post-clean build/test fails because a deleted artifact was required, restore or regenerate the required artifact and update the plan with the finding.
- If a scratch file has a live reference, do not delete it in this slice; reclassify it for later source cleanup.

## Consensus guardrail checks
- Confirm `.gitignore` patterns are narrow/path-specific.
- Confirm `src-tauri/binaries/` still contains sidecar binaries after cleanup.
- Confirm cleanup deletion used explicit paths and did not touch source/config/docs.

## Review cycle 1 additional checks
- `.gitignore` includes narrow local secret patterns: `/.env`, `/.env.*`, `!/.env.example`.
- `src-tauri/gen/schemas/*` remains present and is intentionally preserved as Tauri-generated schema support, not cleaned as runtime clutter.
