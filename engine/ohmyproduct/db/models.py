from datetime import datetime
from typing import Optional
from sqlmodel import Field, SQLModel


class OmpProject(SQLModel, table=True):
    __tablename__ = "omp_projects"
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    root_path: str
    repo_url: Optional[str] = None
    goal: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class OmpSnapshot(SQLModel, table=True):
    __tablename__ = "omp_snapshots"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    taken_at: datetime = Field(default_factory=datetime.utcnow)
    file_tree_hash: str
    mode: str  # full | incremental
    stats_json: Optional[str] = None


class OmpFileSummary(SQLModel, table=True):
    __tablename__ = "omp_file_summaries"
    id: Optional[int] = Field(default=None, primary_key=True)
    snapshot_id: int = Field(foreign_key="omp_snapshots.id")
    path: str
    summary: str
    ref_start: Optional[int] = None
    ref_end: Optional[int] = None
    content_hash: str


class OmpLoopRun(SQLModel, table=True):
    __tablename__ = "omp_loop_runs"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    snapshot_id: Optional[int] = Field(default=None, foreign_key="omp_snapshots.id")
    memory_version: Optional[str] = None
    state: str = "pending"
    arbiter_outcome: Optional[str] = None
    final_pain_id: Optional[int] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpAgentInvocation(SQLModel, table=True):
    __tablename__ = "omp_agent_invocations"
    id: Optional[int] = Field(default=None, primary_key=True)
    run_id: int = Field(foreign_key="omp_loop_runs.id")
    agent_id: str
    model_id: str
    provider: str
    input_hash: Optional[str] = None
    output_artifact_id: Optional[int] = None
    requested_scopes: Optional[str] = None
    status: str = "pending"


class OmpArtifact(SQLModel, table=True):
    __tablename__ = "omp_artifacts"
    id: Optional[int] = Field(default=None, primary_key=True)
    run_id: int = Field(foreign_key="omp_loop_runs.id")
    agent_id: str
    payload_json: str
    evidence_refs: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpPain(SQLModel, table=True):
    __tablename__ = "omp_pains"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    source_run_id: Optional[int] = Field(default=None, foreign_key="omp_loop_runs.id")
    title: str
    description: str
    status: str = "open"
    confidence: Optional[float] = None
    flags_json: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class OmpPainEvidence(SQLModel, table=True):
    __tablename__ = "omp_pain_evidence"
    id: Optional[int] = Field(default=None, primary_key=True)
    pain_id: int = Field(foreign_key="omp_pains.id")
    kind: str
    uri: str
    hash: Optional[str] = None


class OmpAspiration(SQLModel, table=True):
    __tablename__ = "omp_aspirations"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    run_id: Optional[int] = Field(default=None, foreign_key="omp_loop_runs.id")
    content: str
    status: str = "active"
    born_snapshot_id: Optional[int] = Field(default=None, foreign_key="omp_snapshots.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpImprovement(SQLModel, table=True):
    __tablename__ = "omp_improvements"
    id: Optional[int] = Field(default=None, primary_key=True)
    pain_id: int = Field(foreign_key="omp_pains.id")
    agent_target: str
    prompt: str
    scope_json: Optional[str] = None
    non_goals_json: Optional[str] = None
    acceptance_json: Optional[str] = None
    status: str = "pending"
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpStrategy(SQLModel, table=True):
    __tablename__ = "omp_strategies"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    run_id: Optional[int] = Field(default=None, foreign_key="omp_loop_runs.id")
    pain_id: Optional[int] = Field(default=None, foreign_key="omp_pains.id")
    title: str
    summary: str
    priority: int = 1
    status: str = "ready_to_compile"
    evidence_refs_json: Optional[str] = None
    decision_summary: Optional[str] = None
    tradeoffs_json: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class OmpMemoryEvent(SQLModel, table=True):
    __tablename__ = "omp_memory_events"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    run_id: Optional[int] = Field(default=None, foreign_key="omp_loop_runs.id")
    event_type: str
    source_status: str
    payload_json: str
    artifact_refs_json: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpVerification(SQLModel, table=True):
    __tablename__ = "omp_verifications"
    id: Optional[int] = Field(default=None, primary_key=True)
    improvement_id: int = Field(foreign_key="omp_improvements.id")
    ran_at: datetime = Field(default_factory=datetime.utcnow)
    signals_json: Optional[str] = None
    result: str  # pass | fail


class OmpOwnerFeedback(SQLModel, table=True):
    __tablename__ = "omp_owner_feedback"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="omp_projects.id")
    target_kind: str
    target_id: int
    action: str
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpAuditLog(SQLModel, table=True):
    __tablename__ = "omp_audit_log"
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: Optional[int] = Field(default=None, foreign_key="omp_projects.id")
    event_type: str
    payload_json: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class OmpRetryQueue(SQLModel, table=True):
    __tablename__ = "omp_retry_queue"
    id: Optional[int] = Field(default=None, primary_key=True)
    run_id: int = Field(foreign_key="omp_loop_runs.id")
    agent_id: str
    failure_kind: str
    attempts: int = 0
    next_attempt_at: Optional[datetime] = None
    status: str = "pending"


class OmpSchemaMeta(SQLModel, table=True):
    __tablename__ = "omp_schema_meta"
    key: str = Field(primary_key=True)
    value: str
