import type { Pain, ProjectAutoInit, StrategyArtifact } from "../ipc";
import { useI18n } from "../i18n";

type Props = {
  workspaceName: string;
  rootPath: string;
  hasWorkspace: boolean;
  loopRunning: boolean;
  loopState?: string | null;
  initResult?: ProjectAutoInit | null;
  currentPain?: Pain | null;
  pains?: Pain[];
  strategies?: StrategyArtifact[];
  selectedStrategy?: StrategyArtifact | null;
  onRunLoop: () => void;
  onOpenDetails?: () => void;
  onOpenMemory?: () => void;
};

function productTarget(initResult?: ProjectAutoInit | null) {
  return initResult?.product_target || initResult?.productTarget || null;
}

function missingCaps(initResult?: ProjectAutoInit | null) {
  return initResult?.missing_caps || initResult?.missingCaps || [];
}

function candidateNeeds(initResult?: ProjectAutoInit | null) {
  return initResult?.candidate_needs || initResult?.candidateNeeds || [];
}

function aspirations(initResult?: ProjectAutoInit | null) {
  return initResult?.aspirational_needs || initResult?.aspirationalNeeds || [];
}

function refs(strategy?: StrategyArtifact | null) {
  return strategy?.evidenceRefs ?? strategy?.evidence_refs ?? [];
}

function stateLabel(loopState?: string | null, running?: boolean) {
  if (running) return "running";
  return loopState || "ready";
}

function readableState(t: (key: string) => string, value?: string | null) {
  if (!value) return t("common.empty");
  const key = `state.${value}`;
  const translated = t(key);
  return translated === key ? value.replace(/_/g, " ") : translated;
}

function recommendationCountLabel(locale: string, count: number) {
  if (locale === "zh") return `${count} 条推荐`;
  return `${count} ${count === 1 ? "recommendation" : "recommendations"}`;
}

function Empty({ children }: { children: string }) {
  return <p className="analysis-copy empty-copy">{children}</p>;
}

