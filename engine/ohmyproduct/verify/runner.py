from __future__ import annotations
import asyncio
from datetime import datetime
from pathlib import Path
from typing import Optional
from ohmyproduct.reason.artifacts import VerificationResult, VerificationStep
from .signals import (
    signal_file_diff, signal_docs_coverage, signal_build, signal_test,
    signal_playwright, signal_vision_diff, signal_acceptance,
)


async def run_verification(
    improvement_id: str,
    scope_paths: list[str],
    acceptance_criteria: list[str],
    verification_plan: list[VerificationStep],
    project_root: Path,
    observation_url: Optional[str],
    openai_client,
) -> VerificationResult:
    if not project_root.exists():
        return VerificationResult(
            improvement_id=improvement_id,
            ran_at=datetime.utcnow(),
            signals=[],
            result="invalid",
        )

    created_at = datetime.utcnow()
    signals: list[dict] = []

    async def _run_step(step: VerificationStep) -> dict:
        k = step.kind
        t = step.timeout_s
        if k == "file_diff":
            return await signal_file_diff(scope_paths, project_root, created_at)
        elif k == "docs_coverage":
            return await signal_docs_coverage(step.spec, project_root)
        elif k == "build":
            return await signal_build(step.spec, project_root, t)
        elif k == "test":
            return await signal_test(step.spec, project_root, t)
        elif k == "playwright":
            return await signal_playwright(step.spec, observation_url, t)
        elif k == "vision_diff":
            return await signal_vision_diff(step.spec, project_root, openai_client)
        elif k == "acceptance":
            return await signal_acceptance(step.spec, acceptance_criteria, openai_client)
        return {"kind": k, "status": "skip", "ref": "unknown kind"}

    signals = await asyncio.gather(*[_run_step(s) for s in verification_plan])
    signals = list(signals)

    # Determine result
    has_build_fail = any(s["kind"] in ("build", "test") and s["status"] == "fail" for s in signals)
    if has_build_fail:
        result = "failed"
    else:
        actionable = [s for s in signals if s["status"] != "skip"]
        if not actionable:
            result = "invalid"
        else:
            passed = sum(1 for s in actionable if s["status"] == "pass")
            ratio = passed / len(actionable)
            if ratio == 1.0:
                result = "healed"
            elif ratio > 0.5:
                result = "partially_healed"
            else:
                result = "unchanged"

    return VerificationResult(
        improvement_id=improvement_id,
        ran_at=datetime.utcnow(),
        signals=signals,
        result=result,
    )
