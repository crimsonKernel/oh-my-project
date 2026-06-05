import { useEffect, useRef, useState } from "react";
import { emitTo } from "@tauri-apps/api/event";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  chooseFolder,
  listProjects,
  loopStatus,
  normalizeError,
  openProject,
  removeProject,
  cancelLoop,
  runLoop,
  runDoctor,
  triggerProjectBackground,
  type LoopStatus,
  type OwnerFacingError,
  type SavedProject,
} from "../ipc";
import { useI18n } from "../i18n";
import {
  isLoopActive,
  loopDisplayState,
  loopRunId,
  projectAutoInitOnOpen,
  projectInvalidReason,
  projectLatestLoop,
  projectPathStatus,
  projectPathValid,
  projectRootPath,
  shouldAutoStartProject,
} from "../projectWorkflow";

type ProjectSelectedPayload = { projectId: number; path: string; runId?: number | null; autoInitOnOpen?: boolean };

const STRATEGY_PICKER_CONTEXT_KEY = "oh-my-product.strategyPickerContext";
const PENDING_PROJECT_SELECTION_KEY = "oh-my-product.pendingProjectSelection";

function folderName(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || "Untitled";
}

function parentPath(path: string) {
  const parts = path.split(/[\\/]/).filter(Boolean);
  if (parts.length <= 1) return path;
  return parts.slice(0, -1).join("\\");
}

function workflowHint(workflow: LoopStatus | null | undefined) {
  const current = workflow ?? null;
  const state = loopDisplayState(current);
  if (!current) return "projectPicker.workflow.autoStart";
  if (isLoopActive(current)) return "projectPicker.workflow.running";
  if (state === "ready_to_compile") return "projectPicker.workflow.ready";
  if (state === "actionable_fallback") return "projectPicker.workflow.candidate";
  if (state === "blocked") return "projectPicker.workflow.blocked";
  return "projectPicker.workflow.idle";
}

function invalidProjectStateKey(project: SavedProject) {
  switch (projectPathStatus(project)) {
    case "missing":
      return "projectPicker.invalid.missing";
    case "not_directory":
      return "projectPicker.invalid.notDirectory";
    case "empty":
      return "projectPicker.invalid.empty";
    default:
      return "projectPicker.invalid.generic";
  }
}

