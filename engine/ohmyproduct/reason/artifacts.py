from __future__ import annotations
from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, model_validator


class EvidenceRef(BaseModel):
    kind: Literal["repo", "runtime", "vision", "memory", "verification"]
    uri: str
    hash: str


class Capability(BaseModel):
    id: str
    name: str


class CandidateNeed(BaseModel):
    capability_id: str
    title: str
    scope_paths: list[str]


class AspirationalNeed(BaseModel):
    capability_id: str
    title: str


class DesireArtifact(BaseModel):
    product_target: str
    missing_caps: list[Capability]
    candidate_needs: list[CandidateNeed]
    aspirational_needs: list[AspirationalNeed]
    generated_at: datetime


class PrimaryPain(BaseModel):
    capability_id: str
    title: str
    description: str
    consequence: str
    scope_paths: list[str] = []


class PainArtifact(BaseModel):
    model_config = ConfigDict(extra="forbid")
    primary_pain: PrimaryPain
    evidence_refs: list[EvidenceRef]
    confidence: float
    rejected_candidates: list[dict]
    generated_at: datetime


class FeedbackArtifact(BaseModel):
    decision: Literal["continue", "swap", "defer", "drop"]
    calibrated_priority: int
    reason_refs: list[EvidenceRef]
    generated_at: datetime

    @model_validator(mode="before")
    @classmethod
    def forbid_pain_fields(cls, values):
        for key in values:
            if key.startswith("pain_"):
                raise ValueError(f"Forbidden field in FeedbackArtifact: {key}")
        return values


class FinalPain(BaseModel):
    pain_id: Optional[str] = None
    capability_id: str
    title: str
    description: str
    consequence: str
    scope_paths: list[str] = []
    evidence_refs: list[EvidenceRef]
    confidence: float
    flags: list[Literal["standard", "low_confidence", "divergent", "recurring"]] = ["standard"]
    feedback_decision: Literal["continue"] = "continue"

    @property
    def confidence_eff(self) -> float:
        return self.confidence

    @property
    def flag(self) -> Literal["standard", "low_confidence", "divergent", "recurring"]:
        return self.flags[0] if self.flags else "standard"


class ArbiterDecision(BaseModel):
    outcome: Literal["final_pain", "next_round", "no_actionable"]
    final_pain: Optional[FinalPain] = None
    next_round_directive: Optional[dict] = None
    flags: list[str]
    trace: list[str]


class VerificationStep(BaseModel):
    kind: Literal["file_diff", "docs_coverage", "build", "test", "playwright", "vision_diff", "acceptance"]
    spec: dict
    timeout_s: int


class CompiledTask(BaseModel):
    task_id: str
    pain_id: str
    agent_target: Literal["claude_code", "cursor", "aider", "generic"]
    title: str
    motivation: str
    evidence_refs: list[EvidenceRef]
    scope_paths: list[str]
    non_goals: list[str]
    prompt: str
    acceptance_criteria: list[str]
    verification_plan: list[VerificationStep]


class VerificationResult(BaseModel):
    improvement_id: str
    ran_at: datetime
    signals: list[dict]
    result: Literal["healed", "partially_healed", "unchanged", "failed", "invalid"]
