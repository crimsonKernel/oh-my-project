# oh-my-product Technical Roadmap

## Product Goal

`oh-my-product` is a product self-improvement system.

It reads the codebase, observes the running UI, remembers historical product state, identifies the most important product pain, and compiles that pain into an executable task for a third-party code agent.

The product is not a generic project manager, code review tool, or autonomous coding agent. Its role is to decide what the product itself needs next.

Core loop:

```text
Observe -> Analyze -> Compile -> Execute/Review -> Verify -> Remember
```

## 1. Project Ingestion

Goal: build a reliable snapshot of the current project.

Inputs:
- GitHub repository or local project directory
- README, docs, configuration files, package scripts
- File structure and important source files
- Recent commit diff
- User-provided product goal
- Historical memory and owner feedback

Responsibilities:
- Build a structured project snapshot.
- Summarize important files instead of sending the whole repository to the model.
- Support incremental scanning after the first full scan.
- Preserve source references for later evidence.

Output:
- Current project snapshot
- File tree summary
- Key file summaries
- Recent change summary

## 2. Runtime And Vision Observation

Goal: let the system understand the product as a user sees it, not only as code.

Inputs:
- Running local app or deployed URL
- Core routes or user flows
- Desktop and mobile screenshots
- DOM and accessibility information
- Console and network errors

Responsibilities:
- Launch or visit the product when possible.
- Capture screenshots with Playwright.
- Collect basic runtime signals.
- Use OpenAI api（read “lite llm” in github） to inspect UI quality and product clarity.

Vision checks:
- Whether the first screen communicates the product value.
- Whether the primary action is clear.
- Whether the core path is visible and usable.
- Whether there are placeholders, dead buttons, empty states, or broken flows.
- Whether mobile layout is usable.
- Whether UI behavior matches the stated product goal.

Output:
- UI observation summary
- Screenshot evidence
- Runtime issues
- User-experience findings

## 3. Neural Memory

Goal: keep long-term product memory so the system does not restart from zero every run.

Neural Memory stores:
- Product identity and goal
- Project structure summary
- Core user paths
- Historical pains
- Historical improvement requests
- Owner feedback
- Code agent execution results
- Verification results
- Recurring product patterns

Responsibilities:
- Build memory from the first full scan.
- Update memory from diffs and verification results.
- Track whether pains are open, healed, ignored, recurring, or invalid.
- Allow owner correction when the system misunderstands the product.
- Keep all important conclusions traceable to evidence.

Output:
- Current long-term product state
- Historical context for agent reasoning
- Feedback context for the next loop

## 4. Agent Reasoning Loop

Goal: use three tightly connected agents to form one reliable improvement request.

The agents should not behave as independent report writers. They operate as a repeated control loop over shared project state.

### Desire Agent

Role: determine what the product is trying to become.

Inputs:
- Project snapshot
- User-provided product goal
- Neural Memory
- UI observation

Responsibilities:
- Infer the desired product state.
- Identify target users and core product paths.
- Detect missing capabilities required for that desired state.
- Propose candidate improvement directions.

Output:
- Product goal interpretation
- Missing capabilities
- Candidate improvement needs

### Pain Agent

Role: determine what currently blocks the product from becoming that desired state.

Inputs:
- Desire Agent output
- Repository evidence
- Runtime evidence
- Vision evidence
- Historical pain records

Responsibilities:
- Validate whether candidate needs are real.
- Identify the current highest-impact product pain.
- Explain the dissatisfaction clearly.
- Provide trustworthy evidence.
- Describe the real consequence of leaving the pain unresolved.

Output:
- Current primary pain
- Evidence and confidence
- Consequence
- Priority judgment

### Feedback Agent

Role: calibrate the loop using history, owner feedback, and verification results.

Inputs:
- Pain Agent output
- Previous improvement requests
- Owner responses
- Commit diff
- Verification results

Responsibilities:
- Check whether previous pains were healed, partially healed, unchanged, or invalid.
- Prevent repeated low-value suggestions.
- Correct Desire or Pain when historical evidence contradicts them.
- Decide whether the current pain should be compiled into a task.

Output:
- Loop decision
- Historical calibration
- Readiness for task compilation

Loop pattern:

```text
Desire proposes
Pain validates
Feedback calibrates
Repeat until one high-confidence improvement remains
```

## 5. Task Compiler

Goal: convert the validated product pain into a task that a code agent can execute.

Inputs:
- Final selected pain
- Evidence
- Project context
- Owner constraints
- Target code agent type

Responsibilities:
- Generate a clear task title.
- Explain why this change matters now.
- Include the evidence that supports the task.
- Define the expected modification scope.
- Define non-goals to prevent unrelated changes.
- Write a prompt suitable for a third-party code agent.
- Provide acceptance criteria and a verification plan.

Output:
- Code agent prompt
- Task context
- Modification scope
- Non-goals
- Acceptance criteria
- Verification plan

The task must be executable, reviewable, and verifiable.

## 6. Execution Adapter

Goal: connect the compiled task to humans or external code agents.

Initial mode:
- Generate task only.
- Let the owner approve, edit, or dispatch it.

