from __future__ import annotations
import json
from datetime import datetime
from .artifacts import DesireArtifact, PainArtifact, FeedbackArtifact
from .prompts import (
    DESIRE as _DESIRE_SYSTEM,
    PAIN as _PAIN_SYSTEM,
    PAIN_SECOND as _PAIN_SECOND_SYSTEM,
    FEEDBACK as _FEEDBACK_SYSTEM,
)


class ContextLeakError(Exception):
    pass


_DESIRE_ALLOWED = {"product_target", "missing_caps", "candidate_needs", "aspirational_needs", "generated_at"}
_PAIN_ALLOWED = {"primary_pain", "evidence_refs", "confidence", "rejected_candidates", "generated_at"}
_FEEDBACK_ALLOWED = {"decision", "calibrated_priority", "reason_refs", "generated_at"}


def _check_no_forbidden(data: dict, forbidden_prefixes: list[str], allowed: set[str] | None = None) -> None:
    """Reject keys starting with forbidden prefixes; optionally enforce a strict allow-list."""
    for key in data:
        for prefix in forbidden_prefixes:
            if key.startswith(prefix):
                raise ContextLeakError(f"Forbidden field in response: {key}")
        if allowed is not None and key not in allowed:
            raise ContextLeakError(f"Unexpected field (strict allow-list): {key}")


def _language_instruction(locale: str | None) -> str:
    normalized = (locale or "en").strip().lower()
    if normalized.startswith("zh"):
        return "Return all user-facing text fields in Simplified Chinese."
    return "Return all user-facing text fields in English."


async def run_desire(project_id: str, snapshot, memory_store, locale: str | None = None) -> DesireArtifact:
    memories = await memory_store.recall(
        agent_id="desire",
        scope=["goal_history", "snapshot_files"],
        project_id=project_id,
    )
    from ohmyproduct.llm import client as llm
    messages = [
        {"role": "system", "content": _DESIRE_SYSTEM},
        {
            "role": "user",
            "content": (
                f"PROJECT SNAPSHOT:\n{snapshot}\n\n"
                f"MEMORY (goal_history + snapshot_files):\n{memories}\n\n"
                f"{_language_instruction(locale)}\n\n"
                "Apply the SELF-CHECK, then emit the JSON object."
            ),
        },
    ]
    raw = await llm.invoke("desire", messages)
    data = json.loads(raw)
    _check_no_forbidden(data, ["pain_", "feedback_", "confidence", "rejected_", "reasoning_", "thought_", "analysis_"], _DESIRE_ALLOWED)
    data.setdefault("generated_at", datetime.utcnow().isoformat())
    return DesireArtifact(**data)


async def run_pain(
    project_id: str,
    desire_artifact: DesireArtifact,
    snapshot,
    memory_store,
    role: str = "pain_primary",
    locale: str | None = None,
) -> PainArtifact:
    memories = await memory_store.recall(
        agent_id="pain",
        scope=["runtime_evidence", "pain_history"],
        project_id=project_id,
    )
    from ohmyproduct.llm import client as llm
    candidate_needs_json = json.dumps(
        [n.model_dump() for n in desire_artifact.candidate_needs], ensure_ascii=False, indent=2
    )
    system_prompt = _PAIN_SECOND_SYSTEM if role == "pain_second" else _PAIN_SYSTEM
    messages = [
        {"role": "system", "content": system_prompt},
        {
            "role": "user",
            "content": (
                f"CANDIDATE NEEDS (the only candidates you may pick from):\n{candidate_needs_json}\n\n"
                f"SNAPSHOT:\n{snapshot}\n\n"
                f"MEMORY (runtime_evidence + pain_history):\n{memories}\n\n"
                f"{_language_instruction(locale)}\n\n"
                "Apply falsification, then run the SELF-CHECK, then emit the JSON object."
            ),
        },
    ]
    raw = await llm.invoke(role, messages)
    data = json.loads(raw)
    _check_no_forbidden(
        data,
        ["feedback_", "desire_", "reasoning", "rationale", "analysis", "thoughts", "notes", "chain_of_thought"],
        _PAIN_ALLOWED,
    )
    data.setdefault("generated_at", datetime.utcnow().isoformat())
    return PainArtifact(**data)


async def run_feedback(project_id: str, pain_artifact: PainArtifact, memory_store, locale: str | None = None) -> FeedbackArtifact:
    memories = await memory_store.recall(
        agent_id="feedback",
        scope=["owner_feedback", "outcome_history", "pain_history"],
        project_id=project_id,
    )
    from ohmyproduct.llm import client as llm
    primary_pain_title = pain_artifact.primary_pain.title
    messages = [
        {"role": "system", "content": _FEEDBACK_SYSTEM},
        {
            "role": "user",
            "content": (
                f"PAIN TITLE (the only pain field you receive):\n{primary_pain_title}\n\n"
                f"MEMORY (outcome_history + owner_feedback + pain_history):\n{memories}\n\n"
                "Walk the DECISION TREE top-to-bottom, run the SELF-CHECK, then emit the JSON object."
            ),
        },
    ]
    raw = await llm.invoke("feedback", messages)
    data = json.loads(raw)
    _check_no_forbidden(
        data,
        ["pain_", "snapshot_", "runtime_", "vision_", "evidence_", "confidence", "rationale", "analysis", "thoughts", "description", "notes", "chain_of_thought"],
        _FEEDBACK_ALLOWED,
    )
    data.setdefault("generated_at", datetime.utcnow().isoformat())
    return FeedbackArtifact(**data)
