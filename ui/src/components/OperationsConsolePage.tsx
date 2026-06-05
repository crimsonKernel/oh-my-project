import type { ReactNode } from "react";
import type { Pain, ProjectAutoInit } from "../ipc";
import { useI18n } from "../i18n";

export type OperationsPageKind = "feedback" | "agents" | "terminal" | "learning" | "history" | "diagnostics" | "settings";

type Props = {
  kind: OperationsPageKind;
  pain: Pain | null;
  pains: Pain[];
  initResult: ProjectAutoInit | null;
  workspaceName: string;
  rootPath: string;
  loopRunning: boolean;
  loopState?: string | null;
  engineReady: boolean;
  engineError?: string | null;
  initError?: string | null;
  onRunLoop: () => void;
  onOpenSettings: () => void;
  onOpenDiagnostics: () => void;
  onOpenWorkspace: () => void;
};

function target(initResult: ProjectAutoInit | null) {
  return initResult?.product_target || initResult?.productTarget || null;
}

function missingCaps(initResult: ProjectAutoInit | null) {
  return initResult?.missing_caps || initResult?.missingCaps || [];
}

function candidateNeeds(initResult: ProjectAutoInit | null) {
  return initResult?.candidate_needs || initResult?.candidateNeeds || [];
}

function confidence(pain: Pain | null) {
  if (pain?.confidence == null) return null;
  const value = pain.confidence > 1 ? pain.confidence / 100 : pain.confidence;
  return Math.round(Math.max(0, Math.min(1, value)) * 100);
}

function Dot({ tone }: { tone: "green" | "orange" | "blue" | "violet" | "red" }) {
  return <span className={`console-mark ${tone}`} aria-hidden="true" />;
}

