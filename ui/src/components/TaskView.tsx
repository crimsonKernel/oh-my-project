import { useEffect, useState } from "react";
import { dispatchTask, getProjectSettings, improvementDetail, normalizeError, recordFeedback, verifyRun, type CompiledTask, type ImprovementDetail, type ProjectRuntimeSettings } from "../ipc";
import { useI18n } from "../i18n";

interface Props {
  task: CompiledTask;
  improvementId: number;
  projectId: number;
  rootPath: string;
  onTaskUpdated?: () => void;
  onClose: () => void;
}

function normalizeRuntimeSettings(value: ProjectRuntimeSettings | null | undefined) {
  return {
    dispatchDryRunOnly: value?.dispatchDryRunOnly ?? value?.dispatch_dry_run_only ?? true,
  };
}

function MiniMark({ tone = "blue" }: { tone?: "blue" | "green" | "orange" | "red" | "violet" }) {
  return <span className={`console-mark ${tone}`} aria-hidden="true" />;
}

function firstItems(items: string[], count = 4) {
  return items.slice(0, count);
}

function EmptyItem({ children }: { children: string }) {
  return <li className="empty-copy">{children}</li>;
}

function readableTaskState(t: (key: string) => string, value?: string | null) {
  if (!value) return t("state.pending");
  const normalized = value.toLowerCase();
  const labels: Record<string, string> = {
    draft: t("state.pending"),
    pending: t("state.pending"),
    ready: t("state.ready"),
    ready_to_dispatch: t("state.ready"),
    dispatch_preview_ready: t("task.lifecycle.dispatchPreviewReady"),
    awaiting_verification: t("task.lifecycle.awaitingVerification"),
    awaiting_owner_confirmation: t("task.lifecycle.awaitingOwnerConfirmation"),
    follow_up_scheduled: t("task.lifecycle.followUpScheduled"),
    owner_approved: t("task.lifecycle.ownerApproved"),
    owner_ignored: t("task.lifecycle.ownerIgnored"),
    needs_revision: t("task.lifecycle.needsRevision"),
    needs_reframe: t("task.lifecycle.needsReframe"),
    closed: t("task.lifecycle.closed"),
    waiting: t("state.waiting"),
    blocked: t("state.blocked"),
    running: t("state.running"),
    done: t("state.done"),
    success: t("state.done"),
  };
  return labels[normalized] ?? value.replace(/_/g, " ");
}

