# PRD: Remove Web Dashboard Flavor

## Objective
Transform the default oh-my-product desktop UI from web dashboard / IDE cockpit into a native-feeling desktop assistant.

## Requirements
1. Default shell must not present as IDE: remove/replace abbreviated rail, developer file tabs, and exposed signal/contract labels.
2. Home view must be a native desktop home document with one primary action, not metric cards/dashboard grid.
3. Recommendation view must prioritize human conclusion/action; technical evidence behind details.
4. Task view must read as a task document; prompt/verification technical detail behind advanced disclosure.
5. Setup flow must be a simple desktop wizard/dialog with clear folder selection and optional goal, not a marketing/configuration page.
6. Reduce nested scroll panels; main flows should have one obvious scroll owner.
7. Preserve professional details through Details/Diagnostics/Advanced surfaces.
8. Keep existing behavior and IPC contracts intact.

## Acceptance criteria
- User-visible default labels no longer include signal.json/task.contract/OV/SI/EX/dashboard-style cockpit terms.
- Main home/recommendation/task flows no longer use workbench grid + side inspector as default layout.
- Common technical fields (hash, weight, URI, prompt artifact) are hidden behind detail/advanced disclosure in normal flow.
- TypeScript build passes.
- UI build passes.
