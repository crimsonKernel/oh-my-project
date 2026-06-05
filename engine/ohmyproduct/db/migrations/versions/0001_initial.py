from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

TABLES = [
    "omp_projects", "omp_snapshots", "omp_file_summaries", "omp_loop_runs",
    "omp_agent_invocations", "omp_artifacts", "omp_pains", "omp_pain_evidence",
    "omp_aspirations", "omp_improvements", "omp_verifications", "omp_owner_feedback",
    "omp_audit_log", "omp_retry_queue", "omp_schema_meta",
]


def upgrade():
    from ohmyproduct.db.models import SQLModel
    from sqlalchemy import inspect
    bind = op.get_bind()
    existing = inspect(bind).get_table_names()
    SQLModel.metadata.create_all(bind, checkfirst=True)
    op.create_index("ix_snapshots_project_taken", "omp_snapshots", ["project_id", "taken_at"], if_not_exists=True)
    op.create_index("ix_file_summaries_snapshot_path", "omp_file_summaries", ["snapshot_id", "path"], if_not_exists=True)
    op.create_index("ix_agent_invocations_run_agent", "omp_agent_invocations", ["run_id", "agent_id"], if_not_exists=True)
    op.create_index("ix_pains_project_status", "omp_pains", ["project_id", "status"], if_not_exists=True)
    op.create_index("ix_retry_queue_status_next", "omp_retry_queue", ["status", "next_attempt_at"], if_not_exists=True)


def downgrade():
    for t in reversed(TABLES):
        op.drop_table(t)