# Cleanup Plan: Native IDE-Grade Desktop Refactor

Intent: Remove web-dashboard/page feel and convert oh-my-product into a premium desktop IDE-style application.

Behavior to preserve:
- Engine startup/ping/project load.
- Open project with path + goal.
- Native folder picker.
- Run analysis loop.
- Pain cockpit, compile task, feedback, verification, dispatch preview.
- i18n EN/中文 toggle.
- Memory listing/filter/error/retry behavior.

Changes:
1. Replace multi-page website navigation with fixed desktop workbench.
2. Remove OverviewPage and SettingsPage from primary flow.
3. Convert workspace setup into ConnectWorkspaceDialog modal.
4. Convert settings into PreferencesDialog modal.
5. Convert full-height MemoryDrawer into contained MemoryInspector modal.
6. App shell becomes toolbar + activity rail + workflow sidebar + central workbench + bottom status bar.
7. Keep scrolling inside panes only; no long landing-page page sections.

Verification:
- TypeScript noEmit.
- npm run ui:build.
- cargo check.
- Browser screenshot at 1440x1000.
- CSS no raw @tailwind/@apply.