function Panel({ tone, title, meta, children }: { tone: "green" | "orange" | "blue" | "violet" | "red"; title: string; meta?: string; children: ReactNode }) {
  return (
    <section className="dash-card ops-panel">
      <div className="console-panel-head">
        <Dot tone={tone} />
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

export default function OperationsConsolePage({
  kind,
  pain,
  pains,
  initResult,
  workspaceName,
  rootPath,
  loopRunning,
  loopState,
  engineReady,
  engineError,
  initError,
  onRunLoop,
  onOpenSettings,
  onOpenDiagnostics,
  onOpenWorkspace,
}: Props) {
  const { t, locale } = useI18n();
  const zh = locale === "zh";
  const pageText: Record<OperationsPageKind, { title: string; copy: string; code: string }> = {
    feedback: {
      title: zh ? "用户反馈" : "User feedback",
      copy: zh ? "这里记录用户是否认可上一次建议，以及后续判断要不要跟着调整。" : "This page records whether the last recommendation was accepted and how later judgment should adjust.",
      code: zh ? "反馈" : "FEEDBACK",
    },
    agents: {
      title: zh ? "判断流程" : "Decision flow",
      copy: zh ? "这里解释软件如何从项目目标、当前问题和历史反馈中得出下一步建议。" : "This page explains how the app turns goals, current blockers, and past feedback into the next recommendation.",
      code: zh ? "流程" : "FLOW",
    },
    terminal: {
      title: zh ? "运行事件" : "Run events",
      copy: zh ? "用短日志展示当前分析、报错和运行状态，避免把主界面变成长报告。" : "This page uses short logs to show analysis progress, errors, and runtime state without turning the main UI into a long report.",
      code: zh ? "运行" : "RUN",
    },
    learning: {
      title: zh ? "历史记忆" : "Learning history",
      copy: zh ? "把过去的问题、结果和验证留下来，让下一轮判断更准确。" : "This page keeps past blockers, outcomes, and verification so the next round can judge more accurately.",
      code: zh ? "记忆" : "LEARN",
    },
    history: {
      title: zh ? "历史问题" : "Issue history",
      copy: zh ? "快速查看当前项目过去遇到过什么问题，以及它们现在的状态。" : "Quickly review the issues this project has seen before and where they stand now.",
      code: zh ? "历史" : "HISTORY",
    },
    diagnostics: {
      title: zh ? "系统诊断" : "Diagnostics",
      copy: zh ? "先确认引擎、工作区和分析流程都健康，再相信下一条建议。" : "Confirm the engine, workspace, and analysis loop are healthy before trusting the next recommendation.",
      code: zh ? "诊断" : "DIAG",
    },
    settings: {
      title: zh ? "控制台设置" : "Console settings",
      copy: zh ? "语言、运行方式、快捷键和界面外观都从这里统一管理。" : "Language, runtime behavior, shortcuts, and appearance are all managed here.",
      code: zh ? "设置" : "SETTINGS",
    },
  };
  const info = {
    ...pageText[kind],
    ...(kind === "history"
      ? { copy: t("ops.history.copy"), code: t("ops.history.code") }
      : kind === "diagnostics"
        ? { copy: t("ops.diagnostics.copy"), code: t("ops.diagnostics.code") }
        : kind === "settings"
          ? { copy: t("ops.settings.copy"), code: t("ops.settings.code") }
          : {}),
  };
  const painRows = (pains.length ? pains : pain ? [pain] : []).slice(0, 6);
  const caps = missingCaps(initResult).slice(0, 6);
  const needs = candidateNeeds(initResult).slice(0, 5);
  const err = engineError || initError;
  const conf = confidence(pain);
  const eventRows = [
    loopRunning ? "analysis_loop=running" : null,
    loopState && loopState !== "ready" ? `loop_state=${loopState}` : null,
    err ? `last_error=${err}` : null,
  ].filter(Boolean) as string[];
  const statusLabel = readableState(t, loopRunning ? "running" : loopState || "ready");

  return (
    <section className={`ops-console ops-${kind}`} aria-label={info.title}>
      <section className="dash-card ops-hero">
        <div>
          <p className="console-kicker">{info.title}</p>
          <h1>{info.title}</h1>
          <p>{info.copy}</p>
        </div>
        <div className="console-status-block">
          <span>{statusLabel}</span>
          <strong>{info.code}</strong>
        </div>
      </section>

      {kind === "feedback" && (
        <>
          <Panel tone="green" title={zh ? "用户怎么回应上次建议" : "How the user responded"} meta={zh ? "用于校准" : "used for calibration"}>
            <p className="analysis-copy">{zh ? "这里只展示真实用户反馈或相关设置入口；没有真实记录时，不会补示例数据。" : "This page only shows real user feedback or the relevant settings entry. When no record exists, no example data is filled in."}</p>
            <div className="ops-action-row"><button className="btn-primary" onClick={onRunLoop} disabled={loopRunning}>{zh ? "重新检查反馈相关信息" : "Refresh feedback context"}</button><button className="btn-secondary" onClick={onOpenSettings}>{zh ? "打开反馈相关设置" : "Open feedback settings"}</button></div>
          </Panel>
          <Panel tone="orange" title={zh ? "当前结论" : "Current conclusion"} meta={pain?.feedback_decision || t("common.empty")}><h3 className="analysis-headline">{pain?.title || (zh ? "等待真实问题记录" : "Waiting for a real issue record")}</h3><p className="analysis-copy">{pain?.feedback_decision || pain?.consequence || (zh ? "还没有真实反馈结论。" : "No real feedback conclusion has been returned yet.")}</p></Panel>
          <Panel tone="blue" title={zh ? "会参考哪些信号" : "Signals used here"} meta={zh ? "真实数据优先" : "real inputs first"}><ul className="analysis-list"><li>{zh ? "用户反馈" : "user feedback"}</li><li>{zh ? "代码变更结果" : "code changes"}</li><li>{zh ? "验证结果" : "verification result"}</li><li>{zh ? "历史问题状态" : "historical issue status"}</li></ul></Panel>
          <Panel tone="violet" title={zh ? "边界说明" : "Guardrail"} meta={zh ? "避免误判" : "avoid drift"}><p className="analysis-copy">{zh ? "这部分不会混入仓库扫描或运行时证据，只用来校准历史判断和用户回应。" : "This area does not mix in repository-scan or runtime evidence. It only calibrates past judgment against user response."}</p></Panel>
        </>
      )}

      {kind === "agents" && (
        <>
          <Panel tone="green" title={zh ? "第 1 步：看项目目标" : "Step 1: read the project goal"} meta={target(initResult) ? t("common.done") : t("common.empty")}>{target(initResult) ? <p className="analysis-copy">{target(initResult)}</p> : <Empty>{zh ? "还没有读取到真实项目目标。" : "No real project goal has been loaded yet."}</Empty>}</Panel>
          <Panel tone="orange" title={zh ? "第 2 步：找当前主问题" : "Step 2: find the main current blocker"} meta={conf == null ? t("common.empty") : `${conf}%`}><h3 className="analysis-headline">{pain?.title || (zh ? "等待真实主问题" : "Waiting for a real main blocker")}</h3><p className="analysis-copy">{pain?.description || (zh ? "还没有真实问题描述。" : "No real blocker description has been returned yet.")}</p></Panel>
          <Panel tone="blue" title={zh ? "第 3 步：参考历史反馈" : "Step 3: check past feedback"} meta={zh ? "帮助校准" : "used for calibration"}><p className="analysis-copy">{zh ? "软件会结合历史结果、用户反馈和验证结果，决定要不要继续沿着当前判断前进。" : "The app combines past outcomes, user feedback, and verification results to decide whether the current judgment should continue."}</p></Panel>
          <Panel tone="violet" title={zh ? "最后怎么得出结果" : "How the final result is chosen"} meta={zh ? "规则" : "rules"}><ul className="analysis-list"><li>{zh ? "检查证据是否完整" : "Check evidence completeness"}</li><li>{zh ? "合并复核结果" : "Merge second-pass review"}</li><li>{zh ? "按优先级排序" : "Weight by priority"}</li><li>{zh ? "输出最终问题或下一轮动作" : "Output the final blocker or next-round action"}</li></ul></Panel>
        </>
      )}

      {kind === "terminal" && (
        <>
          <Panel tone="blue" title={zh ? "最近事件" : "Recent events"} meta={zh ? "仅真实日志" : "real logs only"}><div className="ops-terminal">{eventRows.length ? eventRows.map((line) => <code key={line}>{line}</code>) : <code>{zh ? "当前没有新的真实运行事件" : "no real runtime events right now"}</code>}</div></Panel>
          <Panel tone="green" title={zh ? "本地引擎状态" : "Local engine status"} meta={engineReady ? (zh ? "可用" : "ready") : (zh ? "需要处理" : "needs attention")}><p className="analysis-copy">{engineReady ? (zh ? "本地引擎已连接，可以继续读取项目、分析问题和生成交接说明。" : "The local engine is connected and can read the project, analyze issues, and create handoffs.") : (zh ? "本地引擎还没准备好，请打开诊断查看恢复建议。" : "The local engine is not ready yet. Open diagnostics for recovery guidance.")}</p></Panel>
          <Panel tone="orange" title={zh ? "当前运行情况" : "Current run status"} meta={loopRunning ? t("state.active") : (zh ? "空闲" : "idle")}><p className="analysis-copy">{loopRunning ? (zh ? "分析正在运行，页面会在首屏持续更新状态。" : "Analysis is running and this page will keep the status updated in place.") : (zh ? "当前没有正在运行的分析任务。" : "There is no analysis task running right now.")}</p></Panel>
          <Panel tone="red" title={zh ? "最近错误" : "Latest error"} meta={err ? (zh ? "需要处理" : "needs action") : (zh ? "正常" : "clear")}><p className="analysis-copy">{err || (zh ? "目前没有已知错误。" : "No known error right now.")}</p></Panel>
        </>
      )}

      {kind === "learning" && (
        <>
          <Panel tone="violet" title={zh ? "系统记住了什么" : "What the app remembers"} meta={zh ? `${painRows.length} 条问题` : `${painRows.length} issues`}>{painRows.length ? <ul className="analysis-list">{painRows.map((p) => <li key={`${p.id}-${p.title}`}>{readableState(t, p.status)} · {p.title}</li>)}</ul> : <Empty>{zh ? "还没有真实历史问题。" : "No real historical issues have been recorded yet."}</Empty>}</Panel>
          <Panel tone="green" title={zh ? "长期方向何时会升级" : "When long-term goals move up"} meta={zh ? "长期判断" : "long term"}><p className="analysis-copy">{zh ? "当项目变化足够大，或用户明确提高目标时，长期方向会进入下一轮核心判断。" : "When the project changes enough, or the user clearly raises the bar, long-term direction moves into the next core judgment round."}</p></Panel>
          <Panel tone="blue" title={zh ? "仍然缺少的能力" : "Capabilities still missing"} meta={String(caps.length)}>{caps.length ? <ul className="analysis-list two-col">{caps.map((c) => <li key={c.id || c.name}>{c.name}</li>)}</ul> : <Empty>{zh ? "还没有真实缺失能力数据。" : "No real missing-capability data has been returned yet."}</Empty>}</Panel>
          <Panel tone="orange" title={zh ? "后续可能要补的东西" : "Things likely needed next"} meta={String(needs.length)}>{needs.length ? <ul className="analysis-list">{needs.map((item) => <li key={`${item.capability_id}-${item.title}`}>{item.title}</li>)}</ul> : <Empty>{zh ? "还没有真实后续需求输入。" : "No real follow-up need has been returned yet."}</Empty>}</Panel>
        </>
      )}

      {kind === "history" && (
        <>
          <Panel tone="orange" title={t("ops.history.timeline")} meta={String(painRows.length)}>{painRows.length ? <ul className="analysis-list evidence-chain">{painRows.map((p) => { const pConf = confidence(p); return <li key={`${p.id}-${p.title}`}>{readableState(t, p.status)} · {pConf == null ? "—" : `${pConf}%`} · {p.title}</li>; })}</ul> : <Empty>{zh ? "还没有历史问题；连接项目并运行分析后，这里才会显示真实摘要。" : "No issue history exists yet. Connect a project and run analysis to see real summaries here."}</Empty>}</Panel>
          <Panel tone="green" title={t("ops.history.currentPrimary")} meta={pain ? readableState(t, pain.status) : t("common.empty")}><h3 className="analysis-headline">{pain?.title || t("ops.history.noCurrentPain")}</h3><p className="analysis-copy">{pain?.description || (zh ? "还没有真实的当前主问题描述。" : "No real description exists yet for the current primary issue.")}</p></Panel>
          <Panel tone="blue" title={t("ops.workspace")} meta={workspaceName}><p className="analysis-copy">{rootPath || (zh ? "还没有选择项目文件夹" : "No project folder selected yet")}</p><div className="ops-action-row"><button className="btn-secondary" onClick={onOpenWorkspace}>{t("shell.switchWorkspace")}</button></div></Panel>
          <Panel tone="violet" title={t("ops.history.memoryRule")} meta={zh ? "真实可查" : "real source"}><p className="analysis-copy">{zh ? "每个问题、改进任务和验证结果都必须能追溯回真实来源。" : "Every issue, improvement task, and verification result should trace back to a real source."}</p></Panel>
        </>
      )}

      {kind === "diagnostics" && (
        <>
          <Panel tone={engineReady ? "green" : "red"} title={t("ops.engine")} meta={engineReady ? t("state.ready") : (zh ? "未就绪" : "not ready")}><p className="analysis-copy">{engineReady ? (zh ? "桌面外壳已经和本地 Python 引擎建立连接。" : "The desktop shell is connected to the local Python engine.") : (zh ? "本地引擎目前不可用；请打开完整诊断查看 sidecar、Python 和 API key 状态。" : "The local engine is unavailable right now. Open full diagnostics to inspect the sidecar, Python, and API key status.")}</p><div className="ops-action-row"><button className="btn-primary" onClick={onOpenDiagnostics}>{t("ops.diagnostics.openFull")}</button></div></Panel>
          <Panel tone="blue" title={t("ops.workspace")} meta={workspaceName}><p className="analysis-copy">{rootPath || (zh ? "还没有选择项目文件夹" : "No project folder selected yet")}</p></Panel>
          <Panel tone="orange" title={t("ops.analysisState")} meta={readableState(t, loopRunning ? "running" : loopState || "ready")}><p className="analysis-copy">{loopRunning ? (zh ? "当前分析正在运行。" : "Analysis is currently running.") : (zh ? "当前没有运行中的分析，可重新读取项目。" : "No analysis is running right now. You can reread the project.")}</p><div className="ops-action-row"><button className="btn-secondary" onClick={onRunLoop} disabled={loopRunning}>{t("app.runAnalysis")}</button></div></Panel>
          <Panel tone={err ? "red" : "green"} title={t("ops.lastError")} meta={err ? (zh ? "需要处理" : "needs attention") : (zh ? "正常" : "clear")}><p className="analysis-copy">{err || (zh ? "目前没有已知错误。" : "No known error right now.")}</p></Panel>
        </>
      )}

      {kind === "settings" && (
        <>
          <Panel tone="violet" title={t("ops.settings.general")} meta={zh ? "语言" : "language"}><p className="analysis-copy">{t("ops.settings.generalCopy")}</p><div className="ops-action-row"><button className="btn-primary" onClick={onOpenSettings}>{t("command.settings")}</button></div></Panel>
          <Panel tone="blue" title={zh ? "运行边界" : "Runtime boundary"} meta={zh ? "默认保存在本地" : "kept local"}><p className="analysis-copy">{zh ? "默认在本地读取项目并保存历史；高风险外部动作仍然需要明确确认。" : "By default the app reads project files locally and keeps history locally. Higher-risk outside actions still require explicit confirmation."}</p></Panel>
          <Panel tone="green" title={t("ops.settings.shortcuts")} meta={zh ? "桌面快捷键" : "desktop shortcuts"}><ul className="analysis-list"><li>Ctrl/⌘ + K：{zh ? "打开命令面板" : "open the command palette"}</li><li>Ctrl/⌘ + O：{zh ? "切换项目" : "switch project"}</li><li>Enter：{zh ? "继续当前推荐动作" : "continue the recommended action"}</li><li>Esc：{zh ? "取消或关闭当前层" : "cancel or close the current layer"}</li></ul></Panel>
          <Panel tone="orange" title={t("ops.settings.appearance")} meta={zh ? "当前界面风格" : "current desktop style"}><p className="analysis-copy">{zh ? "桌面暗色控制台、固定首屏、避免长页面滚动，输入区域保持统一风格。" : "The app uses a dark desktop console style, keeps a fixed first screen, avoids long page scrolling, and keeps input areas visually consistent."}</p></Panel>
        </>
      )}
    </section>
  );
}
