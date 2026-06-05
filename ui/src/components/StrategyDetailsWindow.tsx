import { useEffect, useMemo, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  listPains,
  listStrategies,
  normalizeError,
  type OwnerFacingError,
  type Pain,
  type StrategyArtifact,
} from "../ipc";
import { useI18n } from "../i18n";

type StrategyDetailsContext = {
  projectId: number;
  rootPath: string;
  workspaceName: string;
  strategyId?: number | null;
};

const STRATEGY_DETAILS_CONTEXT_KEY = "oh-my-product.strategyDetailsContext";

function basename(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || "Workspace";
}

function strategyIdentity(strategy: StrategyArtifact) {
  return strategy.strategyId ?? strategy.strategy_id ?? strategy.id;
}

function evidenceRefs(strategy?: StrategyArtifact | null) {
  return strategy?.evidenceRefs ?? strategy?.evidence_refs ?? [];
}

function painId(strategy?: StrategyArtifact | null) {
  return strategy?.painId ?? strategy?.pain_id ?? null;
}

function createdAt(strategy?: StrategyArtifact | null) {
  return strategy?.createdAt ?? strategy?.created_at ?? null;
}

function readStoredContext(): StrategyDetailsContext | null {
  try {
    const raw = window.localStorage.getItem(STRATEGY_DETAILS_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StrategyDetailsContext>;
    if (!parsed.projectId || !parsed.rootPath) return null;
    return {
      projectId: parsed.projectId,
      rootPath: parsed.rootPath,
      workspaceName: parsed.workspaceName || basename(parsed.rootPath),
      strategyId: parsed.strategyId ?? null,
    };
  } catch {
    return null;
  }
}

function EmptyState({ onRevealMain }: { onRevealMain: () => void }) {
  const { t } = useI18n();
  return (
    <main className="strategy-details-window">
      <section className="strategy-details-card strategy-details-empty">
        <p className="strategy-details-kicker">{t("strategyDetails.windowTitle")}</p>
        <h1>{t("strategyDetails.emptyTitle")}</h1>
        <p>{t("strategyDetails.emptyCopy")}</p>
        <button className="btn-primary" onClick={onRevealMain}>{t("strategyDetails.backToCompiler")}</button>
      </section>
    </main>
  );
}

export default function StrategyDetailsWindow() {
  const { t } = useI18n();
  const [context, setContext] = useState<StrategyDetailsContext | null>(() => readStoredContext());
  const [strategies, setStrategies] = useState<StrategyArtifact[]>([]);
  const [pains, setPains] = useState<Pain[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<OwnerFacingError | null>(null);

  function readableState(value?: string | null) {
    if (!value) return t("common.empty");
    const key = `state.${value}`;
    const translated = t(key);
    return translated === key ? value.replace(/_/g, " ") : translated;
  }

  const selectedStrategy = useMemo(() => {
    if (!strategies.length) return null;
    if (context?.strategyId == null) return null;
    return strategies.find((strategy) => strategyIdentity(strategy) === context.strategyId) ?? null;
  }, [context?.strategyId, strategies]);

  const relatedPain = useMemo(() => {
    const id = painId(selectedStrategy);
    if (id == null) return null;
    return pains.find((pain) => pain.id === id) ?? null;
  }, [pains, selectedStrategy]);

  const refs = evidenceRefs(selectedStrategy);

  async function revealMain() {
    const main = await WebviewWindow.getByLabel("main").catch(() => null);
    await main?.show().catch(() => undefined);
    await main?.setFocus().catch(() => undefined);
  }

  async function load(nextContext = context) {
    if (!nextContext?.projectId) return;
    setLoading(true);
    setError(null);
    try {
      const [nextStrategies, nextPains] = await Promise.all([
        listStrategies(nextContext.projectId, null),
        listPains(nextContext.projectId, undefined),
      ]);
      setStrategies(nextStrategies);
      setPains(nextPains);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(context);
  }, [context?.projectId, context?.strategyId]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void listen<StrategyDetailsContext>("strategy-details-context", ({ payload }) => {
      const next = {
        ...payload,
        workspaceName: payload.workspaceName || basename(payload.rootPath),
        strategyId: payload.strategyId ?? null,
      };
      window.localStorage.setItem(STRATEGY_DETAILS_CONTEXT_KEY, JSON.stringify(next));
      setContext(next);
    }).then((fn) => { unlisten = fn; }).catch(() => undefined);
    return () => { unlisten?.(); };
  }, []);

  if (!context) return <EmptyState onRevealMain={() => { void revealMain(); }} />;

  return (
    <main className="strategy-details-window">
      <header className="strategy-details-titlebar">
        <div>
          <p className="strategy-details-kicker">{t("strategyDetails.windowTitle")}</p>
          <h1>{selectedStrategy?.title || t("strategyDetails.waiting")}</h1>
          <span title={context.rootPath}>{context.workspaceName || basename(context.rootPath)} · {context.rootPath}</span>
        </div>
        <div className="strategy-details-actions">
          <button className="btn-secondary" onClick={() => { void load(); }} disabled={loading}>{loading ? t("common.loading") : t("common.refresh")}</button>
          <button className="btn-primary" onClick={() => { void revealMain(); }}>{t("strategyDetails.backToCompiler")}</button>
        </div>
      </header>

      {error && <section className="result-banner result-error" role="alert"><b>{error.message}</b><p>{error.recovery}</p></section>}

      <section className="strategy-details-grid">
        <article className="strategy-details-card strategy-details-summary">
          <div className="strategy-details-card-head">
            <span>{t("strategyDetails.summary")}</span>
            <b>{readableState(selectedStrategy?.status)}</b>
          </div>
          <h2>{selectedStrategy?.summary || t("overview.noRealStrategies")}</h2>
          <p>{selectedStrategy?.decisionSummary || selectedStrategy?.decision_summary || relatedPain?.description || t("strategyDetails.noPainCopy")}</p>
          <div className="strategy-details-meta-row">
            <span>{t("strategyDetails.priority")} <b>{selectedStrategy?.priority ?? "—"}</b></span>
            <span>{t("strategyDetails.evidence")} <b>{refs.length}</b></span>
            <span>{t("strategyDetails.created")} <b>{createdAt(selectedStrategy) || "—"}</b></span>
          </div>
        </article>

        <article className="strategy-details-card">
          <div className="strategy-details-card-head"><span>{t("strategyDetails.painFeedback")}</span><b>{readableState(relatedPain?.status)}</b></div>
          <h3>{relatedPain?.title || t("strategyDetails.noPain")}</h3>
          <p>{relatedPain?.consequence || relatedPain?.description || t("strategyDetails.noPainCopy")}</p>
          <div className="strategy-details-tags">
            {(relatedPain?.flags?.length ? relatedPain.flags : [relatedPain?.feedback_decision || t("strategyDetails.waitingOwner")])
              .filter(Boolean)
              .slice(0, 4)
              .map((tag) => <span key={tag}>{tag}</span>)}
          </div>
        </article>

        <article className="strategy-details-card strategy-details-evidence">
          <div className="strategy-details-card-head"><span>{t("strategyDetails.evidenceRefs")}</span><b>{refs.length}</b></div>
          <div className="strategy-details-table" role="table">
            {refs.length ? refs.slice(0, 8).map((ref, index) => (
              <div role="row" key={`${ref.kind}-${ref.uri}-${index}`}>
                <time>{ref.kind}</time>
                <strong>{ref.claim || ref.uri}</strong>
                <span>{ref.weight != null ? `${Math.round(ref.weight * 100)}%` : t("desktop.details.source")}</span>
              </div>
            )) : <div role="row"><time>—</time><strong>{t("task.noSources")}</strong><span>{t("common.empty")}</span></div>}
          </div>
        </article>

        <article className="strategy-details-card">
          <div className="strategy-details-card-head"><span>{t("strategyDetails.chain")}</span><b>{t("strategyDetails.chainValue")}</b></div>
          <ol className="strategy-details-chain">
            <li><span>{t("strategyDetails.desire")}</span><p>{t("strategyDetails.desireCopy")}</p></li>
            <li><span>{t("strategyDetails.pain")}</span><p>{relatedPain?.title || t("strategyDetails.waitPain")}</p></li>
            <li><span>{t("strategyDetails.strategy")}</span><p>{selectedStrategy?.title || t("strategyDetails.waitStrategy")}</p></li>
          </ol>
        </article>
      </section>
    </main>
  );
}
