import { useEffect, useMemo, useState } from "react";
import { emitTo, listen } from "@tauri-apps/api/event";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  autoInitProject,
  listStrategies,
  loopStatus,
  normalizeError,
  runLoop,
  type LoopStatus,
  type OwnerFacingError,
  type ProjectAutoInit,
  type StrategyArtifact,
} from "../ipc";
import { useI18n } from "../i18n";

type StrategyPickerContext = {
  projectId: number;
  path: string;
  strategyId?: number | null;
  runId?: number | null;
};

type ProjectSelectedPayload = { projectId: number; path: string; strategyId?: number | null; runId?: number | null };

const STRATEGY_PICKER_CONTEXT_KEY = "oh-my-product.strategyPickerContext";
const PENDING_PROJECT_SELECTION_KEY = "oh-my-product.pendingProjectSelection";
const PENDING_STRATEGY_SELECTION_KEY = "oh-my-product.pendingStrategySelection";
const PROPOSAL_REVIEW_CONTEXT_KEY = "oh-my-product.proposalReviewContext";

function basename(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || "Workspace";
}

function strategyIdentity(strategy: StrategyArtifact) {
  return strategy.strategyId ?? strategy.strategy_id ?? strategy.id;
}

function evidenceCount(strategy?: StrategyArtifact | null) {
  return (strategy?.evidenceRefs ?? strategy?.evidence_refs ?? []).length;
}

function readablePickerState(t: (key: string) => string, value?: string | null) {
  if (!value) return t("common.starting");
  const normalized = value.toLowerCase();
  const labels: Record<string, string> = {
    running: t("state.running"),
    ready: t("state.ready"),
    waiting: t("state.waiting"),
    blocked: t("state.blocked"),
    generating: t("strategyPicker.generatingTitle"),
    starting: t("common.starting"),
  };
  return labels[normalized] ?? value.replace(/_/g, " ");
}

