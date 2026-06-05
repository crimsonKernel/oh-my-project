"""Quick prompt evaluation harness.

Usage:
  set OMP_OPENAI_API_KEY=sk-...    (or set OMP_LLM_API_KEY + OMP_LLM_BASE_URL)
  python -m tests.eval_prompts

Runs each agent against a tiny synthetic snapshot, prints raw output + parsed
artifact, fails loudly if schema validation breaks.
"""
import asyncio
import json
import os
import sys
from datetime import datetime

from ohmyproduct.reason.agents import run_desire, run_pain, run_feedback
from ohmyproduct.reason.artifacts import (
    DesireArtifact, PainArtifact, FeedbackArtifact,
    CandidateNeed, Capability, PrimaryPain, EvidenceRef,
)

# Debug shim: capture raw model output before pydantic validation
import ohmyproduct.reason.agents as _agents
_orig_invoke = None


async def _spy_invoke(role, messages, *args, **kwargs):
    raw = await _orig_invoke(role, messages, *args, **kwargs)
    print(f"\n--- raw {role} ---\n{raw}\n--- /raw ---", flush=True)
    return raw


class FakeMemory:
    """Returns empty memory — exercises 'cold start' path."""
    async def recall(self, agent_id, scope, project_id=None, **kwargs):
        scopes = scope if isinstance(scope, list) else [scope]
        return {"scopes": scopes, "results": []}


SNAPSHOT = (
    "Project: oh-my-product (Tauri + Python sidecar).\n"
    "Files (10): engine/ohmyproduct/main.py, engine/ohmyproduct/ipc.py,\n"
    "  engine/ohmyproduct/reason/agents.py, engine/ohmyproduct/reason/arbiter.py,\n"
    "  engine/ohmyproduct/llm/client.py, engine/ohmyproduct/db/models.py,\n"
    "  ui/src/App.tsx, ui/src/ipc.ts, docs/design.md, docs/db.dbml.\n"
    "Recent change: replaced openai SDK with litellm. No tests for end-to-end loop yet.\n"
    "Goal: local-first product self-improvement system."
)


def header(s):
    print(f"\n{'=' * 60}\n{s}\n{'=' * 60}")


async def main():
    # Authoritative check: ask the engine's own settings (loads .env)
    from ohmyproduct.settings import settings
    if not (settings.llm_api_key or settings.openai_api_key or os.environ.get("OMP_OPENAI_API_KEY") or os.environ.get("OMP_LLM_API_KEY")):
        print("ERROR: set OMP_LLM_API_KEY (or OMP_OPENAI_API_KEY) in .env or env vars.")
        sys.exit(1)
    print(f"models: desire={settings.llm_model_desire} pain={settings.llm_model_pain} feedback={settings.llm_model_feedback}")
    print(f"base_url: {settings.llm_base_url or '(default openai)'}")

    # Wire raw-output spy
    global _orig_invoke
    from ohmyproduct.llm import client as _llm
    _orig_invoke = _llm.invoke
    _llm.invoke = _spy_invoke  # type: ignore

    mem = FakeMemory()
    project_id = "eval"

    header("DESIRE")
    desire = await run_desire(project_id, SNAPSHOT, mem)
    print(json.dumps(desire.model_dump(mode="json"), indent=2, default=str))
    assert desire.candidate_needs, "FAIL: desire produced no candidate_needs"
    print(f"OK  {len(desire.candidate_needs)} candidate, {len(desire.aspirational_needs)} aspirational")

    header("PAIN")
    pain = await run_pain(project_id, desire, SNAPSHOT, mem, role="pain_primary")
    print(json.dumps(pain.model_dump(mode="json"), indent=2, default=str))
    cap_ids = {n.capability_id for n in desire.candidate_needs}
    assert pain.primary_pain.capability_id in cap_ids, (
        f"FAIL: pain capability_id {pain.primary_pain.capability_id!r} not in candidates {cap_ids}"
    )
    assert 0.0 <= pain.confidence <= 1.0
    if pain.confidence > 0:
        assert pain.evidence_refs, "FAIL: non-zero confidence with empty evidence_refs"
    print(f"OK  confidence={pain.confidence}, {len(pain.evidence_refs)} evidence refs")

    header("FEEDBACK")
    fb = await run_feedback(project_id, pain, mem)
    print(json.dumps(fb.model_dump(mode="json"), indent=2, default=str))
    assert fb.decision in ("continue", "swap", "defer", "drop")
    assert 1 <= fb.calibrated_priority <= 5
    for ref in fb.reason_refs:
        assert ref.kind == "memory", f"FAIL: feedback ref kind={ref.kind} (must be 'memory')"
        assert ref.uri in ("outcome_history", "owner_feedback", "pain_history"), (
            f"FAIL: feedback ref uri={ref.uri}"
        )
    print(f"OK  decision={fb.decision}, priority={fb.calibrated_priority}")

    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
