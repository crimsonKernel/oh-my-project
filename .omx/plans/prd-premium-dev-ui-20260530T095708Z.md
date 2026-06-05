# PRD: Premium Developer Command Center UI

## Problem
The current UI communicates a lightweight SaaS/demo dashboard rather than a serious developer product. The hierarchy is too soft, panels are too generic, and key interactions are not framed like a command center.

## Experience Direction
Use a dark, dense, premium developer-tool shell: top command bar, compact workflow rail, central cockpit, right inspector, code/editor surfaces, and memory timeline. The user should feel they are operating a local AI product engine, not filling out generic cards.

## Interaction Architecture
1. App Shell
   - Persistent top command/status bar with product mark, breadcrumb, workspace, command affordance, engine state, run action, memory.
   - Compact left rail with workflow modules and state badges.
2. Project Setup
   - Terminal-like repository connection form.
   - Right-side capability/preflight panel explaining local engine, evidence, task compilation, verification.
3. Primary Cockpit
   - Three layered modules: Signal, Evidence, Decision.
   - Default page reads as a developer cockpit with command modules, telemetry strip, and inspector.
4. Task Workspace
   - Brief, Prompt, Verify layers as execution environment.
   - Prompt editor should look like a real code/document handoff surface.
5. Memory Drawer
   - Dark timeline/inspector drawer with filters, stats, expandable event details.

## Visual System
- Background: #0F172A dark code cockpit.
- Panels: #111827, #172033, #1E293B with subtle border/ring.
- Text: #F8FAFC primary, #94A3B8 muted.
- CTA: #22C55E run green.
- Typography: system fallback approximating DM Sans/Space Grotesk; monospace for command/code.
- Avoid: emojis, bright cheap gradient cards, generic orange/teal SaaS blocks, low-density marketing copy.
