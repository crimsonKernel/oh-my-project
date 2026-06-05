# Test Spec — UI icon/layout/language polish

## Verification targets
1. UI typecheck passes: `npm run ui:typecheck`
2. UI production build passes: `npm run ui:build`
3. Strategy picker/details/compiler/task surfaces contain no remaining targeted hardcoded mixed-language chrome for the touched controls and headers.
4. CSS/layout regression check: targeted surfaces no longer force single-line clipping for key titles, summaries, paths, and evidence rows in the edited selectors.

## Manual/inspection checks
- Locale switch to zh/en changes strategy window headers, action labels, task action labels, and overview wording.
- Icon-only or shortened buttons retain aria-label/title discoverability.
- Long workspace paths and strategy summaries stay readable via wrap/clamp instead of abrupt cut-off.

## Not covered
- Full automated visual pixel QA for every window size
- Translation of arbitrary LLM-generated strategy prose
