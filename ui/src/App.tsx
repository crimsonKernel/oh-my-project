import { useState, useEffect, useRef, useCallback } from "react";
import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { ping, listProjects, listPains, listStrategies, listImprovements, resumeTask, normalizeError, runLoop, loopStatus, cancelLoop, autoInitProject, type OwnerFacingError, type Pain, type CompiledTask, type ProjectAutoInit, type StrategyArtifact, type ActionableImprovement } from "./ipc";
import { I18nProvider, useI18n } from "./i18n";
import EngineStatus from "./components/EngineStatus";
import PrimaryView from "./components/PrimaryView";
import HistoryDrawer from "./components/HistoryDrawer";
import TaskView from "./components/TaskView";
import OverviewPage from "./components/OverviewPage";
import StrategyCompilerPage from "./components/StrategyCompilerPage";
import SettingsPage, { type SettingsTab } from "./components/SettingsPage";
import AnalysisConsolePage, { type AnalysisPageKind } from "./components/AnalysisConsolePage";
import OperationsConsolePage, { type OperationsPageKind } from "./components/OperationsConsolePage";
import FocusScope from "./components/FocusScope";
import RunDetailsPage from "./components/RunDetailsPage";
import { resolveSelectedStrategy, strategyIdentity } from "./strategySelection";

type AppState = "splash" | "setup" | "ready";
type Page = "compiler" | "overview" | AnalysisPageKind | OperationsPageKind | "task" | "details";
type Dialog = null | "memory" | "settings" | "command" | "cancelRun";

const STARTUP_ATTEMPTS = 4;
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD_KEY = IS_MAC ? "⌘" : "Ctrl";
const APP_MIN_WIDTH = 640;
const APP_MIN_HEIGHT = 480;
type ProjectSelectedPayload = { projectId: number; path: string; strategyId?: number | null; runId?: number | null; autoInitOnOpen?: boolean };
type StrategySelectedPayload = { strategyId?: number | null };
const PENDING_PROJECT_SELECTION_KEY = "oh-my-product.pendingProjectSelection";
const STRATEGY_DETAILS_CONTEXT_KEY = "oh-my-product.strategyDetailsContext";
const PENDING_STRATEGY_SELECTION_KEY = "oh-my-product.pendingStrategySelection";

function hasTauriRuntime() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isStartupRetryable(error: OwnerFacingError) {
  return [
    "engine_starting",
    "engine_recovering",
    "engine_timeout",
    "engine_unavailable",
  ].includes(error.kind);
}

async function openStrategyDetailsWindow(context: { projectId: number; rootPath: string; workspaceName: string; strategyId?: number | null }) {
  if (!hasTauriRuntime()) return;
  window.localStorage.setItem(STRATEGY_DETAILS_CONTEXT_KEY, JSON.stringify(context));
  const locale = window.localStorage.getItem("omp.locale");
  const title = locale === "zh" ? "推荐详情" : "Recommendation details";
  let details = await WebviewWindow.getByLabel("strategy-details");
  if (!details) {
    details = new WebviewWindow("strategy-details", {
      url: "/",
      title,
      width: 920,
      height: 680,
      minWidth: 640,
      minHeight: 480,
      center: true,
      focus: true,
      visible: true,
      resizable: true,
    });
  }
  await details.show().catch(() => undefined);
  await details.setFocus().catch(() => undefined);
  window.setTimeout(() => {
    void emitTo("strategy-details", "strategy-details-context", context).catch(() => undefined);
  }, 120);
}

async function openProjectPickerWindow() {
  if (!hasTauriRuntime()) return;
  let picker = await WebviewWindow.getByLabel("project-picker");
  const locale = window.localStorage.getItem("omp.locale");
  const title = locale === "zh" ? "选择项目" : "Choose project";
  if (!picker) {
    picker = new WebviewWindow("project-picker", {
      url: "/",
      title,
      width: 960,
      height: 620,
      minWidth: 860,
      minHeight: 560,
      center: true,
      focus: true,
      visible: true,
      resizable: true,
    });
  }
  await picker.setTitle(title).catch(() => undefined);
  await picker.setMinSize(new LogicalSize(860, 560)).catch(() => undefined);
  await picker.setSize(new LogicalSize(960, 620)).catch(() => undefined);
  await picker.show().catch(() => undefined);
  await picker.center().catch(() => undefined);
  await picker.setFocus().catch(() => undefined);
}

function basename(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || "Workspace";
}

function smartActionKey(appState: AppState, page: Page, hasPain: boolean, hasTask: boolean, loopRunning: boolean) {
  if (appState !== "ready") return "smart.chooseFolder";
  if (loopRunning) return "smart.aiWorking";
  if (hasTask || page === "task") return "smart.reviewTask";
  if (hasPain) return "smart.reviewRecommendation";
  return "smart.findImprovement";
}

function RingMark() {
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-400/10 shadow-lg shadow-emerald-500/10">
      <div className="absolute inset-1 rounded-xl border border-emerald-300/15" />
      <span className="text-sm font-black tracking-[-0.08em] text-sky-700">om</span>
    </div>
  );
}