async function revealStrategyPicker(payload: ProjectSelectedPayload) {
  window.localStorage.setItem(STRATEGY_PICKER_CONTEXT_KEY, JSON.stringify(payload));
  let picker = await WebviewWindow.getByLabel("strategy-picker").catch(() => null);
  const locale = window.localStorage.getItem("omp.locale");
  const title = locale === "zh" ? "选择推荐" : "Choose recommendation";
  if (!picker) {
    picker = new WebviewWindow("strategy-picker", {
      url: "/",
      title,
      width: 980,
      height: 660,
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
  await picker.setSize(new LogicalSize(980, 660)).catch(() => undefined);
  await picker.show().catch(() => undefined);
  await picker.center().catch(() => undefined);
  await picker.setFocus().catch(() => undefined);
  window.setTimeout(() => {
    void emitTo("strategy-picker", "strategy-picker-context", payload).catch(() => undefined);
  }, 120);
}

async function revealMain(payload: ProjectSelectedPayload) {
  window.localStorage.setItem(PENDING_PROJECT_SELECTION_KEY, JSON.stringify(payload));
  await emitTo("main", "project-selected", payload).catch(() => undefined);
  const main = await WebviewWindow.getByLabel("main").catch(() => null);
  await main?.show().catch(() => undefined);
  await main?.center().catch(() => undefined);
  await main?.setFocus().catch(() => undefined);
  window.setTimeout(() => {
    void emitTo("main", "project-selected", payload).catch(() => undefined);
  }, 120);
}

export default function ProjectPickerWindow() {
  const { t, locale } = useI18n();
  const [path, setPath] = useState("");
  const [loading, setLoading] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [workflows, setWorkflows] = useState<Record<number, LoopStatus | null>>({});
  const autoStartedProjectIdsRef = useRef<Set<number>>(new Set());
  const pollingRunIdsRef = useRef<Set<number>>(new Set());

  function showError(error: OwnerFacingError) {
    window.alert(`${error.message}\n\n${error.recovery}`);
  }

  async function refreshSavedProjects() {
    try {
      const projects = await listProjects();
      setSavedProjects(projects);
      setWorkflows((current) => {
        const next = { ...current };
        for (const project of projects) {
          const latest = projectLatestLoop(project);
          if (latest) next[project.id] = latest;
        }
        return next;
      });
      for (const project of projects) {
        if (!projectPathValid(project)) continue;
        const latest = projectLatestLoop(project);
        if (isLoopActive(latest)) {
          void pollProjectWorkflow(project.id, loopRunId(latest)!);
        } else if (shouldAutoStartProject(project, autoStartedProjectIdsRef.current)) {
          void startProjectWorkflow(project);
        }
      }
    } catch (err: unknown) {
      showError(normalizeError(err));
    }
  }

  async function pollProjectWorkflow(projectId: number, runId: number) {
    if (pollingRunIdsRef.current.has(runId)) return;
    pollingRunIdsRef.current.add(runId);
    try {
      for (let attempt = 0; attempt < 240; attempt += 1) {
        const status = await loopStatus(runId);
        setWorkflows((current) => ({ ...current, [projectId]: status }));
        if (!isLoopActive(status)) break;
        await new Promise((resolve) => window.setTimeout(resolve, 2500));
      }
    } catch (err) {
      showError(normalizeError(err));
    } finally {
      pollingRunIdsRef.current.delete(runId);
      void refreshSavedProjects();
    }
  }

  async function startProjectWorkflow(project: SavedProject) {
    const root = projectRootPath(project);
    if (!root || !projectPathValid(project)) return null;
    autoStartedProjectIdsRef.current.add(project.id);
    setWorkflows((current) => ({ ...current, [project.id]: { run_id: 0, state: "queued", user_state: "queued" } }));
    try {
      const triggerResult = await triggerProjectBackground(project.id, root, "project_open", locale);
      const status = triggerResult.run ?? null;
      setWorkflows((current) => ({ ...current, [project.id]: status }));
      const runId = loopRunId(status);
      if (runId && status && isLoopActive(status)) void pollProjectWorkflow(project.id, runId);
      return status;
    } catch (err) {
      showError(normalizeError(err));
      setWorkflows((current) => ({ ...current, [project.id]: null }));
      void refreshSavedProjects();
      return null;
    }
  }

  async function pauseProjectWorkflow(project: SavedProject) {
    const latest = workflows[project.id] ?? projectLatestLoop(project);
    const runId = loopRunId(latest);
    if (!runId) return;
    setWorkflows((current) => ({ ...current, [project.id]: { ...(latest as LoopStatus), state: "cancelling", user_state: "cancelling" } }));
    try {
      const status = await cancelLoop(runId);
      setWorkflows((current) => ({ ...current, [project.id]: status }));
      void refreshSavedProjects();
    } catch (err) {
      showError(normalizeError(err));
    }
  }

  async function removeInvalidProject(project: SavedProject) {
    const root = projectRootPath(project);
    const confirmed = window.confirm(
      t("projectPicker.removeInvalidConfirm")
        .replace("{name}", project.name || folderName(root))
        .replace("{path}", root),
    );
    if (!confirmed) return;
    setLoading(true);
    try {
      await removeProject(project.id);
      setWorkflows((current) => {
        const next = { ...current };
        delete next[project.id];
        return next;
      });
      if (path === root) setPath("");
      await refreshSavedProjects();
    } catch (err) {
      showError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setPath("");
    void refreshSavedProjects();

    const current = getCurrentWindow();
    let closeUnlisten: (() => void) | undefined;
    let focusUnlisten: (() => void) | undefined;

    void current.onCloseRequested((event) => {
      event.preventDefault();
      void WebviewWindow.getByLabel("main")
        .then(async (main) => {
          const mainVisible = await main?.isVisible().catch(() => false);
          if (mainVisible) {
            await current.hide().catch(() => undefined);
          } else {
            await current.center().catch(() => undefined);
            await current.setFocus().catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }).then((fn) => { closeUnlisten = fn; }).catch(() => undefined);

    void current.onFocusChanged(({ payload: focused }) => {
      if (focused) void refreshSavedProjects();
    }).then((fn) => { focusUnlisten = fn; }).catch(() => undefined);

    return () => {
      closeUnlisten?.();
      focusUnlisten?.();
    };
  }, []);

  async function openSelectedProject(selectedPath = path) {
    const normalized = selectedPath.trim();
    if (!normalized) return;
    setLoading(true);
    try {
      const opened = await openProject(normalized);
      const projectId = opened.projectId;
      const autoInitOnOpen = opened.projectSettings?.autoInitOnOpen ?? opened.settings?.auto_init_on_open ?? opened.settings?.autoInitOnOpen ?? true;
      const project = { id: projectId, name: folderName(normalized), root_path: normalized, pathValid: true };
      const status = autoInitOnOpen ? await startProjectWorkflow(project) : null;
      void refreshSavedProjects();
      const payload = { projectId, path: normalized, runId: loopRunId(status), autoInitOnOpen };
      if (autoInitOnOpen) {
        await revealStrategyPicker(payload);
      } else {
        await revealMain(payload);
      }
      await getCurrentWindow().hide().catch(() => undefined);
    } catch (err: unknown) {
      showError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleChooseFolder() {
    setChoosing(true);
    try {
      const selected = await chooseFolder();
      if (selected) {
        setPath(selected);
        await openSelectedProject(selected);
      }
    } catch (err: unknown) {
      showError(normalizeError(err));
    } finally {
      setChoosing(false);
    }
  }

  async function handleDoctor() {
    setChecking(true);
    try {
      const result = await runDoctor();
      const lines = [
        `${t("diagnostic.python")}: ${result.python?.ok ? t("state.ok") : t("state.attention")}`,
        `${t("diagnostic.browser")}: ${result.playwright?.ok ? t("state.ok") : t("state.attention")}`,
        `${t("diagnostic.aiAccess")}: ${result.openai_key?.ok ? t("state.ok") : t("state.attention")}`,
        `${t("diagnostic.disk")}: ${(result.disk_free_mb ?? 0) > 256 ? t("state.ok") : t("state.attention")}`,
      ];
      window.alert(lines.join("\n"));
    } catch (err: unknown) {
      showError(normalizeError(err));
    } finally {
      setChecking(false);
    }
  }

  function handleOpenFromPath() {
    const next = window.prompt(t("projectPicker.projectPath"), path);
    if (next?.trim()) {
      setPath(next.trim());
      void openSelectedProject(next.trim());
    }
  }

  return (
    <div className="pycharm-welcome-shell">
      <aside className="pycharm-welcome-rail">
        <div className="pycharm-product-mark">om</div>
        <nav aria-label={t("projectPicker.welcomeSections")}>
          <button className="active">{t("projectPicker.projects")}</button>
          <button type="button" onClick={() => void handleDoctor()}>{t("projectPicker.diagnostics")}</button>
        </nav>
        <div className="pycharm-rail-foot">oh-my-product</div>
      </aside>

      <main className="pycharm-welcome-main">
        <header className="pycharm-welcome-header">
          <div>
            <p className="pycharm-kicker">{t("projectPicker.firstStep")}</p>
            <h1>{t("projectPicker.title")}</h1>
            <p>{t("projectPicker.copy")}</p>
          </div>
          <div className="pycharm-welcome-actions" aria-label={t("projectPicker.actions")}>
            <button type="button" className="pycharm-action primary" onClick={handleChooseFolder} disabled={choosing || loading}>
              {choosing ? t("setup.choosing") : t("projectPicker.addProject")}
            </button>
            <button type="button" className="pycharm-action" onClick={handleOpenFromPath}>
              {t("projectPicker.openFromPath")}
            </button>
            <button type="button" className="pycharm-action" onClick={() => void handleDoctor()} disabled={checking}>
              {checking ? t("common.checking") : t("projectPicker.diagnostics")}
            </button>
          </div>
        </header>

        <section className="pycharm-onboarding-steps" aria-label={t("projectPicker.howItWorks")}>
          <article><b>1</b><strong>{t("projectPicker.step1Title")}</strong><span>{t("projectPicker.step1Copy")}</span></article>
          <article><b>2</b><strong>{t("projectPicker.step2Title")}</strong><span>{t("projectPicker.step2Copy")}</span></article>
          <article><b>3</b><strong>{t("projectPicker.step3Title")}</strong><span>{t("projectPicker.step3Copy")}</span></article>
        </section>

        <section className="pycharm-projects-panel" aria-label="Recent Projects">
          <div className="pycharm-section-title">
            <h2>{t("projectPicker.managedProjects")}</h2>
            <span>{savedProjects.length ? t("projectPicker.projectCount").replace("{count}", String(savedProjects.length)) : t("projectPicker.noRecentProjects")}</span>
          </div>

          <div className="pycharm-project-list">
            {savedProjects.length ? savedProjects.slice(0, 12).map((project) => {
              const root = projectRootPath(project);
              const selected = path === root;
              const pathValid = projectPathValid(project);
              const workflow = workflows[project.id] ?? projectLatestLoop(project);
              const active = pathValid && isLoopActive(workflow);
              const hint = pathValid ? t(workflowHint(workflow)) : projectInvalidReason(project) || t("projectPicker.invalidHint");
              return (
                <div
                  key={project.id}
                  className={`pycharm-project-row ${selected ? "selected" : ""} ${pathValid ? "" : "invalid"}`}
                >
                  <span className="pycharm-project-dot" aria-hidden="true" />
                  <span className="pycharm-project-copy">
                    <strong>{project.name || folderName(root)}</strong>
                    <small title={root}>{parentPath(root)}</small>
                  </span>
                  <span className={`pycharm-workflow-state ${active ? "running" : ""} ${pathValid ? "" : "invalid"}`}>
                    {pathValid ? loopDisplayState(workflow) : t(invalidProjectStateKey(project))}
                  </span>
                  <span className={`pycharm-project-hint ${pathValid ? "" : "stale"}`} title={hint}>{hint}</span>
                  <span className="pycharm-project-row-actions">
                    <button
                      type="button"
                      className="pycharm-action"
                      onClick={() => {
                        if (!pathValid) return;
                        setPath(root);
                        const payload = { projectId: project.id, path: root, runId: loopRunId(workflow), autoInitOnOpen: projectAutoInitOnOpen(project) };
                        if (!payload.autoInitOnOpen && !payload.runId) {
                          void revealMain(payload);
                        } else {
                          void revealStrategyPicker(payload);
                        }
                        void getCurrentWindow().hide().catch(() => undefined);
                      }}
                      disabled={loading || choosing || !pathValid}
                    >
                      {pathValid ? t("projectPicker.openResult") : t("projectPicker.reopenDisabled")}
                    </button>
                    {!pathValid ? (
                      <button
                        type="button"
                        className="pycharm-action danger"
                        onClick={() => void removeInvalidProject(project)}
                        disabled={loading || choosing}
                      >
                        {t("projectPicker.removeInvalid")}
                      </button>
                    ) : active ? (
                      <button type="button" className="pycharm-action danger" onClick={() => void pauseProjectWorkflow(project)}>
                        {t("projectPicker.pauseBackground")}
                      </button>
                    ) : (
                      <button type="button" className="pycharm-action" onClick={() => void startProjectWorkflow(project)}>
                        {t("projectPicker.runBackground")}
                      </button>
                    )}
                  </span>
                </div>
              );
            }) : (
              <div className="pycharm-empty-recent">
                <strong>{t("projectPicker.noManagedProjects")}</strong>
                <span>{t("projectPicker.noManagedProjectsCopy")}</span>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
