# Overview layout autopilot context
Task: Fix Overview layout and application scale to match 原型参考图.png.
Desired outcome: dark desktop dashboard with 232px sidebar, 50px toolbar, fixed single-screen content, card proportions matching reference.
Known constraints: no long page scrolling; necessary pages remain accessible; must visually inspect before reporting.
Likely touchpoints: ui/src/App.tsx, ui/src/components/OverviewPage.tsx, ui/src/index.css.
Validation: screenshot at 1536x1024, tsc, npm run ui:build.
