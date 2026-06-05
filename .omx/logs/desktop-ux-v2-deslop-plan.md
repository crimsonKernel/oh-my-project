AI SLOP CLEANUP PLAN (changed files only)
Scope:
- src-tauri/tauri.conf.json
- ui/src/App.tsx
- ui/src/index.css
- ui/src/components/OverviewPage.tsx
- ui/src/components/PrimaryView.tsx
- ui/src/components/ProjectSetup.tsx
- ui/src/components/SettingsPage.tsx
- ui/src/components/TaskView.tsx

Behavior lock already run:
- npx tsc -p ui/tsconfig.json --noEmit
- npm run ui:build
- cargo check --manifest-path src-tauri/Cargo.toml
- cargo test --manifest-path src-tauri/Cargo.toml --lib
- python -m pytest engine\\tests -q

Cleanup pass now:
1. Search for AI-slop signals: corrupted glyphs, fallback masking, direct internal error strings, arbitrary invalid Tailwind classes, accidental global-scroll regressions.
2. Remove/repair only concrete findings.
3. Re-run verification after any edit.
