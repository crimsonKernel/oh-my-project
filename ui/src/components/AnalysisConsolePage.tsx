import { useMemo, useState, type ReactNode } from "react";
import { compileTask, type CompiledTask, type EvidenceRef, type Pain, type ProjectAutoInit } from "../ipc";
import { useI18n } from "../i18n";

export type AnalysisPageKind = "desire" | "pain" | "evidence" | "actions";

type Props = {
  kind: AnalysisPageKind;
  pain: Pain | null;
  initResult: ProjectAutoInit | null;
  loopRunning: boolean;
  loopState?: string | null;
  onRunLoop: () => void;
  onCompile: (task: CompiledTask, improvementId: number) => void;
};

function percent(value?: number) {
  if (value == null) return null;
  const normalized = value > 1 ? value / 100 : value;
  return Math.max(0, Math.min(1, normalized));
}

function productTarget(initResult: ProjectAutoInit | null) {
  return initResult?.product_target || initResult?.productTarget || null;
}

function candidates(initResult: ProjectAutoInit | null) {
  return initResult?.candidate_needs || initResult?.candidateNeeds || [];
}

function aspirations(initResult: ProjectAutoInit | null) {
  return initResult?.aspirational_needs || initResult?.aspirationalNeeds || [];
}

function missing(initResult: ProjectAutoInit | null) {
  return initResult?.missing_caps || initResult?.missingCaps || [];
}

function evidence(pain: Pain | null): EvidenceRef[] {
  return pain?.evidence_refs?.length ? pain.evidence_refs : pain?.evidence ?? [];
}

function Mark({ tone }: { tone: "green" | "orange" | "blue" | "violet" | "red" }) {
  return <span className={`console-mark ${tone}`} aria-hidden="true" />;
}

