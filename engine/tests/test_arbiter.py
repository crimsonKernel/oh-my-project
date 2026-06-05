import pytest
from datetime import datetime
from ohmyproduct.reason.arbiter import decide
from ohmyproduct.reason.artifacts import (
    DesireArtifact, PainArtifact, FeedbackArtifact,
    FinalPain, ArbiterDecision, EvidenceRef, Capability, CandidateNeed,
    AspirationalNeed, PrimaryPain
)

def _desire():
    return DesireArtifact(
        product_target="test product",
        missing_caps=[Capability(id="cap1", name="Feature A")],
        candidate_needs=[CandidateNeed(capability_id="cap1", title="Need A", scope_paths=["src/"])],
        aspirational_needs=[],
        generated_at=datetime(2026, 1, 1),
    )

def _pain(confidence=0.8):
    return PainArtifact(
        primary_pain=PrimaryPain(capability_id="cap1", title="Pain A", description="desc", consequence="bad"),
        evidence_refs=[EvidenceRef(kind="repo", uri="src/main.py", hash="abc123")],
        confidence=confidence,
        rejected_candidates=[],
        generated_at=datetime(2026, 1, 1),
    )

def _feedback(decision="continue"):
    return FeedbackArtifact(
        decision=decision,
        calibrated_priority=3,
        reason_refs=[],
        generated_at=datetime(2026, 1, 1),
    )

def test_arbiter_produces_final_pain():
    result = decide(_desire(), _pain(0.8), _feedback("continue"), None, {}, 0)
    assert result.outcome == "final_pain"
    assert result.final_pain is not None
    assert result.final_pain.flag == "standard"
    assert len(result.trace) > 0

def test_arbiter_low_confidence():
    result = decide(_desire(), _pain(0.6), _feedback("continue"), None, {}, 0)
    assert result.outcome == "final_pain"
    assert result.final_pain.flag == "low_confidence"

def test_arbiter_below_threshold():
    result = decide(_desire(), _pain(0.3), _feedback("continue"), None, {}, 0)
    assert result.outcome == "no_actionable"

def test_arbiter_feedback_swap():
    result = decide(_desire(), _pain(0.8), _feedback("swap"), None, {}, 0)
    assert result.outcome == "next_round"

def test_arbiter_round_budget():
    result = decide(_desire(), _pain(0.8), _feedback("continue"), None, {}, 3)
    assert result.outcome == "no_actionable"
    assert any("round_budget" in t for t in result.trace)

def test_arbiter_deterministic():
    """Same inputs must produce identical outputs 10 times."""
    d, p, f = _desire(), _pain(0.75), _feedback("continue")
    results = [decide(d, p, f, None, {}, 1) for _ in range(10)]
    traces = [r.trace for r in results]
    assert all(t == traces[0] for t in traces)
    outcomes = [r.outcome for r in results]
    assert all(o == outcomes[0] for o in outcomes)

def test_arbiter_second_pass_same_capability():
    p1 = _pain(0.8)
    p2 = _pain(0.7)
    result = decide(_desire(), p1, _feedback("continue"), p2, {}, 0)
    assert result.outcome == "final_pain"
    assert result.final_pain.confidence_eff == pytest.approx(0.75)

def test_arbiter_second_pass_divergent():
    p1 = _pain(0.8)
    p2 = PainArtifact(
        primary_pain=PrimaryPain(capability_id="cap2", title="Different Pain", description="d", consequence="c"),
        evidence_refs=[EvidenceRef(kind="repo", uri="src/other.py", hash="def456")],
        confidence=0.8, rejected_candidates=[], generated_at=datetime(2026, 1, 1),
    )
    result = decide(_desire(), p1, _feedback("continue"), p2, {}, 0)
    assert result.final_pain.flag == "divergent"
    assert result.final_pain.confidence_eff < 0.8
