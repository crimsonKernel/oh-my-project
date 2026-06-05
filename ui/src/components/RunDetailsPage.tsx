import { useEffect, useState } from "react";
import { loopDetail, normalizeError, type EvidenceRef, type LoopDetail, type LoopStageDetail, type MemoryEvent, type OwnerFacingError } from "../ipc";
import { useI18n } from "../i18n";

type Props = {
  runId: number | null;
  onRunLoop: () => void;
};

function eventType(event: MemoryEvent) {
  return event.eventType ?? event.event_type;
}

function eventStatus(event: MemoryEvent) {
  return event.sourceStatus ?? event.source_status;
}

function recovery(stage: LoopStageDetail) {
  return stage.recoveryActions ?? stage.recovery_actions ?? [];
}

function payloadLine(value: Record<string, unknown> | null | undefined) {
  if (!value) return "";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}

function evidencePath(ref: EvidenceRef) {
  return ref.sourcePath || ref.source_path || ref.uri;
}

function evidenceSnippet(ref: EvidenceRef) {
  return ref.snippet || ref.hash || "";
}

function Panel({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section className="dash-card ops-panel details-panel">
      <div className="console-panel-head"><span className="console-mark blue"/><h2>{title}</h2>{meta && <span>{meta}</span>}</div>
      {children}
    </section>
  );
}

export default function RunDetailsPage({ runId, onRunLoop }: Props) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<LoopDetail | null>(null);
  const [error, setError] = useState<OwnerFacingError | null>(null);
  const [loading, setLoading] = useState(false);

  function stageTitle(stage: string) {
    const key = `runDetails.stage.${stage}`;
    const translated = t(key);
    return translated === key ? stage.replace(/_/g, " ") : translated;
  }

  function readableState(value?: string | null) {
    if (!value) return t("common.loading");
    const key = `state.${value}`;
    const translated = t(key);
    return translated === key ? value.replace(/_/g, " ") : translated;
  }

  function stageSummary(stage: LoopStageDetail) {
    return stage.outputSummary ?? stage.output_summary ?? t("runDetails.noDisplayOutput");
  }

  function stageDecision(stage: LoopStageDetail) {
    return stage.decisionSummary ?? stage.decision_summary ?? t("runDetails.noDecisionSummary");
  }

  useEffect(() => {
    if (!runId) return;
    setLoading(true);
    setError(null);
    loopDetail(runId)
      .then(setDetail)
      .catch((err) => setError(normalizeError(err)))
      .finally(() => setLoading(false));
  }, [runId]);

  if (!runId) {
    return (
      <section className="ops-console details-console" aria-label={t("runDetails.title")}>
        <section className="dash-card ops-hero">
          <div><p className="console-kicker">{t("runDetails.detail")}</p><h1>{t("runDetails.emptyTitle")}</h1><p>{t("runDetails.emptyCopy")}</p></div>
          <div className="console-status-block"><span>{t("common.empty")}</span><strong>{t("runDetails.detail")}</strong></div>
        </section>
        <Panel title={t("runDetails.next")}><p className="analysis-copy">{t("runDetails.nextCopy")}</p><div className="ops-action-row"><button className="btn-primary" onClick={onRunLoop}>{t("app.runAnalysis")}</button></div></Panel>
        <Panel title={t("runDetails.transparency")}><ul className="analysis-list"><li>{t("runDetails.transparency1")}</li><li>{t("runDetails.transparency2")}</li><li>{t("runDetails.transparency3")}</li></ul></Panel>
        <Panel title={t("runDetails.memory")}><p className="analysis-copy empty-copy">{t("runDetails.noMemory")}</p></Panel>
        <Panel title={t("runDetails.evidence")}><p className="analysis-copy empty-copy">{t("runDetails.noEvidence")}</p></Panel>
      </section>
    );
  }

  const stages = detail?.stages ?? [];
  const memory = detail?.memoryEvents ?? detail?.memory_events ?? [];
  const evidence = detail?.evidenceChain ?? detail?.evidence_chain ?? [];
  const decision = detail?.decisionSummary ?? detail?.decision_summary;

  return (
    <section className="ops-console details-console" aria-label={t("runDetails.title")}>
      <section className="dash-card ops-hero">
        <div>
          <p className="console-kicker">{t("runDetails.title")}</p>
          <h1>{t("runDetails.runLabel").replace("{id}", String(runId))}</h1>
          <p>{loading ? t("runDetails.reading") : decision || t("runDetails.stepOutput")}</p>
        </div>
        <div className="console-status-block"><span>{readableState(detail?.run.userState ?? detail?.run.user_state ?? detail?.run.state ?? "running")}</span><strong>{t("runDetails.trace")}</strong></div>
      </section>

      <Panel title={t("runDetails.timeline")} meta={t("runDetails.stages").replace("{count}", String(stages.length))}>
        {error ? <p className="result-banner result-error">{error.message} {error.recovery}</p> : (
          <ul className="analysis-list evidence-chain detail-stage-list">
            {stages.length ? stages.map((stage) => (
              <li key={stage.stage}>
                <strong>{stageTitle(stage.stage)} · {readableState(stage.status)}</strong>
                <span>{stageSummary(stage)}</span>
              </li>
            )) : <li>{t("runDetails.noStages")}</li>}
          </ul>
        )}
      </Panel>

      <Panel title={t("runDetails.stepOutput")} meta={t("runDetails.transparent")}>
        <div className="detail-scroll-list">
          {stages.length ? stages.map((stage) => (
            <details key={`${stage.stage}-detail`} className="detail-step-card">
              <summary>{stageTitle(stage.stage)} <span>{readableState(stage.status)}</span></summary>
              <p>{stageSummary(stage)}</p>
              <p><b>{t("runDetails.decision")}:</b> {stageDecision(stage)}</p>
              {recovery(stage).length > 0 && <p><b>{t("runDetails.recovery")}:</b> {recovery(stage).join(" / ")}</p>}
              {payloadLine(stage.artifact) && <pre>{payloadLine(stage.artifact)}</pre>}
            </details>
          )) : <p className="analysis-copy empty-copy">{t("runDetails.noExpandableOutput")}</p>}
        </div>
      </Panel>

      <Panel title={t("runDetails.memory")} meta={t("runDetails.events").replace("{count}", String(memory.length))}>
        <ul className="analysis-list evidence-chain detail-memory-list">
          {memory.length ? memory.map((event) => (
            <li key={event.id}><strong>{eventType(event)}</strong><span>{readableState(eventStatus(event))} · {event.createdAt ?? event.created_at ?? t("runDetails.noTime")}</span></li>
          )) : <li>{t("runDetails.noMemory")}</li>}
        </ul>
      </Panel>

      <Panel title={t("runDetails.evidence")} meta={t("runDetails.refs").replace("{count}", String(evidence.length))}>
        <ul className="analysis-list evidence-chain">
          {evidence.length ? evidence.map((ref, index) => (
            <li key={`${ref.kind}-${ref.uri}-${index}`}>
              <strong>{ref.kind} · {evidencePath(ref)}</strong>
              <span>{evidenceSnippet(ref) || t("common.traceableSource")}</span>
            </li>
          )) : <li>{t("runDetails.noEvidence")}</li>}
        </ul>
      </Panel>
    </section>
  );
}