Later modes:
- Create GitHub issue
- Generate PR description
- Send email
- Invoke code agent CLI
- Create branch
- Listen for PR or commit results

Responsibilities:
- Keep human approval available by default.
- Record all external actions in an audit log.
- Respect permission boundaries.
- Avoid uncontrolled autonomous code changes.

Output:
- Approved task
- Dispatched task
- External execution status

## 7. Verification Runner

Goal: decide whether the product pain was actually improved.

Verification signals:
- Relevant files were added or changed.
- Documentation now covers the missing path.
- Build, test, or lint commands pass when available.
- Playwright can reach the target page or flow.
- New screenshots show the UI problem has improved.
- OpenAI vision analysis confirms the visual issue is reduced.
- Acceptance criteria are satisfied.

Responsibilities:
- Re-run relevant checks after changes.
- Compare current state with previous pain evidence.
- Mark the pain as healed, partially healed, unchanged, failed, or invalid.
- Feed the result back into Neural Memory.

Output:
- Verification result
- Healing status
- Updated memory signal

## 8. Owner Interface

Goal: make the product's self-improvement request clear and actionable.

Surfaces:
- Cross-platform desktop app
- Email
- GitHub issue
- PR task

Core display:
- Current primary need
- Why it matters now
- Evidence
- Consequence
- Code agent task
- Acceptance criteria
- Verification plan
- Historical feedback

Owner actions:
- Approve
- Edit
- Dispatch
- Mark fixed
- Ignore
- Snooze
- Correct misunderstanding

## 9. Local-First Desktop Technical Stack

The product should be built as a local-first desktop tool, not as a web app wrapped in a desktop shell.

The key architecture decision is to separate the product engine from the interface:

```text
Local Product Engine
  -> Desktop UI
  -> CLI
  -> TUI
```

The engine should own repository ingestion, Neural Memory, agent reasoning, task compilation, verification, and local persistence. The UI should only present, approve, edit, and dispatch results.

Chosen stack:
- Tauri desktop shell
- Python local engine for AI, Playwright, repository analysis, and OpenAI calls
- SQLite for local Neural Memory
- Optional CLI and TUI built on the same engine

Why this stack:
- Tauri gives a lighter and more desktop-native shell than Electron.
- Python is strong for OpenAI integration, Playwright automation, file analysis, and fast product iteration.
- SQLite keeps the product local-first and easy to inspect.
- A shared local engine makes it possible to offer desktop, CLI, and TUI without rewriting the core.

Desktop shell:
- Tauri for cross-platform packaging, filesystem permissions, notifications, tray behavior, and native windowing
- React + TypeScript renderer for the interface
- Vite for the frontend build pipeline
- Clean IPC boundary between the desktop UI and the local engine

Local engine:
- Python package responsible for project ingestion, Neural Memory, Desire/Pain/Feedback loop, task compilation, and verification
- Runs as a local sidecar process or command invoked by the Tauri shell
- Exposes a small local command/API surface for the desktop UI and CLI
- Owns all model calls, screenshots, repository indexing, and validation logic

Python engine libraries:
- OpenAI Python SDK for model and vision calls
- Playwright Python for UI observation and screenshots
- GitPython for local repository inspection
- Typer for CLI commands
- Pydantic for typed internal contracts
- SQLModel or SQLAlchemy for SQLite persistence

CLI/TUI path:
- CLI should use the same local engine for commands such as awaken, scan, compile, verify, and history
- TUI can be added later for terminal-first users who want a local product console
- The desktop app should not contain logic that the CLI cannot reuse

Interface direction:
- Keep the desktop interface simple, calm, and product-focused.
- Prioritize a clear current need, evidence, task prompt, and verification status.
- Avoid a heavy dashboard full of charts.
- Make the app feel like a local product console for the codebase.

Repository access:
- Local directory picker for local repositories
- GitHub OAuth or personal access token for remote repositories
- GitHub REST API or GraphQL API for issue, PR, and commit integration

Browser automation:
- Playwright

AI:
- OpenAI Responses API
- OpenAI vision-capable model for UI screenshot understanding

Email:
- Local email draft generation first
- Optional SMTP, Resend, or provider integration later

Notifications:
- Native desktop notifications
- Optional email or GitHub issue delivery

Packaging:
- Tauri bundler for Windows, macOS, and Linux
- Signed installers for Windows and macOS when preparing public release

Future hardening:
- Container or sandboxed subprocess for risky build, test, and code-agent execution
- Permission model for local command execution
- Per-project policy file for allowed commands and blocked paths

## 10. Implementation Order

1. Desktop shell and local project workspace
2. Project ingestion
3. Neural Memory
4. Desire / Pain / Feedback reasoning loop
5. Runtime and vision observation
6. Task Compiler
7. Owner interface
8. Verification Runner
9. Execution Adapter

## Technical North Star

`oh-my-product` should become the product nervous system.

It observes the codebase and UI, remembers product history, reasons through Desire, Pain, and Feedback, compiles the strongest validated pain into a code-agent task, verifies whether the task healed the product, and updates memory for the next loop.
