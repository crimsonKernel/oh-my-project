# Autopilot Context Snapshot: project cleanup obsolete content

- Created: 20260603T072317Z
- Task seed: $autopilot 整理项目，清理掉过期的内容。垂直切片，整理优化掉无效重复的内容。自行设置验收标准
- Original task status: activation-prompt
- Desired outcome: behavior-preserving project cleanup that removes obsolete/generated/root-clutter content and reduces invalid duplication through a complete vertical slice.
- Known facts/evidence:
  - Workspace: C:\Users\xueyihan\Desktop\oh-my-product
  - Project appears to be Tauri + React + Vite + TypeScript based on package.json.
  - No .git directory was found by initial git status, so edits must be especially conservative and evidenced.
  - Memory says this project prefers complete vertical end-to-end loops, Real API/Data/Workflow First, and no placeholder/MVP framing.
- Constraints:
  - No new dependencies.
  - Prefer deletion over addition.
  - Lock existing behavior with verification before cleanup edits.
  - Avoid deleting source/config/docs unless evidence shows they are obsolete or duplicated.
- Unknowns/open questions:
  - Which root files are still referenced by runtime/docs/tests.
  - Whether generated artifacts are intentionally checked into this workspace.
- Likely codebase touchpoints:
  - Root generated artifacts/logs and stray scripts.
  - ui/ application source/config.
  - src-tauri/ Tauri backend/config.
  - docs/ and roadmap/readme references.
- Acceptance criteria (autonomous initial):
  1. 
pm run ui:build passes before and after cleanup, or failures are documented as pre-existing.
  2. Cleanup only removes files/directories classified by evidence as generated/runtime artifact, stale scratch/prototype, or duplicate obsolete output.
  3. Source app, Tauri config, and docs remain coherent; no live references to removed files remain.
  4. Repository root becomes easier to understand via a small ignore/cleanup boundary if applicable.
  5. Final code-review returns APPROVE/CLEAR; UltraQA is passed or skipped with explicit low-runtime-risk evidence.
- Scope note: this seed is the Autopilot activation prompt, not guaranteed prior conversation context.
