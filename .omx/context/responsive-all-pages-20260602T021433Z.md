# Ralph Context Snapshot: responsive-all-pages

## Task statement
为所有页面添加响应式布局。

## Desired outcome
所有主要 UI 页面在桌面、中等宽度、窄屏视口下保持可用、无横向溢出、固定视口内呈现，必要区域使用局部滚动，不恢复长页面滚动。

## Known facts/evidence
- React/Vite/Tauri UI lives under ui/src.
- Prior task removed mock/fake data; this constraint remains binding.
- Key pages/components: App shell, OverviewPage, AnalysisConsolePage, OperationsConsolePage, PrimaryView, TaskView, ProjectSetup, SettingsPage, HistoryDrawer.
- Main responsive work likely in ui/src/index.css.

## Constraints
- 禁止任何 mock / fake / preview 数据。
- 不新增依赖。
- 项目禁止长页面滚动；页面应固定首屏，局部内容可滚动/裁切。
- 保留必要页面与路由。
- Verify with tsc, build, source scan, screenshots.

## Unknowns/open questions
- Exact breakpoint requirements are not specified; use practical desktop/tablet/narrow breakpoints.
- Tauri desktop minimum window may limit very narrow widths; browser verification will still check 1440, 1024, 768, 390.

## Likely touchpoints
- ui/src/index.css primarily.
- Component markup only if CSS cannot solve layout safely.
