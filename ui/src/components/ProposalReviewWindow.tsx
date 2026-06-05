import { useEffect, useMemo, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  listRejectedProposals,
  normalizeError,
  type OwnerFacingError,
  type RejectedProposal,
} from "../ipc";
import { useI18n } from "../i18n";

type ProposalReviewContext = {
  projectId: number;
  path: string;
};

const PROPOSAL_REVIEW_CONTEXT_KEY = "oh-my-product.proposalReviewContext";

function basename(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() || "Workspace";
}

function readContext(): ProposalReviewContext | null {
  try {
    const raw = window.localStorage.getItem(PROPOSAL_REVIEW_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProposalReviewContext>;
    if (!parsed.projectId || !parsed.path) return null;
    return { projectId: parsed.projectId, path: parsed.path };
  } catch {
    return null;
  }
}

function proposalRunId(proposal: RejectedProposal) {
  return proposal.runId ?? proposal.run_id ?? null;
}

function proposalStage(proposal: RejectedProposal) {
  return proposal.sourceStage ?? proposal.source_stage ?? "proposal";
}

function proposalCapability(proposal: RejectedProposal) {
  return proposal.capabilityId ?? proposal.capability_id ?? "unassigned";
}

function proposalTime(proposal: RejectedProposal) {
  return proposal.createdAt ?? proposal.created_at ?? "";
}

export default function ProposalReviewWindow() {
  const { t } = useI18n();
  const [context, setContext] = useState<ProposalReviewContext | null>(() => readContext());
  const [proposals, setProposals] = useState<RejectedProposal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<OwnerFacingError | null>(null);

  const grouped = useMemo(
    () => proposals.slice().sort((a, b) => (proposalRunId(b) ?? 0) - (proposalRunId(a) ?? 0)),
    [proposals],
  );

  async function load(nextContext = context) {
    if (!nextContext) return;
    setLoading(true);
    setError(null);
    try {
      setProposals(await listRejectedProposals(nextContext.projectId));
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const applyContext = (next: ProposalReviewContext) => {
      window.localStorage.setItem(PROPOSAL_REVIEW_CONTEXT_KEY, JSON.stringify(next));
      setContext(next);
      void load(next);
    };
    const current = readContext();
    if (current) applyContext(current);
    let unlisten: (() => void) | undefined;
    void listen<ProposalReviewContext>("proposal-review-context", ({ payload }) => {
      if (payload?.projectId && payload?.path) applyContext({ projectId: payload.projectId, path: payload.path });
    }).then((fn) => {
      unlisten = fn;
    }).catch(() => undefined);
    return () => {
      unlisten?.();
    };
  }, []);

  if (!context) {
    return (
      <main className="proposal-review-shell">
        <section className="proposal-review-empty">
          <h1>{t("proposalReview.emptyContextTitle")}</h1>
          <p>{t("proposalReview.emptyContextCopy")}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="proposal-review-shell" aria-label={t("proposalReview.title")}>
      <header className="proposal-review-header">
        <div>
          <p>{t("proposalReview.windowTitle")}</p>
          <h1>{t("proposalReview.title")}</h1>
          <span title={context.path}>{basename(context.path)} · {context.path}</span>
        </div>
        <button type="button" onClick={() => { void load(); }} disabled={loading}>
          {loading ? t("proposalReview.refreshing") : t("proposalReview.refresh")}
        </button>
      </header>

      {error && <section className="proposal-review-error"><b>{error.message}</b><span>{error.recovery}</span></section>}

      <section className="proposal-review-list">
        {loading && !grouped.length ? (
          <div className="proposal-review-empty">
            <h2>{t("proposalReview.loadingTitle")}</h2>
            <p>{t("proposalReview.loadingCopy")}</p>
          </div>
        ) : grouped.length ? grouped.map((proposal) => (
          <article className="proposal-review-row" key={proposal.id}>
            <div className="proposal-review-row-main">
              <strong>{proposal.title}</strong>
              <p>{proposal.reason || t("proposalReview.fallbackReason")}</p>
            </div>
            <div className="proposal-review-row-meta">
              <span>{proposalStage(proposal)}</span>
              <span>{proposalCapability(proposal)}</span>
              {proposalRunId(proposal) != null && <span>{t("proposalReview.runLabel").replace("{id}", String(proposalRunId(proposal)))}</span>}
              {proposalTime(proposal) && <time>{proposalTime(proposal)}</time>}
            </div>
          </article>
        )) : (
          <div className="proposal-review-empty">
            <h2>{t("proposalReview.emptyTitle")}</h2>
            <p>{t("proposalReview.emptyCopy")}</p>
          </div>
        )}
      </section>
    </main>
  );
}