function ConfirmRunCancelDialog({ onKeepWorking, onCancelRun }: { onKeepWorking: () => void; onCancelRun: () => void }) {
  const { t, locale } = useI18n();
  return (
    <div className="desktop-modal" role="presentation">
      <button className="absolute inset-0 cursor-default" onClick={onKeepWorking} aria-label={t("cancel.keep")} />
      <FocusScope className="desktop-native-dialog desktop-modal-card w-full max-w-lg" role="dialog" aria-modal="true" aria-labelledby="cancel-run-title" onEscape={onKeepWorking}>
        <div className="desktop-native-dialog-header">
          <div>
            <p className="desktop-kicker">{t("cancel.eyebrow")}</p>
            <h2 id="cancel-run-title">{t("cancel.title")}</h2>
            <p>{t("cancel.copy")}</p>
          </div>
        </div>
        <div className="desktop-native-dialog-body">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
            {t("cancel.warning")}
          </div>
        </div>
        <div className="desktop-native-dialog-footer">
          <button className="btn-secondary" onClick={onKeepWorking} autoFocus>{t("cancel.keep")}</button>
          <button className="btn-danger" onClick={onCancelRun}>{t("cancel.stop")}</button>
        </div>
      </FocusScope>
    </div>
  );
}

function CommandPalette({
  smartLabel,
  loopRunning,
  onClose,
  onSmartContinue,
  onWorkspace,
  onAutoInit,
  onMemory,
  onSettings,
  onDiagnostics,
  onCancelRequest,
}: {
  smartLabel: string;
  loopRunning: boolean;
  onClose: () => void;
  onSmartContinue: () => void;
  onWorkspace: () => void;
  onAutoInit: () => void;
  onMemory: () => void;
  onSettings: () => void;
  onDiagnostics: () => void;
  onCancelRequest: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const commands = [
    { group: t("command.groupRun"), label: smartLabel, hint: t("command.hintRecommended"), key: t("key.enter"), action: onSmartContinue, disabled: loopRunning },
    { group: t("command.groupWorkspace"), label: t("command.openWorkspace"), hint: t("command.openWorkspaceHint"), key: `${MOD_KEY}+O`, action: onWorkspace },
    { group: t("command.groupRun"), label: t("command.autoInit"), hint: t("command.autoInitHint"), key: "I", action: onAutoInit },
    { group: t("command.groupRun"), label: t("command.cancelRun"), hint: t("command.cancelRunHint"), key: t("key.escape"), action: onCancelRequest, disabled: !loopRunning },
    { group: t("command.groupView"), label: t("command.memory"), hint: t("command.memoryHint"), key: "M", action: onMemory },
    { group: t("command.groupSettings"), label: t("command.settings"), hint: t("command.settingsHint"), key: `${MOD_KEY}+,`, action: onSettings },
    { group: t("command.groupDiagnostics"), label: t("command.diagnostics"), hint: t("command.diagnosticsHint"), key: "D", action: onDiagnostics },
  ];
  const normalized = query.trim().toLowerCase();
  const visible = commands.filter((command) =>
    !normalized || `${command.group} ${command.label} ${command.hint}`.toLowerCase().includes(normalized)
  );
  const enabled = visible.filter((command) => !command.disabled);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function run(command: (typeof commands)[number]) {
    if (command.disabled) return;
    onClose();
    command.action();
  }

  function runActive() {
    const command = enabled[Math.min(activeIndex, Math.max(enabled.length - 1, 0))];
    if (command) run(command);
  }

  return (
    <div className="desktop-modal items-start pt-[10vh]" role="presentation">
      <button className="absolute inset-0 cursor-default" onClick={onClose} aria-label={t("common.close")} />
      <FocusScope
        className="desktop-native-dialog desktop-modal-card relative w-full max-w-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={t("shortcut.palette")}
        onEscape={onClose}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            runActive();
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) => Math.min(index + 1, Math.max(enabled.length - 1, 0)));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          }
        }}
      >
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-sky-300 focus-within:ring-4 focus-within:ring-sky-100">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-black text-sky-700">{MOD_KEY}K</span>
            <input
              autoFocus
              role="combobox"
              aria-label={t("command.searchLabel")}
              aria-controls="command-palette-list"
              aria-expanded="true"
              aria-activedescendant={enabled.length > 0 ? `command-option-${activeIndex}` : undefined}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("command.searchPlaceholder")}
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>
        <div id="command-palette-list" role="listbox" className="desktop-native-dialog-body soft-scrollbar max-h-[26rem] p-2">
          {visible.map((command) => {
            const enabledIndex = enabled.indexOf(command);
            const active = enabledIndex === activeIndex && !command.disabled;
            return (
            <button
              key={`${command.group}-${command.label}`}
              id={enabledIndex >= 0 ? `command-option-${enabledIndex}` : undefined}
              role="option"
              aria-selected={active}
              onClick={() => run(command)}
              disabled={command.disabled}
              className={`flex w-full items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-left transition disabled:cursor-default disabled:opacity-40 ${active ? "bg-sky-50 text-sky-900 ring-1 ring-sky-200" : "hover:bg-slate-50"}`}
            >
              <span className="min-w-0">
                <span className="block text-sm font-black text-slate-950">{command.label}</span>
                <span className="mt-0.5 block truncate text-xs text-slate-500">{command.group} · {command.hint}</span>
              </span>
              <span className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-black text-slate-600">{command.key}</span>
            </button>
            );
          })}
          {visible.length === 0 && <p className="px-3 py-8 text-center text-sm text-slate-500">{t("command.empty")}</p>}
        </div>
      </FocusScope>
    </div>
  );
}

