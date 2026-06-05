import { useMemo, useState } from "react";
import { compileStrategy, type ActionableImprovement, normalizeError, type CompiledTask, type OwnerFacingError, type Pain, type ProjectAutoInit, type StrategyArtifact } from "../ipc";
import { useI18n } from "../i18n";

type Props = {
  workspaceName: string;
  rootPath: string;
  hasWorkspace: boolean;
  loopRunning: boolean;
  loopState?: string | null;
  initResult?: ProjectAutoInit | null;
  currentPain?: Pain | null;
  strategies?: StrategyArtifact[];
  selectedStrategy?: StrategyArtifact | null;
  compiledTask?: CompiledTask | null;
  actionableImprovements?: ActionableImprovement[];
  onSelectStrategy?: (strategy: StrategyArtifact) => void;
  onRunLoop: () => void;
  onCancelLoop: () => void;
  onOpenSettings: () => void;
  onOpenDetails?: (strategy?: StrategyArtifact | null) => void;
  onResumeTask?: (improvementId: number) => void;
  onCompiled?: (task: CompiledTask, improvementId: number) => void;
};

type IconKind = "home" | "target" | "spark" | "play" | "evidence" | "action" | "settings";

function MiniIcon({ kind }: { kind: IconKind }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<IconKind, JSX.Element> = {
    home: <><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-7h6v7"/></>,
    target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
    spark: <><path d="M13 2 4 14h7l-1 8 10-13h-7l0-7Z"/></>,
    play: <><path d="m8 5 11 7-11 7V5Z"/></>,
    evidence: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h3"/></>,
    action: <><path d="M12 3v7l4 2"/><circle cx="12" cy="12" r="9"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 .9-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1Z"/></>,
  };
  return <svg className="mini-icon" viewBox="0 0 24 24" aria-hidden="true" {...common}>{paths[kind]}</svg>;
}

function projectTarget(initResult?: ProjectAutoInit | null) {
  return initResult?.product_target || initResult?.productTarget || null;
}

function strategyId(strategy: StrategyArtifact) {
  return strategy.strategyId ?? strategy.strategy_id ?? strategy.id;
}

function evidenceCount(strategy?: StrategyArtifact | null) {
  return (strategy?.evidenceRefs ?? strategy?.evidence_refs ?? []).length;
}

function evidenceRefs(strategy?: StrategyArtifact | null, task?: CompiledTask | null) {
  return task?.evidenceRefs ?? task?.evidence_refs ?? strategy?.evidenceRefs ?? strategy?.evidence_refs ?? [];
}

function evidenceLabel(ref: ReturnType<typeof evidenceRefs>[number]) {
  return ref.sourcePath || ref.source_path || ref.uri;
}

function readableState(t: (key: string) => string, state?: string | null, running?: boolean) {
  if (running) return t("strategyCompiler.state.running");
  if (!state) return t("strategyCompiler.state.waiting");
  const key = `strategyCompiler.state.${state}`;
  const translated = t(key);
  return translated === key ? state : translated;
}

function commonStateText(t: (key: string) => string, value?: string | null) {
  if (!value) return t("state.pending");
  const normalized = value.toLowerCase();
  const labels: Record<string, string> = {
    pending: t("state.pending"),
    ready: t("state.ready"),
    waiting: t("state.waiting"),
    blocked: t("state.blocked"),
    available: t("state.available"),
    done: t("state.done"),
    active: t("state.active"),
    running: t("state.running"),
    success: t("state.done"),
    empty: t("common.empty"),
    compile: t("strategyCompiler.promptPendingTag"),
    draft: t("state.pending"),
    ready_to_dispatch: t("state.ready"),
  };
  return labels[normalized] ?? value.replace(/_/g, " ");
}

function currentActionText(t: (key: string) => string, value?: string | null) {
  if (!value || value === "none") return t("task.currentAction.none");
  const normalized = value.toLowerCase();
  const labels: Record<string, string> = {
    preview_dispatch_payload: t("task.currentAction.previewDispatchPayload"),
    run_verification: t("task.currentAction.runVerification"),
    record_owner_decision: t("task.currentAction.recordOwnerDecision"),
    review_follow_up: t("task.currentAction.reviewFollowUp"),
    revise_handoff: t("task.currentAction.reviseHandoff"),
    correct_direction: t("task.currentAction.correctDirection"),
  };
  return labels[normalized] ?? value.replace(/_/g, " ");
}

