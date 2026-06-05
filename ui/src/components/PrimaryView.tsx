import { useMemo, useState } from "react";
import { compileTask, recordFeedback, type CompiledTask, type EvidenceRef, type Pain } from "../ipc";
import { useI18n } from "../i18n";

interface Props {
  pain: Pain | null;
  projectId: number | null;
  onFeedback: (action: string) => void;
  onCompile: (task: CompiledTask, improvementId: number) => void;
  onRunLoop: () => void;
  loopRunning: boolean;
  loopState?: string | null;
}

const ACTIONS = [
  { labelKey: "primary.action.approve", value: "approve", hintKey: "primary.action.approveHint", tone: "approve" },
  { labelKey: "primary.action.fixed", value: "mark_fixed", hintKey: "primary.action.fixedHint", tone: "fixed" },
  { labelKey: "primary.action.misunderstood", value: "correct_misunderstanding", hintKey: "primary.action.misunderstoodHint", tone: "warn" },
  { labelKey: "primary.action.later", value: "snooze", hintKey: "primary.action.laterHint", tone: "later" },
  { labelKey: "primary.action.ignore", value: "ignore", hintKey: "primary.action.ignoreHint", tone: "ignore" },
] as const;

function normalizeEvidence(pain: Pain): EvidenceRef[] {
  return pain.evidence_refs?.length ? pain.evidence_refs : pain.evidence ?? [];
}

function confidenceValue(confidence?: number) {
  if (confidence == null) return 0.64;
  return Math.max(0, Math.min(1, confidence > 1 ? confidence / 100 : confidence));
}

function confidenceLabel(t: (key: string) => string, confidence?: number) {
  const value = confidenceValue(confidence);
  if (value >= 0.85) return t("desktop.confidence.clear");
  if (value >= 0.65) return t("desktop.confidence.signs");
  return t("desktop.confidence.early");
}

function loopCopy(t: (key: string) => string, loopState?: string | null, loopRunning?: boolean) {
  if (!loopRunning && !loopState) return t("state.ready");
  const state = loopState ?? "running";
  const labels: Record<string, string> = {
    running: t("primary.loop.running"),
    awaiting_retry: t("desktop.state.retrying"),
    awaiting_second_pass: t("desktop.state.reviewing"),
    blocked: t("primary.loop.blocked"),
    actionable_fallback: t("overview.recommended"),
    no_actionable: t("primary.loop.noActionable"),
    next_round: t("primary.loop.nextRound"),
    success: t("primary.loop.success"),
  };
  return labels[state] ?? `${t("desktop.state.progress")}: ${state}`;
}

function weightOf(e: EvidenceRef) {
  return e.weight ?? 0;
}

function evidenceClaim(t: (key: string) => string, e: EvidenceRef) {
  if (e.claim) return e.claim;
  if (e.kind === "repo") return `${t("primary.evidence.repo")}: ${e.uri}`;
  if (e.kind === "runtime") return `${t("primary.evidence.runtime")}: ${e.uri}`;
  if (e.kind === "vision") return `${t("primary.evidence.vision")}: ${e.uri}`;
  if (e.kind === "memory") return `${t("primary.evidence.memory")}: ${e.uri}`;
  return e.uri;
}

function MiniMark({ tone = "blue" }: { tone?: "blue" | "green" | "orange" | "red" | "violet" }) {
  return <span className={`console-mark ${tone}`} aria-hidden="true" />;
}