function LocaleSwitch() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="hidden items-center rounded-xl border border-white/10 bg-slate-900/70 p-1 sm:flex" aria-label={t("settings.language")}>
      {(["en", "zh"] as const).map((id) => (
        <button key={id} onClick={() => setLocale(id)} className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${locale === id ? "bg-emerald-400 text-slate-950" : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"}`}>
          {id === "en" ? "EN" : "中"}
        </button>
      ))}
    </div>
  );
}

function AppInner() {
  const { t, locale } = useI18n();
  const [appState, setAppState] = useState<AppState>("splash");
  const [page, setPage] = useState<Page>("compiler");
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<OwnerFacingError | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [rootPath, setRootPath] = useState<string>("");
  const [currentPain, setCurrentPain] = useState<Pain | null>(null);
  const [allPains, setAllPains] = useState<Pain[]>([]);
  const [loopRunning, setLoopRunning] = useState(false);
  const [activeRunId, setActiveRunId] = useState<number | null>(null);
  const [loopState, setLoopState] = useState<string | null>(null);
  const [lastRunId, setLastRunId] = useState<number | null>(null);
  const [strategies, setStrategies] = useState<StrategyArtifact[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState<StrategyArtifact | null>(null);
  const [initRunning, setInitRunning] = useState(false);
  const [initResult, setInitResult] = useState<ProjectAutoInit | null>(null);
  const [initError, setInitError] = useState<OwnerFacingError | null>(null);
  const [compiledTask, setCompiledTask] = useState<{ task: CompiledTask; improvementId: number } | null>(null);
  const [actionableImprovements, setActionableImprovements] = useState<ActionableImprovement[]>([]);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general");
  const [pendingWindowClose, setPendingWindowClose] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const forceCloseRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const pendingWindowCloseRef = useRef(false);
  const pendingStrategyIdRef = useRef<number | null>(null);
  const strategiesRef = useRef<StrategyArtifact[]>([]);
  const projectGenerationRef = useRef(0);
  const strategyRefreshTokenRef = useRef(0);

  function openSettings(tab: SettingsTab = "general") {
    setSettingsTab(tab);
    setDialog("settings");
  }

  function requestRunCancel(options?: { closeWindowAfterCancel?: boolean }) {
    const shouldClose = !!options?.closeWindowAfterCancel;
    pendingWindowCloseRef.current = shouldClose;
    setPendingWindowClose(shouldClose);
    setDialog("cancelRun");
  }

  function clearPendingCancelIntent() {
    cancelRequestedRef.current = false;
    pendingWindowCloseRef.current = false;
    setPendingWindowClose(false);
  }

  async function closeTauriWindow() {
    forceCloseRef.current = true;
    if (!hasTauriRuntime()) return;
    const picker = await WebviewWindow.getByLabel("project-picker").catch(() => null);
    const strategyPicker = await WebviewWindow.getByLabel("strategy-picker").catch(() => null);
    const proposalReview = await WebviewWindow.getByLabel("proposal-review").catch(() => null);
    const details = await WebviewWindow.getByLabel("strategy-details").catch(() => null);
    await picker?.destroy().catch(() => undefined);
    await strategyPicker?.destroy().catch(() => undefined);
    await proposalReview?.destroy().catch(() => undefined);
    await details?.destroy().catch(() => undefined);
    const win = getCurrentWindow();
    await win.close().catch(() => win.destroy().catch(() => undefined));
  }

  async function finishPendingWindowClose() {
    if (!pendingWindowCloseRef.current) return;
    pendingWindowCloseRef.current = false;
    setPendingWindowClose(false);
    await closeTauriWindow();
  }

  async function confirmRunCancel() {
    const shouldCloseWindow = pendingWindowCloseRef.current;
    setDialog(null);
    if (shouldCloseWindow) {
      pendingWindowCloseRef.current = false;
      setPendingWindowClose(false);
      cancelRequestedRef.current = true;
      setLoopState("cancelling");
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = null;
      if (activeRunId) {
        void cancelLoop(activeRunId).catch((err) => {
          console.warn("Run cancellation failed while closing window", err);
        });
      }
      setActiveRunId(null);
      setLoopRunning(false);
      await closeTauriWindow();
      return;
    }
    if (loopRunning && !activeRunId) cancelRequestedRef.current = true;
    await handleCancelLoop();
  }

  function keepRunWorking() {
    clearPendingCancelIntent();
    setDialog(null);
  }

  useEffect(() => {
    if (!hasTauriRuntime()) return;
    const win = getCurrentWindow();
    void win.setMinSize(new LogicalSize(APP_MIN_WIDTH, APP_MIN_HEIGHT)).catch(() => undefined);
    void win.center().catch(() => undefined);
    void win.setFocus().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!hasTauriRuntime()) return;
    const win = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    void win.onCloseRequested((event) => {
      if (forceCloseRef.current) return;
      if (loopRunning) {
        event.preventDefault();
        requestRunCancel({ closeWindowAfterCancel: true });
      } else {
        void Promise.all([WebviewWindow.getByLabel("project-picker"), WebviewWindow.getByLabel("strategy-picker"), WebviewWindow.getByLabel("proposal-review"), WebviewWindow.getByLabel("strategy-details")])
          .then(([picker, strategyPicker, proposalReview, details]) => { void picker?.destroy().catch(() => undefined); void strategyPicker?.destroy().catch(() => undefined); void proposalReview?.destroy().catch(() => undefined); void details?.destroy().catch(() => undefined); })
          .catch(() => undefined);
      }
    }).then((fn) => { unlisten = fn; }).catch(() => undefined);
    return () => { unlisten?.(); };
  }, [loopRunning]);

  function loadPains(pid: number) {
    return listPains(pid, undefined).then((ps) => {
      setAllPains(ps);
      setCurrentPain(ps.find((p) => p.status === "open") ?? ps[0] ?? null);
    });
  }

  function reconcileSelectedStrategy(rows = strategiesRef.current) {
    setSelectedStrategy((current) => {
      const resolved = resolveSelectedStrategy(rows, current, pendingStrategyIdRef.current);
      pendingStrategyIdRef.current = resolved.pendingStrategyId;
      return resolved.selected;
    });
  }

  async function refreshStrategies(pid: number, runId?: number | null) {
    const generation = projectGenerationRef.current;
    const refreshToken = ++strategyRefreshTokenRef.current;
    const rows = await listStrategies(pid, runId ?? null);
    if (generation !== projectGenerationRef.current || refreshToken !== strategyRefreshTokenRef.current) return rows;
    strategiesRef.current = rows;
    setStrategies(rows);
    reconcileSelectedStrategy(rows);
    return rows;
  }

  async function refreshImprovements(pid: number) {
    const generation = projectGenerationRef.current;
    const rows = await listImprovements(pid);
    if (generation !== projectGenerationRef.current) return rows;
    setActionableImprovements(rows);
    return rows;
  }

  function applyStrategySelectionIntent({ strategyId }: StrategySelectedPayload) {
    pendingStrategyIdRef.current = strategyId ?? null;
    const matched = strategiesRef.current.find((row) => strategyIdentity(row) === pendingStrategyIdRef.current) ?? null;
    if (matched) {
      pendingStrategyIdRef.current = null;
      setSelectedStrategy(matched);
      return;
    }
    reconcileSelectedStrategy();
  }

  function selectStrategyFromMain(strategy: StrategyArtifact) {
    pendingStrategyIdRef.current = null;
    setSelectedStrategy(strategy);
  }

  const applySelectedProject = useCallback(async ({ projectId: nextProjectId, path, strategyId, runId, autoInitOnOpen }: ProjectSelectedPayload) => {
    try {
      const projects = await listProjects();
      const matchingProject = projects.find((project) =>
        (project.projectId ?? project.id) === nextProjectId
        || (project.rootPath ?? project.root_path) === path,
      );
      const pathValid = matchingProject?.pathValid ?? matchingProject?.path_valid ?? true;
      if (!matchingProject || !pathValid) {
        window.localStorage.removeItem(PENDING_PROJECT_SELECTION_KEY);
        window.localStorage.removeItem(PENDING_STRATEGY_SELECTION_KEY);
        setProjectId(null);
        setRootPath("");
        setEngineError({
          kind: "project_path_invalid",
          message: t("projectPicker.invalidOpenMessage"),
          recovery: t("projectPicker.invalidHint"),
        });
        await openProjectPickerWindow();
        return;
      }
    } catch (err) {
      window.localStorage.removeItem(PENDING_PROJECT_SELECTION_KEY);
      window.localStorage.removeItem(PENDING_STRATEGY_SELECTION_KEY);
      setEngineError(normalizeError(err));
      await openProjectPickerWindow();
      return;
    }

    projectGenerationRef.current += 1;
    const generation = projectGenerationRef.current;
    strategyRefreshTokenRef.current = 0;
    pendingStrategyIdRef.current = strategyId ?? null;
    window.localStorage.removeItem(PENDING_PROJECT_SELECTION_KEY);
    window.localStorage.removeItem(PENDING_STRATEGY_SELECTION_KEY);
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
    cancelRequestedRef.current = false;
    pendingWindowCloseRef.current = false;
    setPendingWindowClose(false);
    setProjectId(nextProjectId);
    setRootPath(path);
    setCurrentPain(null);
    setAllPains([]);
    setLoopRunning(false);
    setActiveRunId(null);
    setLoopState(null);
    setLastRunId(runId ?? null);
    setInitResult(null);
    setInitError(null);
    setCompiledTask(null);
    setActionableImprovements([]);
    strategiesRef.current = [];
    setStrategies([]);
    setSelectedStrategy(null);
    setEngineError(null);
    setAppState("ready");
    setPage("compiler");
    setDialog(null);
    const main = getCurrentWindow();
    await main.show().catch(() => undefined);
    await main.center().catch(() => undefined);
    await main.setFocus().catch(() => undefined);
    void loadPains(nextProjectId);
    void (async () => {
      const projectGeneration = generation;
      const restoredRunId = runId ?? null;
      if (restoredRunId) {
        try {
          const restoredStatus = await loopStatus(restoredRunId);
          if (projectGenerationRef.current !== projectGeneration) return;
          const restoredUserState = restoredStatus.userState ?? restoredStatus.user_state ?? restoredStatus.state ?? null;
          setLastRunId(restoredRunId);
          setLoopState(restoredUserState);
          const stillRunning = restoredStatus.state === "running";
          setLoopRunning(stillRunning);
          if (stillRunning) {
            await pollLoop(restoredRunId);
          } else {
            await refreshStrategies(nextProjectId, restoredRunId);
            await refreshImprovements(nextProjectId);
          }
          return;
        } catch (err) {
          if (projectGenerationRef.current !== projectGeneration) return;
          setEngineError(normalizeError(err));
          setLoopRunning(false);
          setLoopState("blocked");
        }
      }
      await refreshStrategies(nextProjectId, null);
      await refreshImprovements(nextProjectId);
      if (projectGenerationRef.current !== projectGeneration) return;
      if (autoInitOnOpen ?? true) {
        await handleAutoInit(nextProjectId, path);
      }
    })();
  }, [t]);

  useEffect(() => {
    if (!hasTauriRuntime()) return;
    const consumePendingSelection = () => {
      const raw = window.localStorage.getItem(PENDING_PROJECT_SELECTION_KEY);
      if (!raw) return;
      try {
        const payload = JSON.parse(raw) as ProjectSelectedPayload;
        const strategyRaw = window.localStorage.getItem(PENDING_STRATEGY_SELECTION_KEY);
        if (strategyRaw) {
          const strategyPayload = JSON.parse(strategyRaw) as { strategyId?: number | null };
          payload.strategyId = strategyPayload.strategyId ?? payload.strategyId ?? null;
        }
        if (payload?.projectId && payload?.path) void applySelectedProject(payload);
      } catch {
        window.localStorage.removeItem(PENDING_PROJECT_SELECTION_KEY);
        window.localStorage.removeItem(PENDING_STRATEGY_SELECTION_KEY);
      }
    };

    consumePendingSelection();
    let unlistenProject: (() => void) | undefined;
    let unlistenStrategy: (() => void) | undefined;
    void listen<ProjectSelectedPayload>("project-selected", ({ payload }) => {
      void applySelectedProject(payload);
    }).then((fn) => { unlistenProject = fn; }).catch(() => undefined);
    void listen<StrategySelectedPayload>("strategy-selected", ({ payload }) => {
      applyStrategySelectionIntent(payload ?? {});
    }).then((fn) => { unlistenStrategy = fn; }).catch(() => undefined);
    const onFocus = () => consumePendingSelection();
    window.addEventListener("focus", onFocus);
    return () => {
      unlistenProject?.();
      unlistenStrategy?.();
      window.removeEventListener("focus", onFocus);
    };
  }, [applySelectedProject]);

  useEffect(() => {
    if (!hasTauriRuntime()) {
      setEngineReady(false);
      setEngineError({
        kind: "tauri_runtime_required",
        message: t("desktop.browserPreviewMessage"),
        recovery: t("desktop.browserPreviewRecovery"),
      });
      setProjectId(null);
      setRootPath("");
      setInitResult(null);
      setCurrentPain(null);
      setAllPains([]);
      projectGenerationRef.current += 1;
      strategyRefreshTokenRef.current = 0;
      pendingStrategyIdRef.current = null;
      strategiesRef.current = [];
      setStrategies([]);
      setSelectedStrategy(null);
      setLastRunId(null);
      setAppState("setup");
      setPage("compiler");
      return;
    }

    let cancelled = false;
    const timeout = setTimeout(() => {
      if (!cancelled) {
        setEngineError({
          kind: "engine_starting",
          message: t("startup.startingMessage"),
          recovery: t("startup.startingRecovery"),
        });
      }
    }, 3000);

    async function finishStartup() {
      let lastError: OwnerFacingError | null = null;

      for (let attempt = 1; attempt <= STARTUP_ATTEMPTS && !cancelled; attempt += 1) {
        try {
          await ping();
          clearTimeout(timeout);
          if (cancelled) return;
          await listProjects();
          if (cancelled) return;
          setEngineReady(true);
          setEngineError(null);
          setProjectId(null);
          setRootPath("");
          setInitResult(null);
          setCurrentPain(null);
          setAllPains([]);
          projectGenerationRef.current += 1;
          strategyRefreshTokenRef.current = 0;
          pendingStrategyIdRef.current = null;
          strategiesRef.current = [];
          setStrategies([]);
          setSelectedStrategy(null);
          setLastRunId(null);
          setCompiledTask(null);
          setAppState("setup");
          setPage("compiler");
          void openProjectPickerWindow();
          return;
        } catch (err) {
          lastError = normalizeError(err);
          if (!isStartupRetryable(lastError) || attempt === STARTUP_ATTEMPTS) break;
          setEngineError({
            kind: "engine_starting",
            message: t("startup.retryMessage"),
            recovery: t("startup.retryRecovery").replace("{attempt}", String(attempt + 1)).replace("{total}", String(STARTUP_ATTEMPTS)),
          });
          await sleep(700 * attempt);
        }
      }

      if (!cancelled) {
        clearTimeout(timeout);
        setEngineReady(false);
        setEngineError(lastError);
        setSettingsTab("diagnostics");
        setDialog(null);
        setAppState("setup");
      }
    }

    void finishStartup();

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  async function pollLoop(runId: number) {
    if (pollRef.current) clearInterval(pollRef.current);
    setActiveRunId(runId);
    pollRef.current = setInterval(async () => {
      try {
        const s = await loopStatus(runId);
        setLoopState(s.state);
        if (s.state !== "running") {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setActiveRunId(null);
          setLastRunId(runId);
          setLoopRunning(false);
          if (projectId) {
            await loadPains(projectId);
            await refreshStrategies(projectId, runId);
            await refreshImprovements(projectId);
            setPage("compiler");
          }
        }
      } catch (err) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
        setActiveRunId(null);
        setLoopRunning(false);
        setLoopState("blocked");
        setEngineError(normalizeError(err));
      }
    }, 2000);
  }

  async function handleRunLoop(options?: { skipInit?: boolean }) {
    if (!projectId || loopRunning || initRunning) return;
    if (!options?.skipInit && !initResult) {
      const initialized = await handleAutoInit();
      if (!initialized) return;
    }
    setLoopRunning(true);
    setLoopState("running");
    setEngineError(null);
    try {
      const status = await runLoop(projectId, rootPath, locale);
      const runId = status.runId ?? status.run_id;
      setLastRunId(runId);
      if (cancelRequestedRef.current) {
        cancelRequestedRef.current = false;
        try {
          await cancelLoop(runId);
          setLoopRunning(false);
          setActiveRunId(null);
          setLoopState("cancelled");
          await finishPendingWindowClose();
        } catch (err) {
          setEngineError(normalizeError(err));
          clearPendingCancelIntent();
          setLoopState(status.userState ?? status.user_state ?? status.state ?? "running");
          if (status.state === "running") {
            await pollLoop(runId);
          } else {
            setLoopRunning(false);
            await loadPains(projectId);
            await refreshImprovements(projectId);
            setPage("compiler");
          }
        }
        return;
      }
      setLoopState(status.userState ?? status.user_state ?? status.state ?? "running");
      if (status.state === "running") {
        await pollLoop(runId);
      } else {
        setLoopRunning(false);
        await loadPains(projectId);
        await refreshStrategies(projectId, runId);
        await refreshImprovements(projectId);
        setPage("compiler");
      }
    } catch (err) {
      clearPendingCancelIntent();
      setLoopRunning(false);
      setLoopState("blocked");
      setEngineError(normalizeError(err));
    }
  }

  async function handleAutoInit(pid = projectId, path = rootPath) {
    if (!pid || !path || initRunning) return null;
    setInitRunning(true);
    setEngineError(null);
    setInitError(null);
    try {
      const result = await autoInitProject(pid, path, locale);
      setInitResult(result);
      const runId = result.runId ?? result.run_id;
      setLastRunId(runId);
      await refreshStrategies(pid, runId);
      await refreshImprovements(pid);
      return result;
    } catch (err) {
      const normalized = normalizeError(err);
      setInitError(normalized);
      setEngineError(normalized);
      return null;
    } finally {
      setInitRunning(false);
    }
  }

  async function handleCancelLoop(): Promise<boolean> {
    if (!activeRunId) {
      if (loopRunning) {
        cancelRequestedRef.current = true;
        setLoopState("cancelling");
        setEngineError({
          kind: "engine_starting",
          message: t("cancel.preparingMessage"),
          recovery: t("cancel.preparingRecovery"),
        });
      }
      return false;
    }
    try {
      await cancelLoop(activeRunId);
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = null;
      setActiveRunId(null);
      setLoopRunning(false);
      setLoopState("cancelled");
      return true;
    } catch (err) {
      clearPendingCancelIntent();
      setEngineError(normalizeError(err));
      return false;
    }
  }

  function openCurrentStrategyDetails(strategy?: StrategyArtifact | null) {
    if (!projectId || !rootPath) return;
    const targetStrategy = strategy === undefined ? selectedStrategy : strategy;
    if (!targetStrategy) return;
    const strategyId = targetStrategy.strategyId ?? targetStrategy.strategy_id ?? targetStrategy.id;
    void openStrategyDetailsWindow({ projectId, rootPath, workspaceName, strategyId });
  }

  async function openImprovementTask(improvementId: number) {
    const resumed = await resumeTask(improvementId, locale);
    setCompiledTask({
      task: resumed.task,
      improvementId: resumed.improvementId ?? resumed.improvement_id,
    });
    setPage("task");
    if (projectId) void refreshImprovements(projectId);
  }

  function smartContinue() {
    if (appState !== "ready") { engineError ? openSettings("diagnostics") : void openProjectPickerWindow(); return; }
    if (!initResult && !initRunning) { void handleRunLoop(); return; }
    if (loopRunning) return;
    if (compiledTask || page === "task") { setPage("task"); return; }
    if (actionableImprovements.length) { void openImprovementTask(actionableImprovements[0].improvementId ?? actionableImprovements[0].id); return; }
    if (currentPain) { setPage("compiler"); return; }
    void handleRunLoop({ skipInit: true });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const editing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      const mandatorySetup = appState === "setup" && !engineError;
      if (dialog) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!mandatorySetup) setDialog("command");
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "o") {
        event.preventDefault();
        void openProjectPickerWindow();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === ",") {
        event.preventDefault();
        if (!mandatorySetup) openSettings();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        if (mandatorySetup) return;
        if (dialog && dialog !== "cancelRun") { setDialog(null); return; }
        if (loopRunning) { requestRunCancel(); return; }
        setDialog(null);
        return;
      }
      if (editing) return;
      if (mandatorySetup) return;
      if (event.key === "Enter") {
        event.preventDefault();
        smartContinue();
      }
      if (event.key.toLowerCase() === "o") void openProjectPickerWindow();
      if (event.key.toLowerCase() === "m") setDialog("memory");
      if (event.key.toLowerCase() === "s") openSettings();
      if (event.key.toLowerCase() === "d") openSettings("diagnostics");
      if (event.key.toLowerCase() === "i") void handleAutoInit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, loopRunning, activeRunId, appState, engineError, initResult, initRunning, compiledTask, page, currentPain]);

  if (appState === "splash") {
    return (
      <div className="desktop-shell flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <EngineStatus ready={engineReady} error={engineError} />
        </div>
      </div>
    );
  }

  const workspaceName = rootPath ? basename(rootPath) : t("app.noWorkspace");
  const workspaceReady = appState === "ready";
  const smartLabel = initRunning ? t("smart.understanding") : t(smartActionKey(appState, page, !!currentPain, !!compiledTask, loopRunning));

  return (
    <div className="desktop-shell desktop-app">
      <aside className="product-sidebar" aria-label={t("shell.productNavigation")}>
        <div className="traffic-lights" aria-hidden="true"><span/><span/><span/></div>
        <div className="sidebar-project-card">
          <RingMark />
          <div>
            <strong>{workspaceReady ? workspaceName : "oh-my-product"}</strong>
            <span title={rootPath}>{workspaceReady ? rootPath : t("desktop.shell.noProject")}</span>
          </div>
          <button onClick={() => void openProjectPickerWindow()} aria-label={t("shell.switchWorkspace")}>⌄</button>
        </div>

        <nav className="sidebar-nav">
          <p>{t("shell.projectSection")}</p>
          <button className={`side-nav-item ${page === "compiler" ? "active" : ""}`} onClick={() => setPage("compiler")}><span className="nav-glyph home"/>{t("shell.recommendationInbox")}</button>
          <button className="side-nav-item" onClick={() => openCurrentStrategyDetails()} disabled={!workspaceReady}><span className="nav-glyph evidence"/>{t("shell.strategyDetails")} ↗</button>
          <p>{t("shell.executionSection")}</p>
          <button className={`side-nav-item ${page === "task" ? "active" : ""}`} onClick={() => setPage("task")}><span className="nav-glyph terminal"/>{t("shell.promptBrief")}</button>
          <button className={`side-nav-item ${page === "details" ? "active" : ""}`} onClick={() => setPage("details")}><span className="nav-glyph evidence"/>{t("shell.runDetails")}</button>
          <p>{t("shell.memorySection")}</p>
          <button className={`side-nav-item ${page === "history" ? "active" : ""}`} onClick={() => setPage("history")}><span className="nav-glyph history"/>{t("nav.memory")}</button>
          <button className={`side-nav-item ${page === "diagnostics" ? "active" : ""}`} onClick={() => setPage("diagnostics")}><span className="nav-glyph settings"/>{t("settings.tab.diagnostics")}</button>
        </nav>

        <div className="sidebar-footer">
          <button className={`side-nav-item ${page === "settings" ? "active" : ""}`} onClick={() => setPage("settings")}><span className="nav-glyph settings"/>{engineError ? t("desktop.shell.help") : t("nav.settings")}</button>
          <button className="sidebar-status" onClick={smartContinue} disabled={loopRunning || initRunning}>
            <span className={`live-dot ${loopRunning || initRunning ? "running" : ""}`}/>
            <span>{smartLabel}</span>
            <b>→</b>
          </button>
        </div>
      </aside>

      <section className="product-workspace">
        <header className="desktop-topbar">
          <div className="desktop-page-tabs">
            <button className={page === "compiler" ? "active" : ""} onClick={() => setPage("compiler")}>{t("shell.recommendationInbox")}</button>
            <button onClick={() => openCurrentStrategyDetails()} disabled={!workspaceReady}>{t("strategyCompiler.detailsShort")} ↗</button>
          </div>

          <div className="desktop-top-actions">
            <button className="desktop-icon-button" onClick={() => void handleAutoInit()} disabled={!workspaceReady || initRunning}>{initRunning ? t("shell.refreshing") : t("shell.refresh")}</button>
            <button className="desktop-icon-button" onClick={() => openSettings(engineError ? "diagnostics" : "general")} aria-label={engineError ? t("settings.tab.diagnostics") : t("nav.settings")}>{t("nav.settings")}</button>
          </div>
        </header>

        <main className="desktop-main">
          <div className="desktop-main-scroll">
            {appState === "setup" ? (
              <div className="desktop-empty-state desktop-document">
                <p className="desktop-kicker">{t("desktop.home.kicker")}</p>
                <h1>{engineError ? t("desktop.shell.needsHelpTitle") : t("shell.connectTitle")}</h1>
                <p className="desktop-lede">{engineError ? engineError.message : t("shell.connectCopy")}</p>
                {engineError && <p className="desktop-plain-help">{engineError.recovery}</p>}
                <div className="desktop-action-row justify-center mt-6">
                  <button onClick={() => void openProjectPickerWindow()} className="btn-primary px-5 py-3 text-base">{t("desktop.shell.startButton")}</button>
                  {engineError && <button onClick={() => openSettings("diagnostics")} className="btn-secondary px-5 py-3 text-base">{t("desktop.shell.help")}</button>}
                </div>
              </div>
            ) : page === "compiler" ? (
              <StrategyCompilerPage workspaceName={workspaceName} rootPath={rootPath} hasWorkspace={!!projectId} loopRunning={loopRunning} loopState={loopState} initResult={initResult} currentPain={currentPain} strategies={strategies} selectedStrategy={selectedStrategy} compiledTask={compiledTask?.task ?? null} actionableImprovements={actionableImprovements} onSelectStrategy={selectStrategyFromMain} onRunLoop={() => void handleRunLoop()} onCancelLoop={() => requestRunCancel()} onOpenSettings={() => openSettings("diagnostics")} onOpenDetails={openCurrentStrategyDetails} onResumeTask={(improvementId) => { void openImprovementTask(improvementId); }} onCompiled={(task, improvementId) => { setCompiledTask({ task, improvementId }); setPage("task"); if (projectId) void refreshImprovements(projectId); }} />
            ) : page === "overview" ? (
              <OverviewPage workspaceName={workspaceName} rootPath={rootPath} hasWorkspace={!!projectId} loopRunning={loopRunning} loopState={loopState} initResult={initResult} currentPain={currentPain} pains={allPains} strategies={strategies} selectedStrategy={selectedStrategy} onRunLoop={() => void handleRunLoop()} onOpenDetails={openCurrentStrategyDetails} onOpenMemory={() => setDialog("memory")} />
            ) : page === "details" ? (
              <RunDetailsPage runId={lastRunId ?? activeRunId ?? initResult?.runId ?? initResult?.run_id ?? null} onRunLoop={() => void handleRunLoop()} />
            ) : (["desire", "pain", "evidence", "actions"].includes(page)) ? (
              <AnalysisConsolePage kind={page as AnalysisPageKind} pain={currentPain} initResult={initResult} loopRunning={loopRunning} loopState={loopState} onRunLoop={() => void handleRunLoop()} onCompile={(task, improvementId) => { setCompiledTask({ task, improvementId }); setPage("task"); if (projectId) void refreshImprovements(projectId); }} />
            ) : (["feedback", "agents", "terminal", "learning", "history", "diagnostics", "settings"].includes(page)) ? (
              <OperationsConsolePage
                kind={page as OperationsPageKind}
                pain={currentPain}
                pains={allPains}
                initResult={initResult}
                workspaceName={workspaceName}
                rootPath={rootPath}
                loopRunning={loopRunning}
                loopState={loopState}
                engineReady={engineReady}
                engineError={engineError?.message ?? null}
                initError={initError?.message ?? null}
                onRunLoop={() => void handleRunLoop()}
                onOpenSettings={() => openSettings("general")}
                onOpenDiagnostics={() => openSettings("diagnostics")}
                onOpenWorkspace={() => void openProjectPickerWindow()}
              />
            ) : page === "task" || compiledTask ? (
              compiledTask ? (
                <TaskView task={compiledTask.task} improvementId={compiledTask.improvementId} projectId={projectId!} rootPath={rootPath} onTaskUpdated={() => { if (projectId) void refreshImprovements(projectId); }} onClose={() => { setCompiledTask(null); setPage("compiler"); if (projectId) void refreshImprovements(projectId); }} />
              ) : (
                <StrategyCompilerPage workspaceName={workspaceName} rootPath={rootPath} hasWorkspace={!!projectId} loopRunning={loopRunning} loopState={loopState} initResult={initResult} currentPain={currentPain} strategies={strategies} selectedStrategy={selectedStrategy} compiledTask={null} actionableImprovements={actionableImprovements} onSelectStrategy={selectStrategyFromMain} onRunLoop={() => void handleRunLoop()} onCancelLoop={() => requestRunCancel()} onOpenSettings={() => openSettings("diagnostics")} onOpenDetails={openCurrentStrategyDetails} onResumeTask={(improvementId) => { void openImprovementTask(improvementId); }} onCompiled={(task, improvementId) => { setCompiledTask({ task, improvementId }); setPage("task"); if (projectId) void refreshImprovements(projectId); }} />
              )
            ) : (
              <PrimaryView
                pain={currentPain}
                projectId={projectId}
                onFeedback={() => projectId && loadPains(projectId)}
                onCompile={(task, improvementId) => { setCompiledTask({ task, improvementId }); setPage("task"); if (projectId) void refreshImprovements(projectId); }}
                onRunLoop={() => void handleRunLoop()}
                loopRunning={loopRunning}
                loopState={loopState}
              />
            )}
          </div>
        </main>
      </section>

      {dialog === 'memory' && <HistoryDrawer projectId={projectId} onClose={() => setDialog(null)} />}
      {dialog === 'settings' && <SettingsPage projectId={projectId} initialTab={settingsTab} onClose={() => setDialog(null)} />}
      {dialog === 'command' && (
        <CommandPalette
          smartLabel={smartLabel}
          loopRunning={loopRunning}
          onClose={() => setDialog(null)}
          onSmartContinue={smartContinue}
          onWorkspace={() => void openProjectPickerWindow()}
          onAutoInit={() => { void handleAutoInit(); }}
          onMemory={() => setDialog('memory')}
          onSettings={() => openSettings()}
          onDiagnostics={() => openSettings('diagnostics')}
          onCancelRequest={() => requestRunCancel()}
        />
      )}
      {dialog === 'cancelRun' && (
        <ConfirmRunCancelDialog
          onKeepWorking={keepRunWorking}
          onCancelRun={() => { void confirmRunCancel(); }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppInner />
    </I18nProvider>
  );
}