export default function OverviewPage({
  workspaceName,
  rootPath,
  hasWorkspace,
  loopRunning,
  loopState,
  initResult,
  currentPain,
  pains = [],
  strategies = [],
  selectedStrategy,
  onRunLoop,
  onOpenDetails,
  onOpenMemory,
}: Props) {
  const { t, locale } = useI18n();
  const zh = locale === "zh";
  const target = productTarget(initResult);
  const caps = missingCaps(initResult);
  const needs = candidateNeeds(initResult);
  const aspirationRows = aspirations(initResult);
  const activeStrategy = selectedStrategy ?? strategies[0] ?? null;
  const evidenceRows = refs(activeStrategy);

  return (
    <section className="dashboard-page" aria-label={t("overview.projectOverview")}>
      <div className="dashboard-grid">
        <main className="dashboard-main-col">
          <section className="dash-card assessment-card">
            <div className="card-title-row">
              <div>
                <h1>{t("overview.projectOverview")}</h1>
                <span className="label-pill blue">{t("overview.detailMode")}</span>
              </div>
              <button className="btn-secondary" onClick={onOpenDetails} disabled={!hasWorkspace}>{t("shell.runDetails")}</button>
            </div>
            <div className="assessment-layout">
              <div className="assessment-claim">
                <p className="muted">{t("overview.currentWorkspace")}</p>
                <h2>{hasWorkspace ? workspaceName : t("overview.noWorkspaceSelected")}</h2>
                <div className="progress-line">
                  <span>{t("overview.workflowState")}</span>
                  <strong>{readableState(t, stateLabel(loopState, loopRunning))}</strong>
                  <div className="bar"><i style={{ width: loopRunning ? "55%" : activeStrategy ? "100%" : "12%" }} /></div>
                </div>
              </div>
              <div className="self-description">
                <p className="field-label">{t("overview.productVision")}</p>
                <p>{target || t("overview.noDesire")}</p>
                <div className="desktop-action-row mt-3">
                  <button className="btn-primary" onClick={onRunLoop} disabled={!hasWorkspace || loopRunning}>{loopRunning ? t("overview.running") : t("overview.runWorkflow")}</button>
                  <button className="btn-secondary" onClick={onOpenMemory} disabled={!hasWorkspace}>{t("overview.memoryLink")}</button>
                </div>
              </div>
            </div>
          </section>

          <section className="dash-card actions-card">
            <div className="card-heading"><span className="round-icon green">◆</span><h2>{t("overview.flowSummary")}</h2><a>{recommendationCountLabel(locale, strategies.length)}</a></div>
            <div className="action-grid">
              <article className="action-tile">
                <span className="action-number">01</span>
                <h3>{t("primary.desireTitle")}</h3>
                <p>{target || t("overview.noDesireLoading")}</p>
                <div className="action-meta"><span className="gain-mid">{t("overview.aspirations")} {aspirationRows.length}</span></div>
              </article>
              <article className="action-tile">
                <span className="action-number">02</span>
                <h3>{t("primary.painTitle")}</h3>
                <p>{currentPain?.description || currentPain?.title || t("overview.noPainLoading")}</p>
                <div className="action-meta"><span className="gain-mid">{t("overview.pains")} {pains.length}</span></div>
              </article>
              <article className="action-tile">
                <span className="action-number">03</span>
                <h3>{t("primary.feedbackTitle")}</h3>
                <p>{currentPain?.feedback_decision || t("overview.noFeedbackDecision")}</p>
                <div className="action-meta"><span className="gain-mid">{t("overview.calibration")}</span></div>
              </article>
              <article className="action-tile">
                <span className="action-number">04</span>
                <h3>{t("strategyDetails.strategy")}</h3>
                <p>{activeStrategy?.summary || t("overview.noStrategy")}</p>
                <div className="action-meta"><span className="gain-mid">{t("overview.references")} {evidenceRows.length}</span></div>
              </article>
            </div>
          </section>

          <section className="dash-card event-card">
            <div className="event-tabs"><button className="active">{t("runDetails.evidence")}</button><span /><button className="select-like">{t("runDetails.transparent")}</button></div>
            <div className="event-table" role="table">
              {evidenceRows.length ? evidenceRows.slice(0, 6).map((ref, index) => (
                <div role="row" key={`${ref.kind}-${ref.uri}-${index}`}><time>{ref.kind}</time><strong>{ref.claim || ref.uri}</strong><span>{ref.weight ?? t("common.traceableSource")}</span></div>
              )) : <div role="row"><time>—</time><strong>{t("overview.noStrategyEvidence")}</strong><span>{t("common.empty")}</span></div>}
            </div>
          </section>
        </main>

        <aside className="dashboard-side-col">
          <section className="dash-card health-card">
            <div className="card-heading"><span className="round-icon green">●</span><h2>{t("overview.workspace")}</h2></div>
            <div className="health-score"><strong>{hasWorkspace ? "ON" : "—"}</strong></div>
            <p title={rootPath}>{rootPath || t("overview.workspaceHint")}</p>
            <div className="health-foot"><span>{t("overview.missingCaps")}<br/><b>{caps.length}</b></span><span>{t("overview.candidateNeeds")}<br/><b>{needs.length}</b></span></div>
          </section>

          <section className="dash-card activity-card">
            <h2>{t("overview.detailLinks")}</h2>
            <ul>
              <li><i className="blue"/><span>{t("overview.detailLink1")}</span><time>{zh ? "详情" : "details"}</time></li>
              <li><i className="blue"/><span>{t("overview.detailLink2")}</span><time>{zh ? "历史" : "history"}</time></li>
              <li><i className="blue"/><span>{t("overview.detailLink3")}</span><time>{zh ? "主工作台" : "main workspace"}</time></li>
            </ul>
          </section>

          <section className="dash-card activity-card">
            <h2>{t("overview.strategies")}</h2>
            {strategies.length ? <ul>{strategies.slice(0, 5).map((strategy) => <li key={strategy.id}><i className="blue"/><span>{strategy.title}</span><time>{readableState(t, strategy.status)}</time></li>)}</ul> : <Empty>{t("overview.noRealStrategies")}</Empty>}
          </section>
        </aside>
      </div>
    </section>
  );
}
