import pytest
from ohmyproduct.memory.acl import check_acl, ContextLeakError

def test_desire_allowed_scopes():
    check_acl("desire", "goal_history")
    check_acl("desire", "snapshot_files")

def test_desire_denied_scopes():
    with pytest.raises(ContextLeakError):
        check_acl("desire", "pain_history")
    with pytest.raises(ContextLeakError):
        check_acl("desire", "outcome_history")
    with pytest.raises(ContextLeakError):
        check_acl("desire", "owner_feedback")

def test_pain_allowed_scopes():
    check_acl("pain", "pain_history")
    check_acl("pain", "snapshot_files")
    check_acl("pain", "runtime_evidence")
    check_acl("pain", "vision_evidence")

def test_pain_denied_scopes():
    with pytest.raises(ContextLeakError):
        check_acl("pain", "outcome_history")
    with pytest.raises(ContextLeakError):
        check_acl("pain", "owner_feedback")

def test_feedback_allowed_scopes():
    check_acl("feedback", "pain_history")
    check_acl("feedback", "outcome_history")
    check_acl("feedback", "owner_feedback")

def test_feedback_denied_scopes():
    with pytest.raises(ContextLeakError):
        check_acl("feedback", "snapshot_files")
    with pytest.raises(ContextLeakError):
        check_acl("feedback", "runtime_evidence")

def test_verifier_allowed_scopes():
    check_acl("verifier", "improvement_scope")
    check_acl("verifier", "acceptance_criteria")
    check_acl("verifier", "runtime_evidence")

def test_verifier_denied_scopes():
    with pytest.raises(ContextLeakError):
        check_acl("verifier", "pain_history")
