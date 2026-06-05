# Test Spec: Premium Developer UI

## Static checks
- TypeScript noEmit passes for ui/tsconfig.json.
- Vite UI build passes.
- Built CSS must not contain raw @tailwind or @apply.

## Visual smoke
- Launch Vite preview/dev target if possible and capture a 1440px screenshot.
- Inspect that the shell renders as dark developer command center with no obvious broken layout or cheap light SaaS remnants.

## UX acceptance checklist
- No emoji icons.
- Top command bar, workflow rail, cockpit/inspector hierarchy are visible.
- Buttons have pointer/focus/hover feedback.
- Forms have labels and actionable recovery text.
- Task prompt is editable and code-like.
- Memory drawer supports filters and expandable details.