function nextUserAction(t: (key: string) => string, hasWorkspace: boolean, running: boolean, hasStrategy: boolean, hasPrompt: boolean) {
  if (!hasWorkspace) return { step: "1", title: t("strategyCompiler.stepAddProjectTitle"), copy: t("strategyCompiler.stepAddProjectCopy") };
  if (running) return { step: "2", title: t("strategyCompiler.stepRunningTitle"), copy: t("strategyCompiler.stepRunningCopy") };
  if (!hasStrategy) return { step: "2", title: t("strategyCompiler.stepAnalyzeTitle"), copy: t("strategyCompiler.stepAnalyzeCopy") };
  if (!hasPrompt) return { step: "3", title: t("strategyCompiler.stepCompileTitle"), copy: t("strategyCompiler.stepCompileCopy") };
  return { step: "✓", title: t("strategyCompiler.stepReadyTitle"), copy: t("strategyCompiler.stepReadyCopy") };
}

function EmptyLine({ children }: { children: string }) {
  return <p className="analysis-copy empty-copy">{children}</p>;
}

export default function StrategyCompilerPage({
  workspaceName,
  rootPath,
  hasWorkspace,
  loopRunning,
  loopState,
  initResult,
  currentPain,
  strategies = [],
  selectedStrategy,
  compiledTask,
  actionableImprovements = [],
  onSelectStrategy,
  onRunLoop,
  onCancelLoop,
  onOpenSettings,
  onOpenDetails,
  onResumeTask,
  onCompiled,
}: Props) {
  const { t, locale } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<OwnerFacingError | null>(null);
  const target = projectTarget(initResult);
  const recommended = selectedStrategy ?? null;
  const sortedStrategies = useMemo(() => strategies.slice().sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)), [strategies]);
  const status = readableState(t, loopState, loopRunning);
  const brief = compiledTask?.implementationBrief ?? compiledTask?.implementation_brief ?? compiledTask?.prompt ?? null;
  const sources = evidenceRefs(recommended, compiledTask);
  const sourceCount = sources.length;
  const nextAction = nextUserAction(t, hasWorkspace, loopRunning, !!recommended, !!brief);
  const actionable = actionableImprovements.filter((item) => {
    const lifecycle = item.lifecycleState ?? item.lifecycle_state ?? item.status;
    const currentAction = item.currentAction ?? item.current_action ?? "none";
    return !["closed", "owner_approved", "owner_ignored"].includes(String(lifecycle)) && currentAction !== "none";
  });

  async function copyPrompt() {
    if (!brief) return;
    await navigator.clipboard.writeText(brief);
  }

  async function handleCompile() {
    if (!recommended) return;
    setLoading(true);
    setError(null);
    try {
      const result = await compileStrategy(strategyId(recommended), locale);
      onCompiled?.(result.task, result.improvementId ?? result.improvement_id);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="dashboard-page strategy-home" aria-label="Strategy home">
      <div className="dashboard-grid">
        <main className="dashboard-main-col">
          <section className="dash-card assessment-card strategy-command-card">
            <div className="card-title-row">
              <div>
                <p className="console-kicker">{t("strategyCompiler.kicker")}</p>
                <h1>{t("strategyCompiler.title")}</h1>
                <span className="label-pill blue">{t("strategyCompiler.badge")}</span>
              </div>
              <button className="btn-secondary icon-label-button compact icon-only-button" onClick={onOpenSettings} aria-label={t("command.settings")} title={t("command.settings")}><MiniIcon kind="settings" /></button>
            </div>
            <div className="onboarding-strip" aria-label="How to use oh-my-product">
              <div className={hasWorkspace ? "done" : "active"}><b>1</b><span>{t("strategyCompiler.onboardingAdd")}</span><small>{t("strategyCompiler.onboardingAddCopy")}</small></div>
              <div className={loopRunning ? "active" : recommended ? "done" : ""}><b>2</b><span>{t("strategyCompiler.onboardingAnalyze")}</span><small>{t("strategyCompiler.onboardingAnalyzeCopy")}</small></div>
              <div className={brief ? "done" : recommended ? "active" : ""}><b>3</b><span>{t("strategyCompiler.onboardingPrompt")}</span><small>{t("strategyCompiler.onboardingPromptCopy")}</small></div>
            </div>
            <div className="assessment-layout">
              <div className="assessment-claim">
                <p className="muted">{t("strategyCompiler.whatNow")}</p>
                <div className="next-action-callout">
                  <strong>{nextAction.step}</strong>
                  <span><b>{nextAction.title}</b>{nextAction.copy}</span>
                </div>
                <p className="muted mt-3">{t("strategyCompiler.currentWorkspace")}</p>
                <h2>{hasWorkspace ? workspaceName : t("strategyCompiler.noWorkspace")}</h2>
                <div className="progress-line">
                  <span>{t("strategyCompiler.currentState")}</span>
                  <strong>{status}</strong>
                  <div className="bar"><i style={{ width: recommended ? "100%" : loopRunning ? "55%" : "0%" }} /></div>
                </div>
              </div>
              <div className="self-description">
                <p className="field-label">{t("strategyCompiler.productVision")}</p>
                <p>{target || t("strategyCompiler.targetFallback")}</p>
                <div className="desktop-action-row mt-3">
                  <button onClick={onRunLoop} disabled={!hasWorkspace || loopRunning || loading} className="btn-primary">{loopRunning ? t("strategyCompiler.runningLoop") : recommended ? t("strategyCompiler.rerunLoop") : t("strategyCompiler.runLoop")}</button>
                  <button onClick={loopRunning ? onCancelLoop : () => (recommended && onOpenDetails ? onOpenDetails(recommended) : onOpenSettings())} className="btn-secondary icon-label-button" disabled={!hasWorkspace || (!loopRunning && !recommended)} aria-label={loopRunning ? t("common.cancel") : t("strategyCompiler.openDetails")} title={loopRunning ? t("common.cancel") : t("strategyCompiler.openDetails")}><span aria-hidden="true">{loopRunning ? "✕" : "↗"}</span><span>{loopRunning ? t("common.cancel") : t("strategyCompiler.detailsShort")}</span></button>
                </div>
              </div>
            </div>
          </section>

          <section className="dash-card actions-card strategy-main-card">
            <div className="card-heading"><span className="round-icon green"><MiniIcon kind="target" /></span><h2>{t("strategyCompiler.recommendedTitle")}</h2><a>{sortedStrategies.length ? t("strategyCompiler.optionCount").replace("{count}", String(sortedStrategies.length)) : t("strategyCompiler.waitingAnalysis")}</a></div>
            <p className="analysis-copy">{t("strategyCompiler.recommendedHelp")}</p>
            {sortedStrategies.length ? (
              <div className="action-grid strategy-grid">
                {sortedStrategies.slice(0, 4).map((strategy, index) => {
                  const selected = strategyId(strategy) === (recommended ? strategyId(recommended) : -1);
                  return (
                    <article key={strategyId(strategy)} className={`action-tile strategy-tile ${selected ? "selected" : ""}`}>
                      <span className="action-number">{index + 1}</span>
                      <h3>{strategy.title}</h3>
                      <p>{strategy.summary}</p>
                      <div className="action-meta"><span className="gain-mid">{t("strategyCompiler.priority").replace("{priority}", String(strategy.priority ?? "—"))}</span><span>{selected ? t("strategyCompiler.selected") : t("strategyCompiler.available")}</span></div>
                      <div className="strategy-tile-actions">
                        <button onClick={() => onSelectStrategy?.(strategy)} disabled={selected} aria-label={selected ? t("strategyCompiler.selected") : t("strategyCompiler.selectThis")}>{selected ? t("strategyCompiler.selected") : t("strategyCompiler.selectThis")} <MiniIcon kind="play" /></button>
                        <button type="button" className="strategy-detail-link icon-label-button" onClick={() => onOpenDetails?.(strategy)} aria-label={t("strategyCompiler.openDetails")} title={t("strategyCompiler.openDetails")}><span aria-hidden="true">↗</span><span>{t("strategyCompiler.detailsShort")}</span></button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-guidance-grid">
                <article><b>{t("strategyCompiler.emptyGuide1Title")}</b><span>{t("strategyCompiler.emptyGuide1Copy")}</span></article>
                <article><b>{t("strategyCompiler.emptyGuide2Title")}</b><span>{t("strategyCompiler.emptyGuide2Copy")}</span></article>
                <article><b>{t("strategyCompiler.emptyGuide3Title")}</b><span>{t("strategyCompiler.emptyGuide3Copy")}</span></article>
              </div>
            )}
          </section>

          <section className="dash-card event-card strategy-inbox-card">
            <div className="card-heading">
              <span className="round-icon green"><MiniIcon kind="action" /></span>
              <h2>{t("strategyCompiler.readyAnswerTitle")}</h2>
              <a>{brief ? t("strategyCompiler.promptReady") : recommended ? t("strategyCompiler.waitingCompile") : t("strategyCompiler.waitingStrategy")}</a>
            </div>
            <p className="analysis-copy">{t("strategyCompiler.readyAnswerHelp")}</p>
            <div className="event-table strategy-brief-table" role="table">
               <div role="row"><time>{t("strategyCompiler.biggestProblem")}</time><strong>{currentPain?.title || currentPain?.description || t("strategyCompiler.biggestProblemCopy")}</strong><span>{commonStateText(t, currentPain?.status)}</span></div>
               <div role="row"><time>{t("strategyCompiler.recommendedStrategy")}</time><strong>{recommended?.title || t("strategyCompiler.recommendedStrategyCopy")}</strong><span>{recommended ? `P${recommended.priority ?? "—"}` : t("common.empty")}</span></div>
               <div role="row"><time>{t("strategyCompiler.evidenceSource")}</time><strong>{sources[0] ? evidenceLabel(sources[0]) : t("strategyCompiler.evidenceBlocked")}</strong><span>{sourceCount ? `${sourceCount} ${t("common.references")}` : t("state.blocked")}</span></div>
               <div role="row"><time>{t("strategyCompiler.copyablePrompt")}</time><strong>{brief ? t("strategyCompiler.promptReadyCopy") : t("strategyCompiler.promptPendingCopy")}</strong><span>{brief ? `${sourceCount} ${t("common.references")}` : t("strategyCompiler.promptPendingTag")}</span></div>
            </div>
            {sources.length > 0 && (
              <ul className="analysis-list evidence-chain compact-evidence-list">
                {sources.slice(0, 3).map((ref, index) => (
                  <li key={`${ref.kind}-${ref.uri}-${index}`}>
                    <strong>{ref.kind} · {evidenceLabel(ref)}</strong>
                    <span>{ref.snippet || ref.hash || t("common.traceableSource")}</span>
                  </li>
                ))}
              </ul>
            )}
            {brief ? (
              <>
                <textarea
                  aria-label="Implementation prompt preview"
                  value={brief}
                  readOnly
                  className="console-prompt-editor"
                  spellCheck={false}
                />
                <div className="inline-actions">
                  <button onClick={copyPrompt} className="btn-primary">{t("strategyCompiler.copyPromptAction")}</button>
                  <button onClick={() => onOpenDetails?.(recommended)} className="btn-secondary icon-label-button" disabled={!recommended} aria-label={t("strategyCompiler.openDetails")} title={t("strategyCompiler.openDetails")}><span aria-hidden="true">↗</span><span>{t("strategyCompiler.openDetails")}</span></button>
                </div>
              </>
            ) : (
              <EmptyLine>{t("strategyCompiler.answerEmptyCopy")}</EmptyLine>
            )}
          </section>

          <section className="dash-card event-card strategy-brief-card">
            <div className="event-tabs"><button className="active">{t("strategyCompiler.generatePromptTab")}</button><span /> <button className="select-like">{t("strategyCompiler.handoffTarget")}</button><button onClick={handleCompile} disabled={!recommended || loading}>{loading ? t("strategyCompiler.generatingPrompt") : t("strategyCompiler.generatePrompt")}</button></div>
            <p className="analysis-copy">{t("strategyCompiler.generatePromptHelp")}</p>
            <div className="event-table strategy-brief-table" role="table">
              {recommended ? (
                <>
                  <div role="row"><time>{t("strategyCompiler.selected")}</time><strong>{recommended.title}</strong><span>{commonStateText(t, recommended.status)}</span></div>
                  <div role="row"><time>{t("strategyCompiler.whatToDo")}</time><strong>{recommended.decisionSummary || recommended.decision_summary || recommended.summary}</strong><span>{t("common.summary")}</span></div>
                  <div role="row"><time>{t("strategyCompiler.nextStep")}</time><strong>{t("strategyCompiler.nextStepCopy")}</strong><span>{t("state.ready")}</span></div>
                </>
              ) : <div role="row"><time>—</time><strong>{t("strategyCompiler.waitingCompileCopy")}</strong><span>{t("common.empty")}</span></div>}
            </div>
            {error && <p className="result-banner result-error mt-2">{error.message} {error.recovery}</p>}
          </section>

          <section className="dash-card event-card strategy-brief-card">
            <div className="card-heading"><span className="round-icon green"><MiniIcon kind="action" /></span><h2>{t("task.inboxTitle")}</h2><a>{String(actionable.length)}</a></div>
            <p className="analysis-copy">{t("task.inboxHelp")}</p>
            <div className="event-table strategy-brief-table strategy-task-table" role="table">
              {actionable.length ? actionable.slice(0, 6).map((item) => {
                const lifecycle = item.lifecycleState ?? item.lifecycle_state ?? item.status;
                const currentAction = item.currentAction ?? item.current_action ?? "none";
                const improvementId = item.improvementId ?? item.improvement_id ?? item.id;
                return (
                  <div role="row" key={improvementId} className="strategy-task-row">
                    <time>{currentActionText(t, currentAction)}</time>
                    <strong>{item.title}</strong>
                    <span>{commonStateText(t, lifecycle)}</span>
                    <button className="text-link" onClick={() => onResumeTask?.(improvementId)}>{t("task.resumeAction")}</button>
                  </div>
                );
              }) : <div role="row"><time>—</time><strong>{t("task.inboxEmpty")}</strong><span>{t("common.empty")}</span></div>}
            </div>
          </section>
        </main>

        <aside className="dashboard-side-col">
          <section className="dash-card health-card">
            <div className="card-heading"><span className="round-icon green"><MiniIcon kind="spark" /></span><h2>{t("strategyCompiler.recommendedStrategy")}</h2></div>
            <div className="health-score"><strong>{recommended ? recommended.priority : "—"}</strong><span>/5</span></div>
            <p>{recommended ? recommended.summary : t("strategyCompiler.healthWaiting")}</p>
            <div className="health-foot"><span>{t("strategyCompiler.workspaceLabel")}<br/><b>{hasWorkspace ? t("strategyCompiler.workspaceSelected") : t("strategyCompiler.workspaceMissing")}</b></span><span>{t("strategyCompiler.pathLabel")}<br/><b title={rootPath}>{rootPath ? t("strategyCompiler.pathLoaded") : t("strategyCompiler.pathMissing")}</b></span></div>
          </section>

          <section className="dash-card activity-card">
            <h2>{t("strategyCompiler.detailsTitle")}</h2>
            <ul>
              <li><i className="blue"/><span>{t("strategyCompiler.detailsLink1")}</span><time>{t("common.flow")}</time></li>
              <li><i className="blue"/><span>{t("strategyCompiler.detailsLink2")}</span><time>{t("common.history")}</time></li>
            </ul>
            <button className="text-link icon-label-button compact" onClick={() => onOpenDetails?.(recommended)} disabled={!hasWorkspace || !recommended} aria-label={t("strategyCompiler.openDetails")} title={t("strategyCompiler.openDetails")}><span aria-hidden="true">↗</span><span>{t("strategyCompiler.openDetails")}</span></button>
          </section>
        </aside>
      </div>
    </section>
  );
}
