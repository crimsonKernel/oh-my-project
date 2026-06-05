import logging
from typing import Any

from sqlmodel import Session, select

from .acl import check_acl
from ohmyproduct.db._session import get_engine
from ohmyproduct.db.models import (
    OmpProject,
    OmpLoopRun,
    OmpPain,
    OmpImprovement,
    OmpVerification,
    OmpOwnerFeedback,
    OmpSnapshot,
    OmpFileSummary,
    OmpAuditLog,
)

logger = logging.getLogger(__name__)


def recall(agent_id: str, scope: str, query: str, version: str | None = None) -> Any:
    """Module-level thin wrapper kept for backward compatibility."""
    check_acl(agent_id, scope)
    store = MemoryStore(project_id=None)
    import asyncio
    # MemoryStore.recall is async def but runs sync DB code; drive it synchronously.
    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                future = pool.submit(asyncio.run, store.recall(agent_id, scope))
                result = future.result()
        else:
            result = loop.run_until_complete(store.recall(agent_id, scope))
    except RuntimeError:
        result = asyncio.run(store.recall(agent_id, scope))
    return result


class MemoryStore:
    def __init__(self, project_id, session=None):
        self.project_id = project_id
        self.session = session

    async def recall(
        self,
        agent_id: str,
        scope: list[str] | str,
        project_id=None,
        limit: int = 20,
        **kwargs,
    ) -> dict:
        scopes = scope if isinstance(scope, list) else [scope]
        # ACL check before any DB access — propagate on failure
        for s in scopes:
            check_acl(agent_id, s)

        effective_project_id = project_id if project_id is not None else self.project_id
        results = []

        for s in scopes:
            try:
                items = self._query_scope(s, effective_project_id, limit)
                results.append({"scope": s, "items": items})
            except Exception as exc:
                logger.warning("memory recall failed for scope %r: %s", s, exc)
                results.append({"scope": s, "items": []})

        return {"scopes": scopes, "results": results}

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _query_scope(self, scope: str, project_id, limit: int) -> list[dict]:
        if scope == "vision_evidence":
            return []

        if project_id is None:
            # No project context — return empty for all DB-backed scopes
            return []

        with Session(get_engine()) as s:
            if scope == "goal_history":
                return self._goal_history(s, project_id, limit)
            elif scope == "pain_history":
                return self._pain_history(s, project_id, limit)
            elif scope == "outcome_history":
                return self._outcome_history(s, project_id, limit)
            elif scope == "owner_feedback":
                return self._owner_feedback(s, project_id, limit)
            elif scope == "snapshot_files":
                return self._snapshot_files(s, project_id, limit)
            elif scope == "runtime_evidence":
                return self._runtime_evidence(s, project_id, limit)
            else:
                return []

    # --- goal_history ---------------------------------------------------

    def _goal_history(self, s: Session, project_id, limit: int) -> list[dict]:
        project = s.exec(
            select(OmpProject).where(OmpProject.id == project_id)
        ).first()
        goal_text = project.goal if project else None

        runs = s.exec(
            select(OmpLoopRun)
            .where(OmpLoopRun.project_id == project_id)
            .order_by(OmpLoopRun.created_at.desc())
            .limit(limit)
        ).all()

        recent_outcomes = [
            {
                "run_id": r.id,
                "outcome": r.arbiter_outcome,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in runs
        ]

        return [{"goal": goal_text, "recent_outcomes": recent_outcomes}]

    # --- pain_history ---------------------------------------------------

    def _pain_history(self, s: Session, project_id, limit: int) -> list[dict]:
        rows = s.exec(
            select(OmpPain)
            .where(OmpPain.project_id == project_id)
            .order_by(OmpPain.created_at.desc())
            .limit(limit)
        ).all()

        return [
            {
                "id": r.id,
                "title": r.title,
                "description": r.description,
                "status": r.status,
                "confidence": r.confidence,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]

    # --- outcome_history ------------------------------------------------

    def _outcome_history(self, s: Session, project_id, limit: int) -> list[dict]:
        # Query 1: verifications joined through improvements -> pains -> project
        verifications = s.exec(
            select(OmpVerification, OmpImprovement, OmpPain)
            .join(OmpImprovement, OmpVerification.improvement_id == OmpImprovement.id)
            .join(OmpPain, OmpImprovement.pain_id == OmpPain.id)
            .where(OmpPain.project_id == project_id)
            .order_by(OmpVerification.ran_at.desc())
            .limit(limit)
        ).all()

        ver_items = [
            {
                "verification_id": v.id,
                "result": v.result,
                "created_at": v.ran_at.isoformat() if v.ran_at else None,
            }
            for v, _imp, _pain in verifications
        ]

        # Query 2: audit logs with dispatch.* event_type
        audit_rows = s.exec(
            select(OmpAuditLog)
            .where(OmpAuditLog.project_id == project_id)
            .where(OmpAuditLog.event_type.like("dispatch.%"))
            .order_by(OmpAuditLog.created_at.desc())
            .limit(limit)
        ).all()

        audit_items = [
            {
                "audit_id": r.id,
                "event_type": r.event_type,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in audit_rows
        ]

        # Merge and sort by created_at desc, then limit
        combined = ver_items + audit_items
        combined.sort(key=lambda x: x.get("created_at") or "", reverse=True)
        return combined[:limit]

    # --- owner_feedback -------------------------------------------------

    def _owner_feedback(self, s: Session, project_id, limit: int) -> list[dict]:
        rows = s.exec(
            select(OmpOwnerFeedback)
            .where(OmpOwnerFeedback.project_id == project_id)
            .order_by(OmpOwnerFeedback.created_at.desc())
            .limit(limit)
        ).all()

        return [
            {
                "id": r.id,
                "target_kind": r.target_kind,
                "target_id": r.target_id,
                "action": r.action,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]

    # --- snapshot_files -------------------------------------------------

    def _snapshot_files(self, s: Session, project_id, limit: int) -> list[dict]:
        latest_snapshot = s.exec(
            select(OmpSnapshot)
            .where(OmpSnapshot.project_id == project_id)
            .order_by(OmpSnapshot.taken_at.desc())
            .limit(1)
        ).first()

        if latest_snapshot is None:
            return []

        rows = s.exec(
            select(OmpFileSummary)
            .where(OmpFileSummary.snapshot_id == latest_snapshot.id)
            .limit(limit)
        ).all()

        return [
            {
                "path": r.path,
                "summary": r.summary,
                "ref_start": r.ref_start,
                "ref_end": r.ref_end,
                "content_hash": r.content_hash,
            }
            for r in rows
        ]

    # --- runtime_evidence -----------------------------------------------

    def _runtime_evidence(self, s: Session, project_id, limit: int) -> list[dict]:
        rows = s.exec(
            select(OmpAuditLog)
            .where(OmpAuditLog.project_id == project_id)
            .where(OmpAuditLog.event_type.like("runtime.%"))
            .order_by(OmpAuditLog.created_at.desc())
            .limit(limit)
        ).all()

        return [
            {
                "id": r.id,
                "event_type": r.event_type,
                "payload_json": r.payload_json,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