function readContext(): StrategyPickerContext | null {
  try {
    const raw = window.localStorage.getItem(STRATEGY_PICKER_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StrategyPickerContext>;
    if (!parsed.projectId || !parsed.path) return null;
    return { projectId: parsed.projectId, path: parsed.path, strategyId: parsed.strategyId ?? null, runId: parsed.runId ?? null };
  } catch {
    return null;
  }
}
function loopDone(status: LoopStatus) {
  return status.state !== "running";
}

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function openProposalReview(context: StrategyPickerContext) {
  const locale = window.localStorage.getItem("omp.locale");
  const title = locale === "zh" ? "未采纳提议" : "Rejected ideas";
  window.localStorage.setItem(PROPOSAL_REVIEW_CONTEXT_KEY, JSON.stringify(context));
  let win = await WebviewWindow.getByLabel("proposal-review").catch(() => null);
  if (!win) {
    win = new WebviewWindow("proposal-review", {
      url: "/",
      title,
      width: 820,
      height: 560,
      minWidth: 720,
      minHeight: 480,
      center: true,
      focus: true,
      visible: true,
      resizable: true,
    });
  }
  await win.show().catch(() => undefined);
  await win.center().catch(() => undefined);
  await win.setFocus().catch(() => undefined);
  window.setTimeout(() => {
    void emitTo("proposal-review", "proposal-review-context", context).catch(() => undefined);
  }, 120);
}


async function revealMain(payload: ProjectSelectedPayload) {
  window.localStorage.setItem(PENDING_PROJECT_SELECTION_KEY, JSON.stringify(payload));
  window.localStorage.setItem(PENDING_STRATEGY_SELECTION_KEY, JSON.stringify({ strategyId: payload.strategyId ?? null }));
  await emitTo("main", "project-selected", payload).catch(() => undefined);
  await emitTo("main", "strategy-selected", { strategyId: payload.strategyId ?? null }).catch(() => undefined);
  const main = await WebviewWindow.getByLabel("main").catch(() => null);
  await main?.show().catch(() => undefined);
  await main?.center().catch(() => undefined);
  await main?.setFocus().catch(() => undefined);
  window.setTimeout(() => {
    void emitTo("main", "project-selected", payload).catch(() => undefined);
    void emitTo("main", "strategy-selected", { strategyId: payload.strategyId ?? null }).catch(() => undefined);
  }, 120);
}

export default function StrategyPickerWindow() {
  const { t, locale } = useI18n();
  const [context, setContext] = useState<StrategyPickerContext | null>(() => readContext());
  const [strategies, setStrategies] = useState<StrategyArtifact[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(() => readContext()?.strategyId ?? null);
  const [initResult, setInitResult] = useState<ProjectAutoInit | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationState, setGenerationState] = useState<string | null>(null);
  const [error, setError] = useState<OwnerFacingError | null>(null);

  const sortedStrategies = useMemo(
    () => strategies.slice().sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)),
    [strategies],
  );

  const selectedStrategy = useMemo(() => {
    if (!sortedStrategies.length) return null;
    if (selectedId != null) {
      const found = sortedStrategies.find((strategy) => strategyIdentity(strategy) === selectedId);
      if (found) return found;
    }
    return sortedStrategies[0];
  }, [selectedId, sortedStrategies]);

  function applyStrategies(rows: StrategyArtifact[]) {
    const sorted = rows.slice().sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    setStrategies(sorted);
    setSelectedId((current) => {
      if (!sorted.length) return null;
      if (current != null && sorted.some((strategy) => strategyIdentity(strategy) === current)) return current;
      return strategyIdentity(sorted[0]);
    });
    return sorted;
  }

  async function ensureStrategies(nextContext: StrategyPickerContext, initRunId?: number | null) {
    const runIdFromContext = nextContext.runId ?? initRunId ?? null;
    const existing = await listStrategies(nextContext.projectId, runIdFromContext);
    let sorted = applyStrategies(existing);
    if (sorted.length) return sorted;
    if (runIdFromContext) {
      setGenerating(true);
      setGenerationState("running");
      let status = await loopStatus(runIdFromContext);
      for (let attempt = 0; attempt < 120; attempt += 1) {
        if (loopDone(status)) break;
        await delay(2000);
        status = await loopStatus(runIdFromContext);
        setGenerationState(status.userState ?? status.user_state ?? status.state);
      }
      const fromBackgroundRun = await listStrategies(nextContext.projectId, runIdFromContext);
      sorted = applyStrategies(fromBackgroundRun.length ? fromBackgroundRun : await listStrategies(nextContext.projectId, null));
      if (sorted.length) {
        setGenerationState("ready");
        return sorted;
      }
    }

    setGenerating(true);
    setGenerationState("generating");
    const started = await runLoop(nextContext.projectId, nextContext.path, locale);
    const runId = started.runId ?? started.run_id;
    let status: LoopStatus = started;
    for (let attempt = 0; attempt < 120; attempt += 1) {
      if (loopDone(status)) break;
      await delay(2000);
      status = await loopStatus(runId);
      setGenerationState(status.userState ?? status.user_state ?? status.state);
    }
    const generated = await listStrategies(nextContext.projectId, runId);
    sorted = applyStrategies(generated.length ? generated : await listStrategies(nextContext.projectId, null));
    if (!sorted.length) {
      throw new Error(t("strategyPicker.noStrategiesError"));
    }
    setGenerationState("ready");
    return sorted;
  }

  async function load(nextContext = context) {
    if (!nextContext) return;
    setLoading(true);
    setError(null);
    try {
      const init = nextContext.runId ? null : await autoInitProject(nextContext.projectId, nextContext.path, locale);
      setInitResult(init);
      const runId = nextContext.runId ?? init?.runId ?? init?.run_id ?? null;
      await ensureStrategies(nextContext, runId);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  }

  function choose(strategy: StrategyArtifact) {
    setSelectedId(strategyIdentity(strategy));
  }

  async function openDetails(strategy = selectedStrategy) {
    if (!context || !strategy) return;
    const strategyId = strategyIdentity(strategy);
    await revealMain({ projectId: context.projectId, path: context.path, strategyId });
  }

  useEffect(() => {
    const applyContext = (next: StrategyPickerContext) => {
      window.localStorage.setItem(STRATEGY_PICKER_CONTEXT_KEY, JSON.stringify(next));
      setContext(next);
      setSelectedId(next.strategyId ?? null);
      void load(next);
    };
    const next = readContext();
    if (next) applyContext(next);
    let unlisten: (() => void) | undefined;
    void listen<StrategyPickerContext>("strategy-picker-context", ({ payload }) => {
      if (payload?.projectId && payload?.path) applyContext({ projectId: payload.projectId, path: payload.path, strategyId: payload.strategyId ?? null, runId: payload.runId ?? null });
    }).then((fn) => { unlisten = fn; }).catch(() => undefined);
    return () => { unlisten?.(); };
  }, []);

  if (!context) {
    return (
      <main className="strategy-picker-shell">
        <section className="strategy-picker-empty">
          <h1>{t("strategyPicker.emptyTitle")}</h1>
          <p>{t("strategyPicker.emptyCopy")}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="strategy-picker-shell" aria-label={t("strategyPicker.windowTitle")}>
      <header className="strategy-picker-header">
        <div>
          <p>{t("strategyPicker.windowTitle")}</p>
          <h1>{t("strategyPicker.windowTitle")}</h1>
          <span title={context.path}>{basename(context.path)} · {context.path}</span>
          <small className="strategy-picker-helper">{t("strategyPicker.helper")}</small>
        </div>
        <div className="strategy-picker-actions">
          <button
            type="button"
            className="secondary icon-label-button"
            onClick={() => { void openProposalReview(context); }}
            aria-label={t("strategyPicker.reviewRejected")}
            title={t("strategyPicker.reviewRejected")}
          >
            <span aria-hidden="true">🗂</span>
            <span>{t("strategyPicker.reviewRejectedShort")}</span>
          </button>
          <button
            type="button"
            className="icon-label-button"
            onClick={() => { void openDetails(); }}
            disabled={!selectedStrategy || loading || generating}
            aria-label={t("strategyPicker.openDetails")}
            title={t("strategyPicker.openDetails")}
          >
            <span aria-hidden="true">↗</span>
            <span>{t("strategyPicker.openDetails")}</span>
          </button>
        </div>
      </header>

      {error && <section className="strategy-picker-error"><b>{error.message}</b><span>{error.recovery}</span></section>}

      <section className="strategy-picker-list" aria-label={t("strategyPicker.windowTitle")}>
        {loading && !sortedStrategies.length ? (
          <div className="strategy-picker-empty">
            <h2>{generating ? t("strategyPicker.generatingTitle") : t("strategyPicker.loadingTitle")}</h2>
            <p>{generating ? `${t("strategyPicker.generatingCopy")} · ${readablePickerState(t, generationState)}` : t("strategyPicker.loadingCopy")}</p>
          </div>
        ) : sortedStrategies.length ? sortedStrategies.map((strategy, index) => {
          const active = strategyIdentity(strategy) === strategyIdentity(selectedStrategy!);
          return (
            <button
              key={strategyIdentity(strategy)}
              type="button"
              className={`strategy-picker-row ${active ? "active" : ""}`}
              onClick={() => choose(strategy)}
              onDoubleClick={() => { void openDetails(strategy); }}
            >
              <span className="strategy-picker-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="strategy-picker-copy">
                <strong>{strategy.title}</strong>
                <small>{strategy.summary}</small>
              </span>
              <span className="strategy-picker-meta">P{strategy.priority ?? "—"} · {evidenceCount(strategy)} {t("common.references")}</span>
            </button>
          );
        }) : (
          <div className="strategy-picker-empty">
            <h2>{t("strategyPicker.waitingTitle")}</h2>
            <p>{initResult ? t("strategyPicker.waitingCopy") : t("strategyPicker.waitingContext")}</p>
            {initResult && (
              <button type="button" onClick={() => { void load(); }} disabled={loading || generating}>
                {t("strategyPicker.regenerate")}
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