function Panel({ tone, title, meta, children }: { tone: "green" | "orange" | "blue" | "violet" | "red"; title: string; meta?: string; children: ReactNode }) {
  return (
    <section className="dash-card analysis-panel">
      <div className="console-panel-head">
        <Mark tone={tone} />
        <h2>{title}</h2>
        {meta && <span>{meta}</span>}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="analysis-copy empty-copy">{children}</p>;
}

function readableState(t: (key: string) => string, value?: string | null) {
  if (!value) return t("common.empty");
  const key = `state.${value}`;
  const translated = t(key);
  return translated === key ? value.replace(/_/g, " ") : translated;
}

export default function AnalysisConsolePage({ kind, pain, initResult, loopRunning, loopState, onRunLoop, onCompile }: Props) {
  const { t, locale } = useI18n();
  const zh = locale === "zh";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ev = useMemo(() => evidence(pain), [pain]);
  const conf = percent(pain?.confidence);
  const target = productTarget(initResult);
  const aspirationRows = aspirations(initResult).slice(0, 5);
  const missingRows = missing(initResult).slice(0, 6);
  const candidateRows = candidates(initResult).slice(0, 5);
  const pageTitle = {
    desire: zh ? "项目方向" : "Product direction",
    pain: zh ? "当前阻碍" : "Current blocker",
    evidence: zh ? "理由与证据" : "Reasons and evidence",
    actions: zh ? "生成交接说明" : "Create handoff",
  }[kind];
  const pageCopy = {
    desire: zh ? "先看这个项目想去哪里，以及还缺什么能力。" : "Start with where this project is trying to go and what it still lacks.",
    pain: zh ? "这里只展示当前最值得先处理的真实阻碍，不补写猜测。" : "This page only shows the real blocker worth addressing first. No guessed issues are added.",
    evidence: zh ? "每条判断都应该能追溯到真实来源；没有来源时，就保持空状态。" : "Every judgment should point back to a real source. If no source exists, the empty state stays honest.",
    actions: zh ? "把确认过的阻碍整理成一份可执行、可验收、可分享的交接说明。" : "Turn a confirmed blocker into a handoff that is actionable, reviewable, and ready to share.",
  }[kind];

  async function handleCompile() {
    if (!pain) return;
    setLoading(true);
    setError(null);
    try {
      const { improvement_id, task } = await compileTask(pain.id, undefined, locale);
      onCompile(task, improvement_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const desirePanels = (
    <>
      <Panel tone="green" title={zh ? "项目目标" : "Project goal"} meta={target ? t("common.done") : t("state.waiting")}>
        {target ? <p className="analysis-copy">{target}</p> : <Empty>{zh ? "还没有读取到真实项目目标。请先选择项目并运行分析。" : "No real project goal has been loaded yet. Choose a project and run analysis first."}</Empty>}
        <div className="analysis-meter"><span>{zh ? "读取状态" : "Read status"}</span><b>{target ? (zh ? "已读取" : "Loaded") : (zh ? "待分析" : "Waiting for analysis")}</b><i style={{ width: target ? "100%" : "0%" }} /></div>
      </Panel>
      <Panel tone="violet" title={zh ? "长期方向" : "Long-term direction"} meta={String(aspirationRows.length)}>
        {aspirationRows.length ? <ul className="analysis-list">{aspirationRows.map((a) => <li key={`${a.capability_id}-${a.title}`}>{a.title}</li>)}</ul> : <Empty>{zh ? "还没有真实的长期方向条目。" : "No real long-term direction items have been returned yet."}</Empty>}
      </Panel>
      <Panel tone="blue" title={zh ? "还缺哪些能力" : "Missing capabilities"} meta={String(missingRows.length)}>
        {missingRows.length ? <ul className="analysis-list two-col">{missingRows.map((m) => <li key={m.id || m.name}>{m.name}</li>)}</ul> : <Empty>{zh ? "还没有真实的缺失能力数据。" : "No real missing-capability data has been returned yet."}</Empty>}
      </Panel>
      <Panel tone="orange" title={zh ? "可能的下一步" : "Possible next steps"} meta={String(candidateRows.length)}>
        {candidateRows.length ? <ul className="analysis-list">{candidateRows.map((c) => <li key={`${c.capability_id}-${c.title}`}>{c.title}</li>)}</ul> : <Empty>{zh ? "还没有真实的候选改进。" : "No real candidate improvements have been returned yet."}</Empty>}
      </Panel>
    </>
  );

  const painPanels = (
    <>
      <Panel tone="orange" title={zh ? "当前最该先处理的问题" : "Most important blocker right now"} meta={conf == null ? t("common.empty") : `${Math.round(conf * 100)}%`}>
        <h3 className="analysis-headline">{pain?.title || (zh ? "还没有真实阻碍" : "No real blocker yet")}</h3>
        <p className="analysis-copy">{pain?.description || (zh ? "运行分析后，这里才会展示当前最主要的问题；不会填充推测示例。" : "This area only fills after analysis returns a real blocker. No guessed examples are shown.")}</p>
      </Panel>
      <Panel tone="red" title={zh ? "为什么这件事重要" : "Why this matters"} meta={pain?.consequence ? t("common.done") : t("common.empty")}>
        {pain?.consequence ? <p className="analysis-copy">{pain.consequence}</p> : <Empty>{zh ? "还没有返回这项问题带来的具体影响。" : "No concrete impact has been returned for this blocker yet."}</Empty>}
      </Panel>
      <Panel tone="blue" title={zh ? "当前判断概况" : "Current assessment"} meta={readableState(t, loopRunning ? "running" : loopState || "ready")}>
        <div className="analysis-stat-grid"><div><span>{zh ? "是否已返回" : "Returned"}</span><b>{pain ? (zh ? "是" : "Yes") : (zh ? "否" : "No")}</b></div><div><span>{zh ? "状态" : "Status"}</span><b>{readableState(t, pain?.status) || "—"}</b></div><div><span>{zh ? "关联能力" : "Capability"}</span><b>{pain?.capability_id || "—"}</b></div><div><span>{zh ? "置信度" : "Confidence"}</span><b>{conf == null ? "—" : `${Math.round(conf * 100)}%`}</b></div></div>
      </Panel>
      <Panel tone="green" title={zh ? "辅助判断标签" : "Supporting tags"} meta={String(pain?.flags?.length || 0)}>
        {pain?.flags?.length ? <div className="analysis-tags">{pain.flags.map((flag) => <span key={flag}>{flag}</span>)}</div> : <Empty>{zh ? "还没有真实标签。" : "No real supporting tags have been returned yet."}</Empty>}
      </Panel>
    </>
  );

  const evidencePanels = (
    <>
      <Panel tone="blue" title={zh ? "来源链" : "Source trail"} meta={String(ev.length)}>
        {ev.length ? <ul className="analysis-list evidence-chain">{ev.slice(0, 6).map((e, i) => <li key={`${e.kind}-${e.uri}-${i}`}>{e.kind} · {e.claim || e.uri}</li>)}</ul> : <Empty>{zh ? "还没有真实来源；不会伪造 README、roadmap 或设计文档证据。" : "No real sources have been returned yet. README, roadmap, or design-document evidence is never fabricated here."}</Empty>}
      </Panel>
      <Panel tone="green" title={zh ? "仓库里的证据" : "Repository evidence"} meta={zh ? "真实数据" : "real data"}><Empty>{ev.some((e) => e.kind === "doc" || e.kind === "file") ? (zh ? "真实文件证据已经显示在上面的来源链中。" : "Real file evidence is already listed in the source trail above.") : (zh ? "还没有真实仓库证据。" : "No real repository evidence has been returned yet.")}</Empty></Panel>
      <Panel tone="violet" title={zh ? "项目目标的证据" : "Goal evidence"} meta={zh ? "真实数据" : "real data"}><Empty>{target ? (zh ? "项目目标来自当前项目初始化结果。" : "The project goal comes from the current project understanding result.") : (zh ? "还没有真实的项目目标证据。" : "No real goal evidence has been returned yet.")}</Empty></Panel>
      <Panel tone="orange" title={zh ? "历史反馈的证据" : "History evidence"} meta={zh ? "真实数据" : "real data"}><Empty>{pain?.feedback_decision ? (zh ? `当前反馈结论：${pain.feedback_decision}` : `Latest feedback result: ${pain.feedback_decision}`) : (zh ? "还没有真实的历史反馈证据。" : "No real feedback-history evidence has been returned yet.")}</Empty></Panel>
    </>
  );

  const actionPanels = (
    <>
      <Panel tone="violet" title={zh ? "把当前问题整理成交接说明" : "Create a handoff from this blocker"} meta={pain ? t("state.ready") : t("state.blocked")}>
        <h3 className="analysis-headline">{pain?.title || (zh ? "还没有可整理的问题" : "No blocker is ready for handoff yet")}</h3>
        <p className="analysis-copy">{pain ? (zh ? "这会把当前真实问题整理成包含范围、非目标、验收标准和验证计划的执行说明。" : "This will turn the current real blocker into an execution brief with scope, non-goals, acceptance criteria, and a verification plan.") : (zh ? "先运行分析，得到当前主要问题后再生成交接说明。" : "Run analysis first so a real current blocker exists before generating a handoff.")}</p>
        <div className="analysis-actions"><button onClick={handleCompile} disabled={!pain || loading} className="btn-primary">{loading ? (zh ? "生成中" : "Creating") : (zh ? "生成交接说明" : "Create handoff")}</button><button onClick={onRunLoop} disabled={loopRunning} className="btn-secondary">{zh ? "重新分析" : "Refresh analysis"}</button></div>
        {error && <p className="result-banner result-error">{error}</p>}
      </Panel>
      <Panel tone="green" title={zh ? "其他可能的下一步" : "Other possible next steps"} meta={String(candidateRows.length)}>
        {candidateRows.length ? <ul className="analysis-list">{candidateRows.map((item) => <li key={`${item.capability_id}-${item.title}`}>{item.title}</li>)}</ul> : <Empty>{zh ? "还没有真实候选项；不会展示示例任务。" : "No real alternative next steps have been returned yet. Example tasks are not shown here."}</Empty>}
      </Panel>
      <Panel tone="blue" title={zh ? "这份交接会包含什么" : "What this handoff will include"} meta={zh ? "说明" : "rules"}><ul className="analysis-list"><li>{zh ? "首屏直接展示完整判断，不需要长滚动页面" : "The first screen shows the full judgment without requiring a long scrolling page"}</li><li>{zh ? "每个任务都必须带真实来源和验收标准" : "Every task must include real sources and acceptance criteria"}</li><li>{zh ? "没有真实数据时，保持空状态诚实可见" : "When real data is missing, the empty state stays visible and honest"}</li></ul></Panel>
      <Panel tone="orange" title={zh ? "分享前的安全边界" : "Before sharing outside"} meta={zh ? "先检查再分享" : "review before sharing"}><p className="analysis-copy">{zh ? "默认只生成任务和预览，不会自动对外发送；所有外部动作都必须能审阅、取消并查到来源。" : "By default this page only creates the handoff and preview. It does not send anything outward automatically, and every external action should stay reviewable, cancellable, and tied to a real source."}</p></Panel>
    </>
  );

  return (
    <section className={`analysis-console analysis-${kind}`} aria-label={pageTitle}>
      <section className="dash-card analysis-hero">
        <div><p className="console-kicker">{pageTitle}</p><h1>{pageTitle}</h1><p>{pageCopy}</p></div>
        <div className="console-status-block"><span>{readableState(t, loopRunning ? "running" : loopState || "ready")}</span><strong>{zh ? "分析页" : kind.toUpperCase()}</strong></div>
      </section>
      {kind === "desire" && desirePanels}
      {kind === "pain" && painPanels}
      {kind === "evidence" && evidencePanels}
      {kind === "actions" && actionPanels}
    </section>
  );
}
