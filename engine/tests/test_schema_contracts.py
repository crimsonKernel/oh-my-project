import pytest
from datetime import datetime
from ohmyproduct.reason.artifacts import (
    FeedbackArtifact, FinalPain, PainArtifact, EvidenceRef, PrimaryPain
)

def test_feedback_forbids_pain_fields():
    with pytest.raises(Exception):
        FeedbackArtifact(
            decision="continue",
            calibrated_priority=3,
            reason_refs=[],
            generated_at=datetime(2026, 1, 1),
            pain_title="should be forbidden",
        )

def test_pain_artifact_no_reasoning_text():
    with pytest.raises(Exception):
        PainArtifact(
            primary_pain=PrimaryPain(capability_id="c1", title="t", description="d", consequence="c"),
            evidence_refs=[EvidenceRef(kind="repo", uri="x", hash="y")],
            confidence=0.8,
            rejected_candidates=[],
            generated_at=datetime(2026, 1, 1),
            reasoning_text="should be forbidden",
        )

def test_evidence_ref_kinds():
    for kind in ["repo", "runtime", "vision", "memory", "verification"]:
        ref = EvidenceRef(kind=kind, uri="x", hash="y")
        assert ref.kind == kind

def test_feedback_decision_values():
    for decision in ["continue", "swap", "defer", "drop"]:
        fb = FeedbackArtifact(
            decision=decision, calibrated_priority=3,
            reason_refs=[], generated_at=datetime(2026, 1, 1)
        )
        assert fb.decision == decision


def test_final_pain_matches_authoritative_schema_fields():
    final = FinalPain(
        pain_id="pain-1",
        capability_id="cap1",
        title="t",
        description="d",
        consequence="c",
        scope_paths=["README.md"],
        evidence_refs=[EvidenceRef(kind="repo", uri="README.md", hash="h")],
        confidence=0.8,
        flags=["standard"],
        feedback_decision="continue",
    )
    payload = final.model_dump()
    for key in ["pain_id", "capability_id", "title", "description", "consequence", "scope_paths", "evidence_refs", "confidence", "flags", "feedback_decision"]:
        assert key in payload
    assert final.confidence_eff == final.confidence
    assert final.flag == "standard"
