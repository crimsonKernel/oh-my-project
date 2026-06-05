# PRD — UI icon/layout/language polish

## Outcome
Improve UI clarity without changing product workflow: replace obvious text-only utility buttons with icon-first/short-label controls, fix clipped/truncated layouts in the strategy surfaces, and ensure strategy-facing chrome defaults to the selected UI language.

## Scope
- Strategy compiler home
- Strategy picker window
- Strategy details window
- Task view / overview pages only where button wording or truncation clearly harms readability
- Shared i18n helpers and CSS needed to support the above

## Non-goals
- No changes to reasoning loop, strategy generation logic, or task dispatch workflow
- No new dependencies
- No redesign of information architecture beyond local layout cleanup
- No machine translation of arbitrary LLM-generated content

## User-facing requirements
1. Obvious utility buttons use icons or shorter labels when meaning remains clear.
2. Important titles, paths, summaries, and evidence rows should wrap or clamp gracefully instead of being cut off.
3. Strategy-related window chrome, labels, and deterministic boilerplate should follow selected locale.
4. Existing actions remain discoverable through aria-label/title text and preserved click targets.

## Likely implementation
- Add lightweight icon button styling and shorten several strategy/task/detail actions.
- Relax nowrap/ellipsis rules on critical strategy surfaces; allow 2-line clamp or wrapping where needed.
- Add missing i18n keys for strategy windows and task actions; replace hardcoded mixed-language strings.
- Add a small helper for localized strategy/task display text where deterministic wrappers are currently hardcoded.

## Risks
- Over-shortening labels could reduce discoverability.
- Changing compact CSS overrides may affect small-window density.
- Raw strategy title/summary may still reflect model output language when it is user-authored/freeform.

## Acceptance summary
- No critical clipping on targeted pages at normal desktop sizes.
- Strategy windows and deterministic strategy/task chrome reflect selected locale.
- Typecheck/build pass after changes.
