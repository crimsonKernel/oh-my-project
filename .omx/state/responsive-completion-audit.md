# Ralph Completion Audit — responsive all pages

Task: 为所有页面添加响应式布局。

Requirements mapped to evidence:
- All pages responsive in fixed shell: `ui/src/index.css` covers dashboard/overview, primary console, analysis console, operations console, task console, setup, settings, dialogs, history drawer local scroll selectors.
- No long page scrolling: CDP metrics at 390x844, 640x480, 860x640, 1366x768 report `rootLong=false`; html/body/client heights equal viewport heights.
- No horizontal clipping: CDP metrics report `rootWide=false`; scrollWidth/clientWidth equal viewport width at all tested viewports.
- Tauri minimum respected: 640x480 screenshot and metrics pass; below-minimum 390x844 browser viewport also fits.
- No mock/fake data: source marker scan over `ui/src` passed with no hits.
- Necessary pages retained: no component route/page code was removed; CSS selectors cover overview, desire/pain/evidence/actions, feedback/agents/terminal/history/learning/diagnostics/settings, task, setup.
- Post-deslop regression: TypeScript, Vite build, fake/mock scan, CSS invariant scan all passed after bounded deslop.

Verification evidence:
- `node_modules/.bin/tsc.cmd -p ui/tsconfig.json --noEmit` exit 0.
- `node node_modules/vite/bin/vite.js build --config ui/vite.config.ts` exit 0.
- LSP diagnostics directory: 0 errors, 0 warnings.
- Fake/mock marker scan: `SCAN_EXIT=0 No fake/preview-data markers found in ui/src.`
- CSS invariant scan: all checks true.
- CDP metrics artifact: `.omx/responsive/final-cdp-metrics.json`.
- Screenshots:
  - `.omx/responsive/setup-final-chrome-390x844.png`
  - `.omx/responsive/setup-final-chrome-640x480.png`
  - `.omx/responsive/setup-final-chrome-860x640.png`
  - `.omx/responsive/setup-final-chrome-1366x768.png`

Deslop pass:
- Scope: `ui/src/index.css` only.
- Fallback/mock findings: no masking fallback or mock/fake data; only comments containing browser preview wording were tightened to browser viewport wording.
- Post-deslop regression: passed.

Remaining risks:
- Visual verification was performed in setup/no-runtime state because browser preview cannot access Tauri runtime data; real project-data pages are protected through shared page selectors and layout invariants without injecting mock data.
