from __future__ import annotations
import json
import uuid
from ohmyproduct.reason.artifacts import FinalPain, CompiledTask, VerificationStep
from .templates import CLAUDE_CODE_TEMPLATE, GENERIC_TEMPLATE
from .critique import run_critique

DEFAULT_NON_GOALS = [
    "Do not use placeholder production output.",
    "Do not change unrelated product areas outside the cited evidence.",
]

DEFAULT_ACCEPTANCE_CRITERIA = [
    "Implementation addresses the selected strategy against real workspace evidence.",
    "Implementation remains traceable to the source run and strategy.",
    "Relevant tests or verification evidence pass.",
]

DEFAULT_VERIFICATION_PLAN = [
    {"kind": "file_diff", "spec": {}, "timeout_s": 30},
    {"kind": "test", "spec": {}, "timeout_s": 180},
]


def _build_prompt(final_pain: FinalPain, snapshot, owner_constraints: dict, agent_target: str) -> str:
    context = (
        f"Pain: {final_pain.title}\n"
        f"Description: {final_pain.description}\n"
        f"Consequence: {final_pain.consequence}\n"
        f"Confidence: {final_pain.confidence}\n"
        f"Evidence: {[r.uri for r in final_pain.evidence_refs]}\n"
        f"Owner constraints: {owner_constraints}\n"
        f"Snapshot summary: {snapshot}\n"
    )
    return (
        f"{context}\n"
        "Generate a task for a code agent. Respond with JSON:\n"
        '{"title": "...", "motivation": "...", "scope_paths": [...], "non_goals": [...], '
        '"prompt": "...", "acceptance_criteria": [...], '
        '"verification_plan": [{"kind": "...", "spec": {}, "timeout_s": 60}]}'
    )


async def compile_task(
    final_pain: FinalPain,
    snapshot,
    owner_constraints: dict,
    agent_target: str,
    openai_client,
) -> CompiledTask:
    template = CLAUDE_CODE_TEMPLATE if agent_target == "claude_code" else GENERIC_TEMPLATE

    messages = [{"role": "user", "content": _build_prompt(final_pain, snapshot, owner_constraints, agent_target)}]

    async def _call() -> dict:
        resp = await openai_client.chat.completions.create(
            model="gpt-4o",
            messages=messages,
            response_format={"type": "json_object"},
        )
        return json.loads(resp.choices[0].message.content)

    data = await _call()

    verification_plan = [VerificationStep(**s) for s in data.get("verification_plan", [])]
    compiled = CompiledTask(
        task_id=str(uuid.uuid4()),
        pain_id=final_pain.pain_id or final_pain.capability_id,
        agent_target=agent_target,
        title=data["title"],
        motivation=data["motivation"],
        evidence_refs=final_pain.evidence_refs,
        scope_paths=data.get("scope_paths", []),
        non_goals=data.get("non_goals", []),
        prompt=template.format(
            title=data["title"],
            motivation=data["motivation"],
            scope_paths="\n".join(data.get("scope_paths", [])),
            non_goals="\n".join(data.get("non_goals", [])),
            prompt=data["prompt"],
            acceptance_criteria="\n".join(f"- {c}" for c in data.get("acceptance_criteria", [])),
            verification_plan="\n".join(str(s) for s in verification_plan),
        ),
        acceptance_criteria=data.get("acceptance_criteria", []),
        verification_plan=verification_plan,
    )

    blockers = await run_critique(compiled, openai_client)
    if blockers:
        messages.append({"role": "assistant", "content": json.dumps(data)})
        messages.append({
            "role": "user",
            "content": f"Blockers found: {blockers}. Regenerate fixing these issues.",
        })
        data2 = await _call()
        verification_plan2 = [VerificationStep(**s) for s in data2.get("verification_plan", [])]
        compiled = CompiledTask(
            task_id=compiled.task_id,
        pain_id=final_pain.pain_id or final_pain.capability_id,
            agent_target=agent_target,
            title=data2["title"],
            motivation=data2["motivation"],
            evidence_refs=final_pain.evidence_refs,
            scope_paths=data2.get("scope_paths", []),
            non_goals=data2.get("non_goals", []),
            prompt=template.format(
                title=data2["title"],
                motivation=data2["motivation"],
                scope_paths="\n".join(data2.get("scope_paths", [])),
                non_goals="\n".join(data2.get("non_goals", [])),
                prompt=data2["prompt"],
                acceptance_criteria="\n".join(f"- {c}" for c in data2.get("acceptance_criteria", [])),
                verification_plan="\n".join(str(s) for s in verification_plan2),
            ),
            acceptance_criteria=data2.get("acceptance_criteria", []),
            verification_plan=verification_plan2,
        )

    return compiled
