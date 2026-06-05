from typing import Literal

AgentRole = Literal["desire", "pain", "feedback", "arbiter", "verifier"]

ACL: dict[str, dict[str, list[str]]] = {
    "desire": {
        "allow": ["goal_history", "snapshot_files"],
        "deny": ["pain_history", "runtime_evidence", "vision_evidence", "outcome_history", "owner_feedback", "improvement_scope", "acceptance_criteria"],
    },
    "pain": {
        "allow": ["pain_history", "snapshot_files", "runtime_evidence", "vision_evidence"],
        "deny": ["goal_history", "outcome_history", "owner_feedback", "improvement_scope", "acceptance_criteria"],
    },
    "feedback": {
        "allow": ["pain_history", "outcome_history", "owner_feedback"],
        "deny": ["goal_history", "snapshot_files", "runtime_evidence", "vision_evidence", "improvement_scope", "acceptance_criteria"],
    },
    "arbiter": {
        "allow": ["*_metadata"],
        "deny": [],
    },
    "verifier": {
        "allow": ["improvement_scope", "acceptance_criteria", "runtime_evidence"],
        "deny": ["goal_history", "pain_history", "snapshot_files", "vision_evidence", "outcome_history", "owner_feedback"],
    },
}


class ContextLeakError(Exception):
    pass


def check_acl(agent_id: str, scope: str) -> None:
    role = agent_id.split(":")[0] if ":" in agent_id else agent_id
    rules = ACL.get(role)
    if rules is None:
        raise ContextLeakError(f"Unknown agent role: {role}")

    deny = rules.get("deny", [])
    if scope in deny:
        raise ContextLeakError(f"Agent '{agent_id}' denied access to scope '{scope}'")

    allow = rules.get("allow", [])
    if "*_metadata" in allow and scope.endswith("_metadata"):
        return
    if scope not in allow:
        raise ContextLeakError(f"Agent '{agent_id}' has no access to scope '{scope}'")
