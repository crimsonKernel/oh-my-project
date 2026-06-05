# Test Spec: Remove Web Dashboard Flavor

## Static checks
- npx tsc -p ui/tsconfig.json --noEmit
- npm run ui:build

## UX inspection checks
- Search changed UI files for default labels: signal.json, task.contract, OV/SI/EX, Memory audit.
- Search main flow components for panel-scroll/inspector-stack usage; remaining uses must be utility/advanced only.
- Confirm OverviewPage is single-action home, not metric dashboard.
- Confirm PrimaryView defaults to recommendation/action and folds technical evidence.
- Confirm TaskView defaults to task explanation and folds prompt/proof.

## Regression checks
- Existing props and callback contracts preserved.
- No new dependencies.