export default function PrimaryView({ pain, projectId: _projectId, onFeedback, onCompile, onRunLoop, loopRunning, loopState }: Props) {
  const { t, locale } = useI18n();
  const zh = locale === "zh";
  const [loading, setLoading] = useState(false);
  const [errorNote, setErrorNote] = useState<string | null>(null);
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null);
  const evidence = useMemo(() => (pain ? normalizeEvidence(pain).slice().sort((a, b) => weightOf(b) - weightOf(a)) : []), [pain]);
  const statusText = loopCopy(t, loopState, loopRunning);
  const confidence = confidenceValue(pain?.confidence);

  async function handleCompile() {
    if (!pain) return;
    setLoading(true);
    setErrorNote(null);
    try {
      const { improvement_id, task } = await compileTask(pain.id, undefined, locale);
      onCompile(task, improvement_id);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleAction(action: string, label: string) {
    if (!pain) return;
    setErrorNote(null);
    try {
      await recordFeedback("pain", pain.id, action);
      setFeedbackNote(t("primary.feedbackRecorded").replace("{label}", label));
      onFeedback(action);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err));
    }
  }

  if (!pain) {
    return (
      <section className="primary-console no-pain-console" aria-label={t("primary.noRecommendation")}>
        <section className="dash-card console-hero-panel">
          <div>
            <p className="console-kicker">{t("primary.selfAssessment")}</p>
            <h1>{t("primary.noRecommendation")}</h1>
            <p>{t("primary.noRecommendationCopy")}</p>
          </div>
          <div className="console-status-block">
            <span>{statusText}</span>
            <strong>{loopRunning ? t("primary.runningStatus") : t("primary.readyStatus")}</strong>
          </div>
        </section>
        <section className="dash-card empty-console-grid">
          <article><MiniMark tone="green"/><h2>{t("primary.desireTitle")}</h2><p>{t("primary.desireCopy")}</p></article>
          <article><MiniMark tone="orange"/><h2>{t("primary.painTitle")}</h2><p>{t("primary.painCopy")}</p></article>
          <article><MiniMark tone="violet"/><h2>{t("primary.feedbackTitle")}</h2><p>{t("primary.feedbackCopy")}</p></article>
        </section>
        <section className="dash-card console-command-panel">
          <button onClick={onRunLoop} disabled={loopRunning} className="btn-primary">{loopRunning ? t("overview.aiWorking") : t("overview.findNext")}</button>
        </section>
      </section>
    );
  }

  return (
    <section className="primary-console" aria-label={t("primary.recommendationTitle")}>
      <section className="dash-card console-hero-panel pain-hero">
        <div>
          <p className="console-kicker">{t("primary.selfAssessment")}</p>
          <h1>{pain.title}</h1>
          <p>{pain.description || t("primary.noPainDescription")}</p>
        </div>
        <div className="console-status-block">
          <span>{confidenceLabel(t, pain.confidence)}</span>
          <strong>{Math.round(confidence * 100)}%</strong>
        </div>
      </section>

      <section className="dash-card console-panel desire-summary-panel">
        <div className="console-panel-head"><MiniMark tone="green"/><h2>{t("primary.desireTitle")}</h2></div>
        <p>{t("primary.noDesireSummary")}</p>
        <div className="compact-metric-row"><span>{t("primary.visionClarity")}</span><b>{t("primary.toAnalyze")}</b><i style={{ width: "0%" }}/></div>
      </section>

      <section className="dash-card console-panel pain-now-panel">
        <div className="console-panel-head"><MiniMark tone="orange"/><h2>{t("primary.painTitle")}</h2></div>
        <p>{pain.consequence || t("primary.consequencePending")}</p>
        <div className="pain-flags-row">
          {(pain.flags?.length ? pain.flags : [t("primary.noRealTag")]).slice(0, 4).map((flag) => <span key={flag}>{flag}</span>)}
        </div>
      </section>

      <section className="dash-card console-panel evidence-panel">
        <div className="console-panel-head"><MiniMark tone="blue"/><h2>{zh ? "来源与证据" : "Sources"}</h2><span>{zh ? `${evidence.length || 0} 个来源` : `${evidence.length || 0} sources`}</span></div>
        <ul className="console-evidence-list">
          {(evidence.length ? evidence : [
            { kind: "empty", uri: "no-real-evidence", claim: zh ? "暂无真实来源；不会显示伪造 README、roadmap 或运行时证据。" : "No real sources yet. README, roadmap, or runtime evidence is never fabricated here." },
          ]).slice(0, 5).map((e, i) => (
            <li key={`${e.kind}-${e.uri}-${i}`}>
              <b>{i + 1}</b>
              <strong>{evidenceClaim(t, e)}</strong>
              <span>{e.kind} · {e.weight != null ? `${Math.round(e.weight * 100)}%` : t("desktop.details.source")}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="dash-card console-panel action-panel-fixed">
        <div className="console-panel-head"><MiniMark tone="violet"/><h2>{t("primary.decisionPanel")}</h2></div>
        <p>{t("primary.decisionCopy")}</p>
        <div className="decision-button-grid">
          <button onClick={handleCompile} disabled={loading} className="compile-button">
            <strong>{loading ? t("primary.creating") : t("primary.createTask")}</strong>
            <small>{t("primary.createTaskCopy")}</small>
          </button>
          {ACTIONS.map((action) => (
            <button key={action.value} className={`decision-tile ${action.tone}`} onClick={() => handleAction(action.value, t(action.labelKey))}>
              <strong>{t(action.labelKey)}</strong>
              <span>{t(action.hintKey)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="dash-card console-panel status-panel-fixed">
        <div className="console-panel-head"><MiniMark tone="red"/><h2>{t("primary.liveStatus")}</h2></div>
        <div className="status-stack">
          <div><span>{t("primary.loopLabel")}</span><b>{statusText}</b></div>
          <div><span>{t("primary.capability")}</span><b>{pain.capability_id || "primary-pain"}</b></div>
          <div><span>{t("primary.feedbackLabel")}</span><b>{pain.feedback_decision || t("primary.waitingOwner")}</b></div>
        </div>
        {feedbackNote && <p className="result-banner result-success" role="status">{feedbackNote}</p>}
        {errorNote && <p className="result-banner result-error" role="alert">{errorNote}</p>}
      </section>
    </section>
  );
}