function readableCurrentAction(t: (key: string) => string, value?: string | null) {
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

type OwnerActionId =
  | "approve"
  | "mark_fixed"
  | "snooze"
  | "correct_misunderstanding"
  | "ignore";

function ownerActionsForState(lifecycleState?: string | null, currentAction?: string | null): OwnerActionId[] {
  const lifecycle = String(lifecycleState || "").toLowerCase();
  const action = String(currentAction || "").toLowerCase();

  if (["closed", "owner_approved", "owner_ignored"].includes(lifecycle)) {
    return [];
  }

  if (lifecycle === "awaiting_owner_confirmation" || action === "record_owner_decision") {
    return ["approve", "mark_fixed", "snooze", "correct_misunderstanding", "ignore"];
  }
  if (lifecycle === "awaiting_verification" || action === "run_verification") {
    return ["mark_fixed", "snooze", "correct_misunderstanding"];
  }
  if (lifecycle === "follow_up_scheduled" || action === "review_follow_up") {
    return ["mark_fixed", "approve", "ignore"];
  }
  if (lifecycle === "needs_revision" || lifecycle === "needs_reframe" || action === "revise_handoff" || action === "correct_direction") {
    return ["correct_misunderstanding", "ignore"];
  }
  if (lifecycle === "ready_to_dispatch" || lifecycle === "dispatch_preview_ready" || action === "preview_dispatch_payload") {
    return ["approve", "correct_misunderstanding", "ignore"];
  }
  return ["approve", "correct_misunderstanding", "ignore"];
}

function primaryOwnerAction(currentAction?: string | null): OwnerActionId | null {
  const action = String(currentAction || "").toLowerCase();
  if (action === "record_owner_decision") return "approve";
  if (action === "review_follow_up" || action === "run_verification") return "mark_fixed";
  if (action === "revise_handoff" || action === "correct_direction") return "correct_misunderstanding";
  return null;
}

export default function TaskView({ task, improvementId, projectId, rootPath, onTaskUpdated, onClose }: Props) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<ImprovementDetail | null>(null);
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [dispatchResult, setDispatchResult] = useState<string | null>(null);
  const [feedbackResult, setFeedbackResult] = useState<string | null>(null);
  const [loading, setLoading] = useState<"dispatch" | "verify" | "feedback" | null>(null);
  const [copied, setCopied] = useState(false);
  const [dispatchTarget, setDispatchTarget] = useState<"github_issue" | "task_only">("github_issue");
  const [repo, setRepo] = useState("");
  const [runtimeSettings, setRuntimeSettings] = useState(() => normalizeRuntimeSettings(null));
  const initialBrief = task.implementationBrief ?? task.implementation_brief ?? task.prompt;
  const [brief, setBrief] = useState(initialBrief);
  const edited = brief !== initialBrief;
  const lifecycle = detail?.lifecycleState ?? detail?.lifecycle_state ?? task.lifecycleState ?? task.lifecycle_state ?? "ready_to_dispatch";
  const currentAction = detail?.currentAction ?? detail?.current_action ?? "none";
  const dryRunOnly = runtimeSettings.dispatchDryRunOnly;
  const ownerActions = ownerActionsForState(lifecycle, currentAction);
  const recommendedOwnerAction = primaryOwnerAction(currentAction);

  async function refreshDetail() {
    try {
      const next = await improvementDetail(improvementId);
      setDetail(next);
    } catch {
      // keep task usable even if detail refresh fails
    }
  }

  useEffect(() => {
    void refreshDetail();
  }, [improvementId]);

  useEffect(() => {
    let cancelled = false;
    void getProjectSettings(projectId)
      .then((settings) => {
        if (cancelled) return;
        setRuntimeSettings(normalizeRuntimeSettings(settings));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [projectId]);

  async function handleDispatch() {
    setLoading("dispatch");
    try {
      const result = await dispatchTask(
        improvementId,
        dispatchTarget,
        dryRunOnly ? true : undefined,
        dispatchTarget === "github_issue" && repo.trim() ? { repo: repo.trim() } : undefined,
      );
      setDispatchResult(dryRunOnly ? t("task.dryRunComplete") : t("task.dispatchComplete"));
      if (result && typeof result === "object") {
        setDispatchResult(`${dryRunOnly ? t("task.dryRunComplete") : t("task.dispatchComplete")}\n${JSON.stringify(result, null, 2)}`);
      }
      await refreshDetail();
      onTaskUpdated?.();
    } catch (e) {
      const err = normalizeError(e);
      setDispatchResult(`${err.message} ${err.recovery}`);
    } finally {
      setLoading(null);
    }
  }

  async function handleVerify() {
    setLoading("verify");
    try {
      const verification = await verifyRun(improvementId, rootPath);
      const result = verification.result;
      const checks = verification.signals;
      setVerifyResult(`${result}\n${(checks ?? []).map((check) => `- ${check.kind}: ${check.status}${check.message ? ` — ${check.message}` : ""}`).join("\n")}`);
      await refreshDetail();
      onTaskUpdated?.();
    } catch (e) {
      const err = normalizeError(e);
      setVerifyResult(`${err.message}\n${t("task.recovery")}: ${err.recovery}`);
    } finally {
      setLoading(null);
    }
  }

  async function copyBrief() {
    await navigator.clipboard.writeText(brief);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  async function handleOwnerAction(action: string) {
    setLoading("feedback");
    try {
      await recordFeedback("improvement", improvementId, action);
      const actionLabel =
        action === "mark_fixed" ? t("task.markFixedLong")
          : action === "snooze" ? t("task.followUpLaterLong")
            : action === "approve" ? t("task.approveLong")
              : action === "ignore" ? t("task.ignoreLong")
                : action === "correct_misunderstanding" ? t("task.correctDirectionLong")
                  : action;
      setFeedbackResult(t("task.ownerActionRecorded").replace("{action}", actionLabel));
      await refreshDetail();
      onTaskUpdated?.();
    } catch (e) {
      const err = normalizeError(e);
      setFeedbackResult(`${err.message}\n${t("task.recovery")}: ${err.recovery}`);
    } finally {
      setLoading(null);
    }
  }

  return (
    <section className="task-console" aria-label={t("task.implementationBriefTitle")}>
      <section className="dash-card task-hero-panel">
        <div>
          <p className="console-kicker">{t("task.implementationBriefTitle")}</p>
          <h1>{task.title}</h1>
          <p>{task.motivation}</p>
        </div>
        <div className="task-hero-actions">
          <button onClick={onClose} className="btn-secondary">{t("desktop.task.back")}</button>
          <button onClick={copyBrief} className="btn-primary">{copied ? t("common.copied") : t("desktop.task.copyTask")}</button>
        </div>
      </section>

      <section className="dash-card console-panel task-scope-panel">
        <div className="console-panel-head"><MiniMark tone="blue"/><h2>{t("task.scopeTitle")}</h2><span>{task.scope_paths.length}</span></div>
        <ul className="dense-list path-list">
          {task.scope_paths.length ? firstItems(task.scope_paths, 5).map((item, index) => <li key={`${item}-${index}`}>{item}</li>) : <EmptyItem>{t("task.noScopePaths")}</EmptyItem>}
        </ul>
      </section>

      <section className="dash-card console-panel task-nongoal-panel">
        <div className="console-panel-head"><MiniMark tone="orange"/><h2>{t("task.nonGoalsTitle")}</h2><span>{task.non_goals.length}</span></div>
        <ul className="dense-list">
          {task.non_goals.length ? firstItems(task.non_goals, 4).map((item, index) => <li key={`${item}-${index}`}>{item}</li>) : <EmptyItem>{t("task.noNonGoals")}</EmptyItem>}
        </ul>
      </section>

      <section className="dash-card console-panel task-criteria-panel">
        <div className="console-panel-head"><MiniMark tone="green"/><h2>{t("task.acceptanceTitle")}</h2><span>{task.acceptance_criteria.length}</span></div>
        <ul className="dense-list success">
          {task.acceptance_criteria.length ? firstItems(task.acceptance_criteria, 5).map((item, index) => <li key={`${item}-${index}`}>{item}</li>) : <EmptyItem>{t("task.noVerificationPlan")}</EmptyItem>}
        </ul>
      </section>

      <section className="dash-card console-panel task-prompt-panel">
        <div className="console-panel-head"><MiniMark tone="violet"/><h2>{t("task.implementationBriefTitle")}</h2><span>{edited ? t("task.edited") : t("task.generated")}</span></div>
        <p className="analysis-copy">{t("task.promptArtifactCopy")}</p>
        <textarea
          aria-label={t("task.briefEditor")}
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          className="console-prompt-editor"
          spellCheck={false}
        />
        <div className="inline-actions">
          <button onClick={() => setBrief(initialBrief)} disabled={!edited} className="btn-ghost">{t("task.reset")}</button>
          <button onClick={copyBrief} className="btn-secondary">{copied ? t("common.copied") : t("task.copy")}</button>
        </div>
      </section>

      <section className="dash-card console-panel task-proof-panel">
        <div className="console-panel-head"><MiniMark tone="red"/><h2>{t("task.preflightChecks")}</h2><span>{task.strategyId ?? task.strategy_id ?? task.task_id}</span></div>
        <p className="analysis-copy">{t("task.verifyDispatchCopy")}</p>
        <p className="analysis-copy">{t("task.proofActionsHelp")}</p>
          <div className="analysis-stat-grid">
          <div><span>{t("task.executionState")}</span><b>{readableTaskState(t, lifecycle)}</b></div>
          <div><span>{t("task.currentActionLabel")}</span><b>{readableCurrentAction(t, currentAction)}</b></div>
        </div>
        <div className="task-dispatch-config">
          <label className="task-config-field">
            <span>{t("task.dispatchTarget")}</span>
            <select className="field" value={dispatchTarget} onChange={(event) => setDispatchTarget(event.target.value as "github_issue" | "task_only")} disabled={loading !== null}>
              <option value="github_issue">{t("task.dispatchTargetGithub")}</option>
              <option value="task_only">{t("task.dispatchTargetLocal")}</option>
            </select>
          </label>
          {dispatchTarget === "github_issue" && (
            <label className="task-config-field">
              <span>{t("task.repoLabel")}</span>
              <input className="field" value={repo} onChange={(event) => setRepo(event.target.value)} placeholder={t("task.repoPlaceholder")} disabled={loading !== null} />
            </label>
          )}
        </div>
        <p className="analysis-copy">{dryRunOnly ? t("task.dispatchPreviewMode") : t("task.dispatchLiveMode")}</p>
        <div className="proof-actions">
          <button onClick={handleVerify} disabled={loading !== null} className="btn-secondary">{loading === "verify" ? t("task.checkingNow") : t("task.checkingOnce")}</button>
          <button onClick={handleDispatch} disabled={loading !== null || (dispatchTarget === "github_issue" && !repo.trim())} className="btn-secondary">{loading === "dispatch" ? t("task.preparing") : (dryRunOnly ? t("task.previewDelivery") : t("task.sendDelivery"))}</button>
          {ownerActions.includes("approve") && (
            <button
              onClick={() => void handleOwnerAction("approve")}
              disabled={loading !== null}
              className={`${recommendedOwnerAction === "approve" ? "btn-primary" : "btn-secondary"} icon-label-button compact`}
              aria-label={t("task.approveLong")}
              title={t("task.approveLong")}
            >
              <span aria-hidden="true">👍</span><span>{t("task.approve")}</span>
            </button>
          )}
          {ownerActions.includes("mark_fixed") && (
            <button
              onClick={() => void handleOwnerAction("mark_fixed")}
              disabled={loading !== null}
              className={`${recommendedOwnerAction === "mark_fixed" ? "btn-primary" : "btn-secondary"} icon-label-button compact`}
              aria-label={t("task.markFixedLong")}
              title={t("task.markFixedLong")}
            >
              <span aria-hidden="true">✓</span><span>{t("task.markFixed")}</span>
            </button>
          )}
          {ownerActions.includes("snooze") && (
            <button
              onClick={() => void handleOwnerAction("snooze")}
              disabled={loading !== null}
              className="btn-secondary icon-label-button compact"
              aria-label={t("task.followUpLaterLong")}
              title={t("task.followUpLaterLong")}
            >
              <span aria-hidden="true">🕒</span><span>{t("task.followUpLater")}</span>
            </button>
          )}
          {ownerActions.includes("correct_misunderstanding") && (
            <button
              onClick={() => void handleOwnerAction("correct_misunderstanding")}
              disabled={loading !== null}
              className={`${recommendedOwnerAction === "correct_misunderstanding" ? "btn-primary" : "btn-secondary"} icon-label-button compact`}
              aria-label={t("task.correctDirectionLong")}
              title={t("task.correctDirectionLong")}
            >
              <span aria-hidden="true">↺</span><span>{t("task.correctDirection")}</span>
            </button>
          )}
          {ownerActions.includes("ignore") && (
            <button
              onClick={() => void handleOwnerAction("ignore")}
              disabled={loading !== null}
              className="btn-secondary icon-label-button compact"
              aria-label={t("task.ignoreLong")}
              title={t("task.ignoreLong")}
            >
              <span aria-hidden="true">⊘</span><span>{t("task.ignore")}</span>
            </button>
          )}
        </div>
        <ul className="dense-list proof-list">
          {task.verification_plan?.length ? task.verification_plan.slice(0, 4).map((step, index) => (
            <li key={`${step.kind}-${index}`}>{step.kind}{"timeout_s" in step && step.timeout_s ? ` · ${step.timeout_s}s ${t("task.timeout")}` : ""}</li>
          )) : <EmptyItem>{t("task.noVerificationPlan")}</EmptyItem>}
        </ul>
        <pre className="console-proof-output">{verifyResult || dispatchResult || feedbackResult || t("desktop.task.notImplemented")}</pre>
      </section>

      <section className="dash-card console-panel task-timeline-panel">
        <div className="console-panel-head"><MiniMark tone="violet"/><h2>{t("task.verifyDispatchTitle")}</h2><span>{detail?.timeline?.length ?? 0}</span></div>
        <ul className="dense-list path-list">
          {detail?.timeline?.length ? detail.timeline.slice(0, 6).map((event) => (
            <li key={event.id}>{event.eventType ?? event.event_type} · {event.sourceStatus ?? event.source_status}</li>
          )) : <EmptyItem>{t("task.noSources")}</EmptyItem>}
        </ul>
      </section>

      <section className="dash-card console-panel task-sources-panel">
        <div className="console-panel-head"><MiniMark tone="green"/><h2>{t("task.sourcesTitle")}</h2><span>{task.evidence_refs?.length ?? 0}</span></div>
        <ul className="dense-list path-list">
          {task.evidence_refs?.length ? task.evidence_refs.slice(0, 5).map((ref, index) => <li key={`${ref.kind}-${ref.uri}-${index}`}>{ref.kind} · {ref.uri}</li>) : <EmptyItem>{t("task.noSources")}</EmptyItem>}
        </ul>
      </section>
    </section>
  );
}
