from __future__ import annotations
from typing import Optional
from .artifacts import (
    ArbiterDecision, DesireArtifact, PainArtifact, FeedbackArtifact, FinalPain
)


def decide(
    desire: DesireArtifact,
    pain_primary: PainArtifact,
    feedback: FeedbackArtifact,
    pain_second: Optional[PainArtifact],
    memory_meta: dict,
    round_count: int,
) -> ArbiterDecision:
    trace: list[str] = []
    flags: list[str] = []

    # R1: Evidence integrity
    if not pain_primary.evidence_refs or any(not r.hash for r in pain_primary.evidence_refs):
        trace.append("R1_evidence_fail")
        return ArbiterDecision(outcome="no_actionable", flags=["evidence_integrity_fail"], trace=trace)
    trace.append("R1_evidence_ok")

    # R2: Required-artifact gate
    if not desire.missing_caps or not pain_primary.primary_pain:
        trace.append("R2_artifact_gate_fail")
        return ArbiterDecision(outcome="no_actionable", flags=["missing_required_artifact"], trace=trace)
    trace.append("R2_artifact_gate_ok")

    # R3: Second-pass merge
    confidence = pain_primary.confidence
    cap_id = pain_primary.primary_pain.capability_id
    pain_flag: str = "standard"

    if pain_second is not None:
        if pain_second.primary_pain.capability_id == cap_id:
            confidence = (pain_primary.confidence + pain_second.confidence) / 2
            trace.append("R3_merge_same_cap")
        else:
            confidence = max(pain_primary.confidence - 0.2, 0.0)
            pain_flag = "divergent"
            flags.append("divergent")
            trace.append("R3_merge_divergent")
    else:
        trace.append("R3_no_second_pass")

    # R4: Feedback routing
    decision = feedback.decision
    if decision == "drop":
        if confidence >= 0.85:
            flags.append("force_second_pass")
            trace.append("R4_feedback_drop_force_second")
            return ArbiterDecision(
                outcome="next_round",
                next_round_directive={"reason": "high_confidence_override_drop", "force_second_pass": True},
                flags=flags,
                trace=trace,
            )
        trace.append("R4_feedback_drop")
        return ArbiterDecision(outcome="no_actionable", flags=flags, trace=trace)
    elif decision in ("swap", "defer"):
        trace.append(f"R4_feedback_{decision}")
        return ArbiterDecision(
            outcome="next_round",
            next_round_directive={"reason": decision},
            flags=flags,
            trace=trace,
        )
    else:
        trace.append("R4_feedback_continue")

    # R5: Track-record weighting
    track_record_weight: float = memory_meta.get("track_record_weight", 1.0)
    base_priority = feedback.calibrated_priority
    priority_eff = base_priority * track_record_weight
    trace.append(f"R5_priority_eff_{priority_eff:.2f}")

    # R6: Threshold gate
    if confidence < 0.5:
        trace.append("R6_threshold_no_actionable")
        return ArbiterDecision(outcome="no_actionable", flags=flags + ["below_threshold"], trace=trace)
    elif confidence < 0.7:
        if pain_flag != "divergent":
            pain_flag = "low_confidence"
        flags.append("low_confidence")
        trace.append("R6_threshold_low_confidence")
    else:
        trace.append("R6_threshold_standard")

    # R7: Round budget
    if round_count >= 3:
        trace.append("R7_round_budget_exhausted")
        return ArbiterDecision(outcome="no_actionable", flags=flags + ["round_budget_exhausted"], trace=trace)
    trace.append("R7_round_budget_ok")

    pp = pain_primary.primary_pain
    final_pain = FinalPain(
        pain_id=cap_id,
        capability_id=cap_id,
        title=pp.title,
        description=pp.description,
        consequence=pp.consequence,
        scope_paths=pp.scope_paths,
        evidence_refs=pain_primary.evidence_refs,
        confidence=confidence,
        flags=[pain_flag],
        feedback_decision="continue",
    )
    return ArbiterDecision(outcome="final_pain", final_pain=final_pain, flags=flags, trace=trace)
