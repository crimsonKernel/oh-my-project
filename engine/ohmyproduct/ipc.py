import sys
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from ohmyproduct import __version__

_STARTED_AT = datetime.now(timezone.utc)

ERROR_CODES = {
    "INVALID_PARAMS": -32602,
    "METHOD_NOT_FOUND": -32601,
    "INTERNAL": -32603,
    "OPENAI_KEY_MISSING": -32041,
    "PROJECT_PATH_INVALID": -32042,
    "LOOP_BLOCKED": -32043,
}


def _ok(id_, result):
    return {"jsonrpc": "2.0", "id": id_, "result": result}


def _err(id_, code, message, recovery=None, details=None):
    error = {"code": code, "message": message}
    if recovery:
        error["data"] = {"recovery": recovery}
        if details:
            error["data"]["details"] = details
    elif details:
        error["data"] = {"details": details}
    return {"jsonrpc": "2.0", "id": id_, "error": error}


def _camel_project(project, latest_loop=None):
    shaped_loop = _loop_shape(latest_loop) if latest_loop else None
    return {
        "id": project.id,
        "projectId": project.id,
        "name": project.name,
        "root_path": project.root_path,
        "rootPath": project.root_path,
        "goal": project.goal,
        "latest_loop": shaped_loop,
        "latestLoop": shaped_loop,
    }


def _project_path_status(raw_root):
    root = str(raw_root or "").strip()
    if not root:
        return {
            "path_valid": False,
            "pathValid": False,
            "path_status": "empty",
            "pathStatus": "empty",
            "invalid_reason": "Project path is empty.",
            "invalidReason": "Project path is empty.",
        }
    path = Path(root).expanduser()
    if not path.exists():
        reason = f"Project path does not exist: {root}"
        return {
            "path_valid": False,
            "pathValid": False,
            "path_status": "missing",
            "pathStatus": "missing",
            "invalid_reason": reason,
            "invalidReason": reason,
        }
    if not path.is_dir():
        reason = f"Project path is not a folder: {root}"
        return {
            "path_valid": False,
            "pathValid": False,
            "path_status": "not_directory",
            "pathStatus": "not_directory",
            "invalid_reason": reason,
            "invalidReason": reason,
        }
    return {
        "path_valid": True,
        "pathValid": True,
        "path_status": "ok",
        "pathStatus": "ok",
        "invalid_reason": None,
        "invalidReason": None,
    }


def _project_row_payload(project, latest_loop=None, settings_data=None):
    payload = _camel_project(project, latest_loop)
    settings_payload = _project_settings_payload(settings_data)
    payload["settings"] = settings_payload
    payload["project_settings"] = settings_payload
    payload["projectSettings"] = settings_payload
    payload.update(_project_path_status(project.root_path))
    return payload


def _loop_shape(run, *, reason=None):
    user_state = _canonical_loop_state(run)
    return {
        "run_id": run.id,
        "runId": run.id,
        "state": run.state,
        "user_state": user_state,
        "userState": user_state,
        "outcome": run.arbiter_outcome,
        "final_pain_id": run.final_pain_id,
        "finalPainId": run.final_pain_id,
        "reason": reason,
        "needs_owner_action": run.state == "blocked",
    }


def _valid_project_root(raw_root):
    root = str(raw_root or "").strip()
    if not root:
        return None, _err(
            None,
            ERROR_CODES["PROJECT_PATH_INVALID"],
            "Project path is required.",
            "Enter a local folder path that exists and that the desktop app can read.",
        )
    path = Path(root).expanduser()
    if not path.exists() or not path.is_dir():
        return None, _err(
            None,
            ERROR_CODES["PROJECT_PATH_INVALID"],
            f"Project path does not exist or is not a folder: {root}",
            "Choose an existing local product folder, then retry Open workspace.",
        )
    return str(path.resolve()), None


def _has_llm_key():
    try:
        from ohmyproduct.settings import settings
        configured = settings.llm_api_key or settings.openai_api_key
    except Exception:
        configured = ""
    return bool(
        configured
        or os.environ.get("OMP_LLM_API_KEY")
        or os.environ.get("OMP_OPENAI_API_KEY")
        or os.environ.get("OPENAI_API_KEY")
    )


def _json_dumps(value):
    return json.dumps(value, ensure_ascii=False, default=str)


def _json_loads(value, fallback=None):
    if not value:
        return fallback
    try:
        return json.loads(value)
    except Exception:
        return fallback


def _ui_locale(raw_locale):
    value = str(raw_locale or "").strip().lower()
    if value.startswith("zh"):
        return "zh"
    return "en"


def _coerce_bool(value, default=None):
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        lowered = value.strip().lower()
        if lowered in {"true", "1", "yes", "on"}:
            return True
        if lowered in {"false", "0", "no", "off"}:
            return False
    if isinstance(value, (int, float)):
        return bool(value)
    return default


def _localized_compile_defaults(locale="en"):
    if _ui_locale(locale) == "zh":
        return {
            "non_goals": [
                "不要把占位输出或模板建议当成产品结果。",
                "不要修改引用范围之外的无关产品区域。",
            ],
            "acceptance_criteria": [
                "实现必须基于真实工作区和引用证据完成这条策略。",
                "结果仍然可以追溯到源运行和策略记录。",
                "相关测试或验证证据需要通过。",
            ],
        }
    return {
        "non_goals": [
            "Do not use placeholder production output.",
            "Do not change unrelated product areas outside the cited evidence.",
        ],
        "acceptance_criteria": [
            "Implementation addresses the selected strategy against real workspace evidence.",
            "Implementation remains traceable to the source run and strategy.",
            "Relevant tests or verification evidence pass.",
        ],
    }


def _canonical_loop_state(run):
    state = getattr(run, "state", None)
    outcome = getattr(run, "arbiter_outcome", None)
    if state == "cancelled":
        return "cancelled"
    if state == "running":
        return "running"
    if state == "blocked" or outcome in ("blocked", "route_unavailable"):
        return "blocked"
    if state == "success" and getattr(run, "final_pain_id", None) and outcome not in (None, "final_pain", "autoinit"):
        return "actionable_fallback"
    if state == "success" and getattr(run, "final_pain_id", None):
        return "ready_to_compile"
    if outcome == "final_pain":
        return "ready_to_compile"
    if outcome in ("no_actionable", "next_round"):
        return "needs_more_evidence"
    if outcome == "autoinit":
        return "ready_to_compile"
    return state or "project_required"


def _repo_evidence_payload(root_path, uri, expected_hash=None):
    root = Path(root_path).resolve() if root_path else None
    raw_uri = str(uri or "").strip()
    if not root or not raw_uri:
        return None
    clean = raw_uri.replace("\\", "/")
    if clean.startswith("repo://"):
        clean = clean[len("repo://"):]
    clean = clean.split("#", 1)[0].split(":", 1)[0] if not Path(clean).is_absolute() else clean
    rel = Path(clean)
    if rel.is_absolute():
        try:
            rel = rel.resolve().relative_to(root)
        except Exception:
            return None
    candidate = (root / rel).resolve()
    try:
        candidate.relative_to(root)
    except Exception:
        return None
    if not candidate.exists() or not candidate.is_file():
        return None
    try:
        import hashlib
        file_bytes = candidate.read_bytes()
        actual_hash = hashlib.sha256(file_bytes).hexdigest()
        lines = file_bytes.decode("utf-8", errors="replace").splitlines()
    except OSError:
        return None
    snippet = "\n".join(lines[:12])
    rel_uri = str(candidate.relative_to(root)).replace("\\", "/")
    return {
        "kind": "repo",
        "source_type": "repo",
        "sourceType": "repo",
        "source_path": rel_uri,
        "sourcePath": rel_uri,
        "uri": rel_uri,
        "hash": actual_hash,
        "claimed_hash": expected_hash,
        "claimedHash": expected_hash,
        "snippet": snippet,
    }


def _traceable_evidence_payload(kind, uri, hash_value=None, root_path=None):
    kind = str(kind or "").strip() or "repo"
    if kind == "repo":
        return _repo_evidence_payload(root_path, uri, hash_value)
    if not uri:
        return None
    return {
        "kind": kind,
        "source_type": kind,
        "sourceType": kind,
        "source_path": str(uri),
        "sourcePath": str(uri),
        "uri": str(uri),
        "hash": hash_value or "external",
    }


def _traceable_evidence_refs(refs, root_path=None):
    payloads = []
    seen = set()
    for ref in refs or []:
        if not isinstance(ref, dict):
            continue
        payload = _traceable_evidence_payload(
            ref.get("kind"),
            ref.get("uri") or ref.get("source_path") or ref.get("sourcePath"),
            ref.get("hash"),
            root_path,
        )
        if not payload:
            continue
        key = (payload.get("kind"), payload.get("uri"), payload.get("hash"))
        if key in seen:
            continue
        seen.add(key)
        payloads.append(payload)
    return payloads


def _bump_memory_version(session):
    from ohmyproduct.db.models import OmpSchemaMeta

    mv = session.get(OmpSchemaMeta, "memory_version")
    if mv:
        mv.value = str(int(mv.value) + 1)
    else:
        session.add(OmpSchemaMeta(key="memory_version", value="1"))


def _project_settings_key(project_id):
    return f"project_settings:{project_id}"


def _default_project_settings():
    return {
        "auto_init_on_open": True,
        "follow_up_reminders": True,
        "dispatch_dry_run_only": True,
        "scheduled_scan_enabled": False,
        "scheduled_scan_interval_minutes": 60,
        "repo_change_trigger": True,
        "blocked_auto_run_paths": [],
    }


def _project_settings_payload(settings_data):
    data = {**_default_project_settings(), **(settings_data or {})}
    payload = {
        "auto_init_on_open": bool(data.get("auto_init_on_open", True)),
        "autoInitOnOpen": bool(data.get("auto_init_on_open", True)),
        "follow_up_reminders": bool(data.get("follow_up_reminders", True)),
        "followUpReminders": bool(data.get("follow_up_reminders", True)),
        "dispatch_dry_run_only": bool(data.get("dispatch_dry_run_only", True)),
        "dispatchDryRunOnly": bool(data.get("dispatch_dry_run_only", True)),
        "scheduled_scan_enabled": bool(data.get("scheduled_scan_enabled", False)),
        "scheduledScanEnabled": bool(data.get("scheduled_scan_enabled", False)),
        "scheduled_scan_interval_minutes": int(data.get("scheduled_scan_interval_minutes", 60) or 60),
        "scheduledScanIntervalMinutes": int(data.get("scheduled_scan_interval_minutes", 60) or 60),
        "repo_change_trigger": bool(data.get("repo_change_trigger", True)),
        "repoChangeTrigger": bool(data.get("repo_change_trigger", True)),
        "blocked_auto_run_paths": list(data.get("blocked_auto_run_paths", []) or []),
        "blockedAutoRunPaths": list(data.get("blocked_auto_run_paths", []) or []),
    }
    return payload


def _coerce_int(value, default=None, *, minimum=None, maximum=None):
    if value is None:
        return default
    try:
        number = int(value)
    except (TypeError, ValueError):
        return default
    if minimum is not None:
        number = max(minimum, number)
    if maximum is not None:
        number = min(maximum, number)
    return number


def _coerce_string_list(value):
    if value is None:
        return None
    if isinstance(value, str):
        raw_items = value.splitlines()
    elif isinstance(value, (list, tuple, set)):
        raw_items = list(value)
    else:
        return None
    normalized = []
    seen = set()
    for item in raw_items:
        text = str(item or "").strip().replace("\\", "/").strip("/")
        if not text:
            continue
        lowered = text.lower()
        if lowered in seen:
            continue
        seen.add(lowered)
        normalized.append(text)
    return normalized


def _read_project_settings(session, project_id):
    from ohmyproduct.db.models import OmpSchemaMeta

    row = session.get(OmpSchemaMeta, _project_settings_key(project_id))
    stored = _json_loads(row.value, {}) if row and row.value else {}
    return {**_default_project_settings(), **(stored or {})}


def _write_project_settings(session, project_id, patch):
    from ohmyproduct.db.models import OmpSchemaMeta

    current = _read_project_settings(session, project_id)
    updated = dict(current)
    for key in (
        "auto_init_on_open",
        "follow_up_reminders",
        "dispatch_dry_run_only",
        "scheduled_scan_enabled",
        "repo_change_trigger",
    ):
        if key in patch and patch[key] is not None:
            updated[key] = bool(patch[key])
    if patch.get("scheduled_scan_interval_minutes") is not None:
        updated["scheduled_scan_interval_minutes"] = _coerce_int(
            patch.get("scheduled_scan_interval_minutes"),
            updated.get("scheduled_scan_interval_minutes", 60),
            minimum=5,
            maximum=24 * 60,
        )
    if patch.get("blocked_auto_run_paths") is not None:
        updated["blocked_auto_run_paths"] = _coerce_string_list(patch.get("blocked_auto_run_paths")) or []
    value = _json_dumps(updated)
    row = session.get(OmpSchemaMeta, _project_settings_key(project_id))
    if row:
        row.value = value
    else:
        session.add(OmpSchemaMeta(key=_project_settings_key(project_id), value=value))
    return updated


def _project_trigger_enabled(settings_data, trigger):
    trigger = str(trigger or "project_open").strip().lower()
    if trigger == "project_open":
        return bool(settings_data.get("auto_init_on_open", True))
    if trigger == "scheduled":
        return bool(settings_data.get("scheduled_scan_enabled", False))
    if trigger == "repo_change":
        return bool(settings_data.get("repo_change_trigger", True))
    if trigger == "follow_up":
        return bool(settings_data.get("follow_up_reminders", True))
    return False


def _matches_blocked_auto_run_paths(settings_data, paths):
    blocked = [
        str(path or "").strip().replace("\\", "/").strip("/").lower()
        for path in (settings_data or {}).get("blocked_auto_run_paths", []) or []
        if str(path or "").strip()
    ]
    if not blocked:
        return False
    for raw_path in paths or []:
        normalized = str(raw_path or "").strip().replace("\\", "/").strip("/").lower()
        if not normalized:
            continue
        for blocked_path in blocked:
            if normalized == blocked_path or normalized.startswith(f"{blocked_path}/"):
                return True
    return False


def _recent_changed_paths(entries, since_at=None, *, limit=200):
    if not since_at:
        return []
    try:
        since_ts = since_at.timestamp()
    except Exception:
        return []
    changed = sorted({
        str(entry.path).replace("\\", "/")
        for entry in entries
        if getattr(entry, "mtime", 0) >= since_ts
    })
    return changed[:limit]


def _background_trigger_reminders(session, project_id, *, stale_after_minutes=60):
    from sqlmodel import select
    from ohmyproduct.db.models import OmpImprovement, OmpPain

    follow_up_ids = []
    stale_pain_ids = []
    now = datetime.utcnow()
    stale_cutoff = now - timedelta(minutes=max(5, stale_after_minutes))
    rows = session.exec(
        select(OmpImprovement, OmpPain)
        .join(OmpPain, OmpPain.id == OmpImprovement.pain_id)
        .where(OmpPain.project_id == project_id)
    ).all()
    for improvement, pain in rows:
        if getattr(improvement, "status", None) == "follow_up":
            follow_up_ids.append(improvement.id)
        if pain and pain.status == "open" and pain.updated_at and pain.updated_at <= stale_cutoff:
            stale_pain_ids.append(pain.id)
    return {
        "follow_up_improvement_ids": sorted({pid for pid in follow_up_ids if pid}),
        "followUpImprovementIds": sorted({pid for pid in follow_up_ids if pid}),
        "stale_pain_ids": sorted({pid for pid in stale_pain_ids if pid}),
        "stalePainIds": sorted({pid for pid in stale_pain_ids if pid}),
    }


def _delete_project_settings(session, project_id):
    from ohmyproduct.db.models import OmpSchemaMeta

    row = session.get(OmpSchemaMeta, _project_settings_key(project_id))
    if row:
        session.delete(row)


def _remove_project_graph(session, project_id):
    from sqlmodel import delete, select
    from ohmyproduct.db.models import (
        OmpAgentInvocation,
        OmpArtifact,
        OmpAspiration,
        OmpAuditLog,
        OmpFileSummary,
        OmpImprovement,
        OmpLoopRun,
        OmpMemoryEvent,
        OmpOwnerFeedback,
        OmpPain,
        OmpPainEvidence,
        OmpProject,
        OmpRetryQueue,
        OmpSnapshot,
        OmpStrategy,
        OmpVerification,
    )

    project = session.get(OmpProject, project_id)
    if not project:
        return None

    run_ids = list(session.exec(select(OmpLoopRun.id).where(OmpLoopRun.project_id == project_id)).all())
    snapshot_ids = list(session.exec(select(OmpSnapshot.id).where(OmpSnapshot.project_id == project_id)).all())
    pain_ids = list(session.exec(select(OmpPain.id).where(OmpPain.project_id == project_id)).all())
    improvement_ids = (
        list(session.exec(select(OmpImprovement.id).where(OmpImprovement.pain_id.in_(pain_ids))).all())
        if pain_ids
        else []
    )

    session.exec(delete(OmpOwnerFeedback).where(OmpOwnerFeedback.project_id == project_id))
    session.exec(delete(OmpAuditLog).where(OmpAuditLog.project_id == project_id))
    session.exec(delete(OmpMemoryEvent).where(OmpMemoryEvent.project_id == project_id))
    session.exec(delete(OmpAspiration).where(OmpAspiration.project_id == project_id))
    session.exec(delete(OmpStrategy).where(OmpStrategy.project_id == project_id))

    if improvement_ids:
        session.exec(delete(OmpVerification).where(OmpVerification.improvement_id.in_(improvement_ids)))
        session.exec(delete(OmpImprovement).where(OmpImprovement.id.in_(improvement_ids)))
    if pain_ids:
        session.exec(delete(OmpPainEvidence).where(OmpPainEvidence.pain_id.in_(pain_ids)))
        session.exec(delete(OmpPain).where(OmpPain.id.in_(pain_ids)))
    if run_ids:
        session.exec(delete(OmpRetryQueue).where(OmpRetryQueue.run_id.in_(run_ids)))
        session.exec(delete(OmpAgentInvocation).where(OmpAgentInvocation.run_id.in_(run_ids)))
        session.exec(delete(OmpArtifact).where(OmpArtifact.run_id.in_(run_ids)))
        session.exec(delete(OmpLoopRun).where(OmpLoopRun.id.in_(run_ids)))
    if snapshot_ids:
        session.exec(delete(OmpFileSummary).where(OmpFileSummary.snapshot_id.in_(snapshot_ids)))
        session.exec(delete(OmpSnapshot).where(OmpSnapshot.id.in_(snapshot_ids)))

    _delete_project_settings(session, project_id)
    session.delete(project)
    return project


def _memory_payload(event):
    return {
        "id": event.id,
        "project_id": event.project_id,
        "projectId": event.project_id,
        "run_id": event.run_id,
        "runId": event.run_id,
        "event_type": event.event_type,
        "eventType": event.event_type,
        "source_status": event.source_status,
        "sourceStatus": event.source_status,
        "payload": _json_loads(event.payload_json, {}),
        "artifact_refs": _json_loads(event.artifact_refs_json, []),
        "artifactRefs": _json_loads(event.artifact_refs_json, []),
        "created_at": event.created_at.isoformat() if event.created_at else None,
        "createdAt": event.created_at.isoformat() if event.created_at else None,
    }


def _write_memory_event(session, *, project_id, event_type, source_status, payload, run_id=None, artifact_refs=None):
    from ohmyproduct.db.models import OmpMemoryEvent

    event = OmpMemoryEvent(
        project_id=project_id,
        run_id=run_id,
        event_type=event_type,
        source_status=source_status,
        payload_json=_json_dumps(payload or {}),
        artifact_refs_json=_json_dumps(artifact_refs or []),
    )
    session.add(event)
    return event


def _latest_owner_feedback_payload(session, *, target_kind, target_id):
    from sqlmodel import select
    from ohmyproduct.db.models import OmpOwnerFeedback

    feedback = session.exec(
        select(OmpOwnerFeedback)
        .where(OmpOwnerFeedback.target_kind == target_kind)
        .where(OmpOwnerFeedback.target_id == target_id)
        .order_by(OmpOwnerFeedback.created_at.desc(), OmpOwnerFeedback.id.desc())
    ).first()
    if not feedback:
        return None
    return {
        "id": feedback.id,
        "target_kind": feedback.target_kind,
        "targetKind": feedback.target_kind,
        "target_id": feedback.target_id,
        "targetId": feedback.target_id,
        "action": feedback.action,
        "created_at": feedback.created_at.isoformat() if feedback.created_at else None,
        "createdAt": feedback.created_at.isoformat() if feedback.created_at else None,
    }


def _improvement_state(status, *, last_dispatch=None, last_verification=None, last_feedback=None):
    status = str(status or "").strip() or "draft"
    if status == "verified":
        return "awaiting_owner_confirmation"
    if status == "verification_failed":
        return "needs_revision"
    if status == "follow_up":
        return "follow_up_scheduled"
    if status == "owner_approved":
        return "owner_approved"
    if status == "needs_reframe":
        return "needs_reframe"
    if status == "ignored":
        return "owner_ignored"
    if status == "completed":
        return "closed"
    if last_feedback:
        action = last_feedback.get("action")
        if action == "mark_fixed":
            return "closed"
        if action == "snooze":
            return "follow_up_scheduled"
        if action == "ignore":
            return "owner_ignored"
        if action == "correct_misunderstanding":
            return "needs_reframe"
        if action == "approve":
            return "owner_approved"
    if last_verification:
        result = last_verification.get("result")
        if result in ("healed", "partially_healed"):
            return "awaiting_owner_confirmation"
        return "needs_revision"
    if last_dispatch:
        if last_dispatch.get("dry_run"):
            return "dispatch_preview_ready"
        return "awaiting_verification"
    if status == "dispatched":
        return "awaiting_verification"
    return "ready_to_dispatch" if status == "draft" else status


def _improvement_current_action(lifecycle_state, *, last_dispatch=None, last_verification=None, last_feedback=None, follow_up_reminders_enabled=True):
    lifecycle_state = str(lifecycle_state or "").strip() or "ready_to_dispatch"
    follow_up_reminders_enabled = bool(follow_up_reminders_enabled)
    if lifecycle_state == "dispatch_preview_ready":
        return "preview_dispatch_payload"
    if lifecycle_state == "ready_to_dispatch":
        return "preview_dispatch_payload"
    if lifecycle_state == "awaiting_verification":
        return "run_verification"
    if lifecycle_state == "awaiting_owner_confirmation":
        return "record_owner_decision"
    if lifecycle_state == "follow_up_scheduled":
        return "review_follow_up" if follow_up_reminders_enabled else "none"
    if lifecycle_state == "needs_revision":
        return "revise_handoff"
    if lifecycle_state == "needs_reframe":
        return "correct_direction"
    if lifecycle_state in {"closed", "owner_approved", "owner_ignored"}:
        return "none"
    if last_feedback and last_feedback.get("action") == "snooze":
        return "review_follow_up" if follow_up_reminders_enabled else "none"
    if last_verification and last_verification.get("result") in ("healed", "partially_healed"):
        return "record_owner_decision"
    if last_dispatch and not last_dispatch.get("dry_run"):
        return "run_verification"
    return "none"


def _improvement_detail_payload(session, improvement, *, include_timeline=True):
    from sqlmodel import select
    from ohmyproduct.db.models import OmpAuditLog, OmpMemoryEvent, OmpPain, OmpProject, OmpStrategy, OmpVerification

    pain = session.get(OmpPain, improvement.pain_id) if improvement.pain_id else None
    project = session.get(OmpProject, pain.project_id) if pain else None
    strategy = None
    if pain:
        strategy = session.exec(
            select(OmpStrategy)
            .where(OmpStrategy.pain_id == pain.id)
            .order_by(OmpStrategy.created_at.desc(), OmpStrategy.id.desc())
        ).first()
    verifications = session.exec(
        select(OmpVerification)
        .where(OmpVerification.improvement_id == improvement.id)
        .order_by(OmpVerification.ran_at.desc(), OmpVerification.id.desc())
    ).all()
    last_verification = None
    if verifications:
        v = verifications[0]
        last_verification = {
            "id": v.id,
            "verification_id": v.id,
            "verificationId": v.id,
            "result": v.result,
            "signals": _json_loads(v.signals_json, []),
            "ran_at": v.ran_at.isoformat() if v.ran_at else None,
            "ranAt": v.ran_at.isoformat() if v.ran_at else None,
        }
    last_feedback = _latest_owner_feedback_payload(session, target_kind="improvement", target_id=improvement.id)

    audit_logs = []
    last_dispatch = None
    if project:
        audit_logs = session.exec(
            select(OmpAuditLog)
            .where(OmpAuditLog.project_id == project.id)
            .order_by(OmpAuditLog.created_at.desc(), OmpAuditLog.id.desc())
        ).all()
        for log in audit_logs:
            if not str(log.event_type or "").startswith("dispatch."):
                continue
            payload = _json_loads(log.payload_json, {})
            if payload.get("improvement_id") == improvement.id or payload.get("improvementId") == improvement.id:
                last_dispatch = {
                    "event_type": log.event_type,
                    "eventType": log.event_type,
                    "payload": payload,
                    "created_at": log.created_at.isoformat() if log.created_at else None,
                    "createdAt": log.created_at.isoformat() if log.created_at else None,
                    "target": payload.get("target"),
                    "dry_run": payload.get("dry_run", payload.get("dryRun")),
                    "dryRun": payload.get("dry_run", payload.get("dryRun")),
                }
                break

    timeline = []
    if include_timeline and project:
        events = session.exec(
            select(OmpMemoryEvent)
            .where(OmpMemoryEvent.project_id == project.id)
            .order_by(OmpMemoryEvent.created_at.desc(), OmpMemoryEvent.id.desc())
        ).all()
        for event in events:
            refs = _json_loads(event.artifact_refs_json, [])
            payload = _json_loads(event.payload_json, {})
            linked = any(
                (ref.get("kind") == "improvement" and ref.get("id") == improvement.id)
                or payload.get("improvement_id") == improvement.id
                or payload.get("improvementId") == improvement.id
                for ref in refs
            )
            if linked:
                timeline.append(_memory_payload(event))

    settings_data = _read_project_settings(session, project.id) if project else _default_project_settings()
    follow_up_reminders_enabled = settings_data.get("follow_up_reminders", True)

    lifecycle_state = _improvement_state(
        improvement.status,
        last_dispatch=last_dispatch,
        last_verification=last_verification,
        last_feedback=last_feedback,
    )
    current_action = _improvement_current_action(
        lifecycle_state,
        last_dispatch=last_dispatch,
        last_verification=last_verification,
        last_feedback=last_feedback,
        follow_up_reminders_enabled=follow_up_reminders_enabled,
    )
    source = {
        "project_id": project.id if project else None,
        "projectId": project.id if project else None,
        "pain_id": pain.id if pain else None,
        "painId": pain.id if pain else None,
        "strategy_id": strategy.id if strategy else None,
        "strategyId": strategy.id if strategy else None,
        "run_id": strategy.run_id if strategy else getattr(pain, "source_run_id", None),
        "runId": strategy.run_id if strategy else getattr(pain, "source_run_id", None),
    }
    return {
        "id": improvement.id,
        "improvement_id": improvement.id,
        "improvementId": improvement.id,
        "pain_id": improvement.pain_id,
        "painId": improvement.pain_id,
        "status": improvement.status,
        "lifecycle_state": lifecycle_state,
        "lifecycleState": lifecycle_state,
        "current_action": current_action,
        "currentAction": current_action,
        "agent_target": improvement.agent_target,
        "agentTarget": improvement.agent_target,
        "prompt": improvement.prompt,
        "scope_paths": _json_loads(improvement.scope_json, []) or [],
        "scopePaths": _json_loads(improvement.scope_json, []) or [],
        "non_goals": _json_loads(improvement.non_goals_json, []) or [],
        "nonGoals": _json_loads(improvement.non_goals_json, []) or [],
        "acceptance_criteria": _json_loads(improvement.acceptance_json, []) or [],
        "acceptanceCriteria": _json_loads(improvement.acceptance_json, []) or [],
        "last_dispatch": last_dispatch,
        "lastDispatch": last_dispatch,
        "last_verification": last_verification,
        "lastVerification": last_verification,
        "last_feedback": last_feedback,
        "lastFeedback": last_feedback,
        "timeline": timeline,
        "source": source,
    }


def _task_payload_from_improvement(session, improvement, *, locale="en"):
    from sqlmodel import select
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence, OmpProject, OmpStrategy
    from ohmyproduct.compile.compiler import DEFAULT_VERIFICATION_PLAN

    pain = session.get(OmpPain, improvement.pain_id) if improvement.pain_id else None
    project = session.get(OmpProject, pain.project_id) if pain else None
    strategy = None
    if pain:
        strategy = session.exec(
            select(OmpStrategy)
            .where(OmpStrategy.pain_id == pain.id)
            .order_by(OmpStrategy.created_at.desc(), OmpStrategy.id.desc())
        ).first()

    evidence_refs = _traceable_evidence_refs(
        _json_loads(getattr(strategy, "evidence_refs_json", None), []) or [],
        project.root_path if project else None,
    ) if strategy else []
    if not evidence_refs and pain:
        raw_refs = [
            {"kind": row.kind, "uri": row.uri, "hash": row.hash}
            for row in session.exec(select(OmpPainEvidence).where(OmpPainEvidence.pain_id == pain.id)).all()
        ]
        evidence_refs = _traceable_evidence_refs(raw_refs, project.root_path if project else None) or raw_refs

    scope_paths = _json_loads(improvement.scope_json, []) or []
    if not scope_paths:
        scope_paths = sorted(
            {
                ref.get("uri")
                for ref in evidence_refs
                if ref.get("kind") == "repo" and ref.get("uri")
            }
        )

    detail = _improvement_detail_payload(session, improvement, include_timeline=False)
    zh = _ui_locale(locale) == "zh"
    title = (pain.title if pain else None) or (strategy.title if strategy else None) or (f"改进任务 #{improvement.id}" if zh else f"Improvement #{improvement.id}")
    motivation = (
        (strategy.summary if strategy else None)
        or (pain.description if pain else None)
        or ("继续完成这条已经生成的改进任务。" if zh else "Continue the previously compiled improvement task.")
    )
    return {
        "task_id": str(improvement.id),
        "taskId": str(improvement.id),
        "strategy_id": strategy.id if strategy else None,
        "strategyId": strategy.id if strategy else None,
        "pain_id": improvement.pain_id,
        "painId": improvement.pain_id,
        "title": title,
        "motivation": motivation,
        "prompt": improvement.prompt,
        "implementation_brief": improvement.prompt,
        "implementationBrief": improvement.prompt,
        "evidence_refs": evidence_refs,
        "evidenceRefs": evidence_refs,
        "scope_paths": scope_paths,
        "scopePaths": scope_paths,
        "non_goals": _json_loads(improvement.non_goals_json, []) or [],
        "nonGoals": _json_loads(improvement.non_goals_json, []) or [],
        "acceptance_criteria": _json_loads(improvement.acceptance_json, []) or [],
        "acceptanceCriteria": _json_loads(improvement.acceptance_json, []) or [],
        "verification_plan": DEFAULT_VERIFICATION_PLAN,
        "verificationPlan": DEFAULT_VERIFICATION_PLAN,
        "agent_target": improvement.agent_target,
        "agentTarget": improvement.agent_target,
        "source": detail.get("source"),
        "lifecycle_state": detail["lifecycleState"],
        "lifecycleState": detail["lifecycleState"],
        "current_action": detail["currentAction"],
        "currentAction": detail["currentAction"],
    }


def _strategy_payload(strategy, project_root=None):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain
    from sqlmodel import Session

    evidence_refs = _json_loads(strategy.evidence_refs_json, [])
    if project_root:
        evidence_refs = _traceable_evidence_refs(evidence_refs, project_root) or evidence_refs
    tradeoffs = _json_loads(strategy.tradeoffs_json, [])
    pain_flags = []
    if strategy.pain_id:
        try:
            with Session(get_engine()) as s:
                pain = s.get(OmpPain, strategy.pain_id)
                pain_flags = _json_loads(pain.flags_json, []) if pain and pain.flags_json else []
        except Exception:
            pain_flags = []
    return {
        "id": strategy.id,
        "strategy_id": strategy.id,
        "strategyId": strategy.id,
        "project_id": strategy.project_id,
        "projectId": strategy.project_id,
        "run_id": strategy.run_id,
        "runId": strategy.run_id,
        "pain_id": strategy.pain_id,
        "painId": strategy.pain_id,
        "title": strategy.title,
        "summary": strategy.summary,
        "priority": strategy.priority,
        "status": strategy.status,
        "evidence_refs": evidence_refs,
        "evidenceRefs": evidence_refs,
        "decision_summary": strategy.decision_summary,
        "decisionSummary": strategy.decision_summary,
        "tradeoffs": tradeoffs,
        "flags": pain_flags,
        "created_at": strategy.created_at.isoformat() if strategy.created_at else None,
        "createdAt": strategy.created_at.isoformat() if strategy.created_at else None,
    }


def _brief_text(*, project, strategy, evidence_refs, scope_paths, locale="en"):
    zh = _ui_locale(locale) == "zh"
    evidence_lines = "\n".join(
        f"- {ref.get('kind', 'evidence')}: {ref.get('uri', '')} ({ref.get('hash') or 'no hash'})"
        + (f"\n  snippet: {ref.get('snippet', '').splitlines()[0]}" if ref.get("snippet") else "")
        for ref in evidence_refs
    )
    if zh:
        scope_lines = "\n".join(f"- {p}" for p in scope_paths) or "- 当前只有非仓库证据；动手修改前请先核对引用的运行时或记忆来源。"
        return (
            f"# 工程交接说明\n\n"
            f"## 项目\n"
            f"- 名称: {project.name if project else '未知项目'}\n"
            f"- 路径: {project.root_path if project else '未知路径'}\n\n"
            f"## 已选策略\n"
            f"- 标题: {strategy.title}\n"
            f"- 优先级: {strategy.priority}\n"
            f"- 摘要: {strategy.summary}\n\n"
            f"## 选择理由\n"
            f"{strategy.decision_summary or '这条策略来自最近一次真实项目运行。'}\n\n"
            f"## 证据\n{evidence_lines}\n\n"
            f"## 修改范围\n{scope_lines}\n\n"
            f"## 非目标\n"
            f"- 不要把占位输出或模板建议当成产品结果。\n"
            f"- 不要修改引用范围之外的无关产品区域。\n\n"
            f"## 验收标准\n"
            f"- 实现必须基于真实工作区和引用证据完成这条策略。\n"
            f"- 结果仍然可以追溯到 run_id={strategy.run_id} 与 strategy_id={strategy.id}。\n"
            f"- 需要有测试或明确的验证证据证明改动有效。\n\n"
            f"## 验证\n"
            f"- 对本次触及的工作区运行相关构建或测试。\n"
            f"- 重新打开产品详情，确认 Product Memory 记录了这次结果。\n"
        )
    scope_lines = "\n".join(f"- {p}" for p in scope_paths) or "- Non-repository evidence only; inspect the cited runtime/memory source before editing."
    return (
        f"# Engineering Implementation Brief\n\n"
        f"## Project\n"
        f"- Name: {project.name if project else 'Unknown project'}\n"
        f"- Root: {project.root_path if project else 'Unknown root'}\n\n"
        f"## Selected Strategy\n"
        f"- Title: {strategy.title}\n"
        f"- Priority: {strategy.priority}\n"
        f"- Summary: {strategy.summary}\n\n"
        f"## Decision Summary\n"
        f"{strategy.decision_summary or 'Strategy was selected from the latest real product run.'}\n\n"
        f"## Evidence\n{evidence_lines}\n\n"
        f"## Scope\n{scope_lines}\n\n"
        f"## Non-goals\n"
        f"- Do not add placeholder outputs or template recommendations as product results.\n"
        f"- Do not change unrelated product areas outside the cited scope.\n\n"
        f"## Acceptance Criteria\n"
        f"- The strategy is implemented against the real workspace and cited evidence.\n"
        f"- The result is traceable back to run_id={strategy.run_id} and strategy_id={strategy.id}.\n"
        f"- Tests or explicit verification evidence prove the change works.\n\n"
        f"## Verification\n"
        f"- Run the relevant build/tests for the touched workspace.\n"
        f"- Re-open product details and confirm Product Memory records the outcome.\n"
    )


def _friendly_exception(exc: Exception):
    text = str(exc) or exc.__class__.__name__
    lowered = text.lower()
    if "api_key" in lowered or "api key" in lowered or "openai" in lowered:
        return (
            ERROR_CODES["OPENAI_KEY_MISSING"],
            "OpenAI-compatible API key is missing or rejected.",
            "Set OMP_LLM_API_KEY or OMP_OPENAI_API_KEY in your environment or .env file, then run the loop again.",
        )
    return (
        ERROR_CODES["INTERNAL"],
        "Engine hit an internal error while processing the request.",
        "Run engine.doctor, check the engine log, and retry after fixing the reported environment issue.",
    )


def _handle(req: dict) -> dict:
    id_ = req.get("id")
    method = req.get("method", "")
    params = req.get("params") or {}

    if method == "engine.ping":
        uptime_ms = int((datetime.now(timezone.utc) - _STARTED_AT).total_seconds() * 1000)
        return _ok(id_, {
            "ok": True,
            "status": "ok",
            "version": __version__,
            "started_at": _STARTED_AT.isoformat(),
            "uptime_ms": uptime_ms,
        })

    if method == "engine.doctor":
        import shutil
        checks = {
            "python": {"ok": True, "version": sys.version},
            "playwright": {"ok": shutil.which("playwright") is not None},
            "openai_key": {"ok": _has_llm_key(), "recovery": "Set OMP_LLM_API_KEY or OMP_OPENAI_API_KEY before running loop.run."},
            "disk_free_mb": _disk_free_mb(),
        }
        return _ok(id_, checks)

    if method == "project.open":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpProject
        root, error = _valid_project_root(params.get("path") or params.get("root_path") or params.get("rootPath"))
        if error:
            error["id"] = id_
            return error
        name = params.get("name") or (root.split("/")[-1] or root.split("\\")[-1])
        goal = params.get("goal")
        if isinstance(goal, str):
            goal = goal.strip() or None
        with Session(get_engine()) as s:
            proj = s.exec(select(OmpProject).where(OmpProject.root_path == root)).first()
            if not proj:
                proj = OmpProject(name=name, root_path=root, goal=goal)
                s.add(proj)
                s.commit()
                s.refresh(proj)
                _write_memory_event(
                    s,
                    project_id=proj.id,
                    event_type="project.opened",
                    source_status="success",
                    payload={"name": proj.name, "root_path": proj.root_path, "goal": proj.goal},
                )
                s.commit()
                s.refresh(proj)
            elif goal is not None and proj.goal != goal:
                proj.goal = goal
                s.add(proj)
                _write_memory_event(
                    s,
                    project_id=proj.id,
                    event_type="project.goal_updated",
                    source_status="success",
                    payload={"name": proj.name, "root_path": proj.root_path, "goal": proj.goal},
                )
                s.commit()
                s.refresh(proj)
            project_result = _project_row_payload(proj, settings_data=_read_project_settings(s, proj.id))
        return _ok(id_, project_result)

    if method == "project.settings":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpProject

        project_id = params.get("project_id") or params.get("projectId")
        with Session(get_engine()) as s:
            project = s.get(OmpProject, project_id) if project_id else None
            if not project:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project was not found.", "Open or select a real workspace before changing runtime settings.")
            return _ok(id_, _project_settings_payload(_read_project_settings(s, project.id)))

    if method == "project.settings.update":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpProject

        project_id = params.get("project_id") or params.get("projectId")
        with Session(get_engine()) as s:
            project = s.get(OmpProject, project_id) if project_id else None
            if not project:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project was not found.", "Open or select a real workspace before changing runtime settings.")
            patch = {
                "auto_init_on_open": _coerce_bool(params.get("auto_init_on_open", params.get("autoInitOnOpen")), None),
                "follow_up_reminders": _coerce_bool(params.get("follow_up_reminders", params.get("followUpReminders")), None),
                "dispatch_dry_run_only": _coerce_bool(params.get("dispatch_dry_run_only", params.get("dispatchDryRunOnly")), None),
                "scheduled_scan_enabled": _coerce_bool(params.get("scheduled_scan_enabled", params.get("scheduledScanEnabled")), None),
                "scheduled_scan_interval_minutes": _coerce_int(
                    params.get("scheduled_scan_interval_minutes", params.get("scheduledScanIntervalMinutes")),
                    None,
                    minimum=5,
                    maximum=24 * 60,
                ),
                "repo_change_trigger": _coerce_bool(params.get("repo_change_trigger", params.get("repoChangeTrigger")), None),
                "blocked_auto_run_paths": _coerce_string_list(
                    params.get("blocked_auto_run_paths", params.get("blockedAutoRunPaths"))
                ),
            }
            updated = _write_project_settings(s, project.id, patch)
            _write_memory_event(
                s,
                project_id=project.id,
                event_type="project.settings_updated",
                source_status="success",
                payload=_project_settings_payload(updated),
            )
            _bump_memory_version(s)
            s.commit()
        return _ok(id_, _project_settings_payload(updated))

    if method == "project.autoinit":
        return _project_autoinit(id_, params)

    if method == "project.background.trigger":
        return _project_background_trigger(id_, params)

    if method == "project.list":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpLoopRun, OmpProject
        with Session(get_engine()) as s:
            projects = s.exec(select(OmpProject)).all()
            rows = []
            for project in projects:
                latest = s.exec(
                    select(OmpLoopRun)
                    .where(OmpLoopRun.project_id == project.id)
                    .order_by(OmpLoopRun.created_at.desc(), OmpLoopRun.id.desc())
                ).first()
                rows.append(_project_row_payload(project, latest, _read_project_settings(s, project.id)))
        return _ok(id_, rows)

    if method == "project.remove":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session

        project_id = params.get("project_id") or params.get("projectId") or params.get("id")
        if not project_id:
            return _err(
                id_,
                ERROR_CODES["INVALID_PARAMS"],
                "Project id is required.",
                "Choose the invalid project entry again, then retry removing it.",
            )
        with Session(get_engine()) as s:
            project = _remove_project_graph(s, project_id)
            if not project:
                return _err(
                    id_,
                    ERROR_CODES["INVALID_PARAMS"],
                    "Project was not found.",
                    "Refresh the project list and retry with an existing saved project.",
                )
            removed_payload = {
                "id": project.id,
                "projectId": project.id,
                "name": project.name,
                "root_path": project.root_path,
                "rootPath": project.root_path,
            }
            s.commit()
        return _ok(id_, {"ok": True, "removed": removed_payload})

    if method == "snapshot.scan":
        from ohmyproduct.ingest.scanner import scan
        root = params.get("root_path", "")
        mode = params.get("mode", "full")
        entries, tree_hash = scan(root)
        return _ok(id_, {"file_count": len(entries), "tree_hash": tree_hash, "mode": mode})

    if method == "loop.run":
        return _loop_run(id_, params)

    if method == "loop.status":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpLoopRun
        run_id = params.get("run_id") or params.get("runId")
        with Session(get_engine()) as s:
            run = s.get(OmpLoopRun, run_id)
        if not run:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Loop run was not found.", "Run a new reasoning loop and retry status from the returned run_id.")
        return _ok(id_, _loop_shape(run))

    if method == "loop.detail":
        return _loop_detail(id_, params)

    if method == "strategy.list":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpStrategy
        project_id = params.get("project_id") or params.get("projectId")
        run_id = params.get("run_id") or params.get("runId")
        with Session(get_engine()) as s:
            q = select(OmpStrategy)
            if project_id:
                q = q.where(OmpStrategy.project_id == project_id)
            if run_id:
                q = q.where(OmpStrategy.run_id == run_id)
            rows = s.exec(q.order_by(OmpStrategy.created_at.desc())).all()
            project_roots = {}
            if project_id:
                from ohmyproduct.db.models import OmpProject
                project = s.get(OmpProject, project_id)
                if project:
                    project_roots[project.id] = project.root_path
            else:
                from ohmyproduct.db.models import OmpProject
                for row in rows:
                    if row.project_id not in project_roots:
                        project = s.get(OmpProject, row.project_id)
                        if project:
                            project_roots[project.id] = project.root_path
        return _ok(id_, [_strategy_payload(row, project_roots.get(row.project_id)) for row in rows])

    if method in ("strategy.compile", "task.compile"):
        return _compile_strategy_or_task(id_, params)

    if method == "memory.timeline":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpMemoryEvent
        project_id = params.get("project_id") or params.get("projectId")
        run_id = params.get("run_id") or params.get("runId")
        limit = params.get("limit", 100)
        with Session(get_engine()) as s:
            q = select(OmpMemoryEvent)
            if project_id:
                q = q.where(OmpMemoryEvent.project_id == project_id)
            if run_id:
                q = q.where(OmpMemoryEvent.run_id == run_id)
            events = s.exec(q.order_by(OmpMemoryEvent.created_at.desc()).limit(limit)).all()
        return _ok(id_, [_memory_payload(event) for event in events])

    if method == "proposal.list":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpArtifact, OmpLoopRun
        project_id = params.get("project_id") or params.get("projectId")
        rows = []
        with Session(get_engine()) as s:
            runs = s.exec(select(OmpLoopRun).where(OmpLoopRun.project_id == project_id).order_by(OmpLoopRun.created_at.desc()).limit(12)).all()
            run_ids = [r.id for r in runs if r.id]
            artifacts = []
            if run_ids:
                artifacts = s.exec(select(OmpArtifact).where(OmpArtifact.run_id.in_(run_ids))).all()
            run_created = {r.id: r.created_at.isoformat() for r in runs if r.id}
        for artifact in artifacts:
            payload = _json_loads(artifact.payload_json, {}) or {}
            candidates = []
            if artifact.agent_id == "pain_primary":
                candidates = payload.get("rejected_candidates") or []
            elif artifact.agent_id == "desire":
                accepted_cap = None
                candidates = payload.get("candidate_needs") or []
                # Desire candidates are only proposals; the strategy selector still owns the accepted strategy.
            for idx, item in enumerate(candidates):
                if not isinstance(item, dict):
                    continue
                title = item.get("title") or item.get("capability_id") or item.get("capabilityId") or "Rejected proposal"
                reason = item.get("reason") or item.get("why") or item.get("rejection_reason") or item.get("rejectionReason")
                rows.append({
                    "id": f"{artifact.run_id}:{artifact.agent_id}:{idx}",
                    "run_id": artifact.run_id,
                    "runId": artifact.run_id,
                    "title": title,
                    "reason": reason or ("Not selected for the current strategy pass." if artifact.agent_id == "desire" else "Rejected by pain selection."),
                    "capability_id": item.get("capability_id") or item.get("capabilityId"),
                    "capabilityId": item.get("capability_id") or item.get("capabilityId"),
                    "source_stage": artifact.agent_id,
                    "sourceStage": artifact.agent_id,
                    "created_at": run_created.get(artifact.run_id),
                    "createdAt": run_created.get(artifact.run_id),
                })
        return _ok(id_, rows)

    if method == "pain.list":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpPain, OmpPainEvidence
        project_id = params.get("project_id") or params.get("projectId")
        status = params.get("status") or params.get("filter")
        with Session(get_engine()) as s:
            q = select(OmpPain).where(OmpPain.project_id == project_id)
            if status:
                q = q.where(OmpPain.status == status)
            pains = s.exec(q).all()
            from ohmyproduct.db.models import OmpProject
            project = s.get(OmpProject, project_id) if project_id else None
            rows = []
            for p in pains:
                evidence = [
                    {"kind": e.kind, "uri": e.uri, "hash": e.hash}
                    for e in s.exec(select(OmpPainEvidence).where(OmpPainEvidence.pain_id == p.id)).all()
                ]
                traceable = _traceable_evidence_refs(evidence, project.root_path if project else None) or evidence
                rows.append({
                    "id": p.id,
                    "title": p.title,
                    "description": p.description,
                    "status": p.status,
                    "confidence": p.confidence,
                    "flags": json.loads(p.flags_json) if p.flags_json else [],
                    "evidence_refs": traceable,
                    "evidenceRefs": traceable,
                })
        return _ok(id_, rows)

    if method == "pain.detail":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpPain, OmpPainEvidence
        pain_id = params.get("pain_id") or params.get("painId")
        with Session(get_engine()) as s:
            pain = s.get(OmpPain, pain_id)
            if not pain:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Pain was not found.", "Refresh the current primary need and retry with an existing open pain.")
            evidence = s.exec(select(OmpPainEvidence).where(OmpPainEvidence.pain_id == pain_id)).all()
            from ohmyproduct.db.models import OmpProject
            project = s.get(OmpProject, pain.project_id)
            evidence_refs = [{"kind": e.kind, "uri": e.uri, "hash": e.hash} for e in evidence]
            traceable = _traceable_evidence_refs(evidence_refs, project.root_path if project else None) or evidence_refs
        return _ok(id_, {
            "id": pain.id, "title": pain.title, "description": pain.description,
            "status": pain.status, "confidence": pain.confidence,
            "evidence": traceable,
            "evidence_refs": traceable,
            "evidenceRefs": traceable,
        })

    if method == "feedback.record":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpImprovement, OmpOwnerFeedback, OmpPain, OmpSchemaMeta, OmpStrategy
        allowed_actions = {"approve", "mark_fixed", "correct_misunderstanding", "snooze", "ignore"}
        target_kind = params.get("target_kind") or params.get("targetKind")
        target_id = params.get("target_id") or params.get("targetId")
        action = params.get("action")
        if target_kind not in {"pain", "strategy", "improvement"}:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Unsupported feedback target.", "Record feedback against a real pain, strategy, or improvement.")
        if action not in allowed_actions:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Unsupported feedback action.", "Use one of approve, mark_fixed, correct_misunderstanding, snooze, or ignore.")
        with Session(get_engine()) as s:
            target_model = {"pain": OmpPain, "strategy": OmpStrategy, "improvement": OmpImprovement}[target_kind]
            target_row = s.get(target_model, target_id) if target_id else None
            if not target_row:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Feedback target was not found.", "Refresh the current recommendation and record feedback on an existing item.")
            if target_kind == "pain":
                project_id = params.get("project_id") or params.get("projectId") or target_row.project_id
            elif target_kind == "strategy":
                project_id = params.get("project_id") or params.get("projectId") or target_row.project_id
            else:
                pain = s.get(OmpPain, target_row.pain_id) if target_row.pain_id else None
                project_id = params.get("project_id") or params.get("projectId") or (pain.project_id if pain else None)
                if action == "mark_fixed":
                    target_row.status = "completed"
                elif action == "correct_misunderstanding":
                    target_row.status = "needs_reframe"
                elif action == "snooze":
                    target_row.status = "follow_up"
                elif action == "ignore":
                    target_row.status = "ignored"
                elif action == "approve" and target_row.status == "verified":
                    target_row.status = "owner_approved"
                s.add(target_row)
            fb = OmpOwnerFeedback(
                project_id=project_id,
                target_kind=target_kind,
                target_id=target_id,
                action=action,
            )
            s.add(fb)
            _bump_memory_version(s)
            target_status = getattr(target_row, "status", None)
            _write_memory_event(
                s,
                project_id=fb.project_id,
                event_type="owner_feedback.recorded",
                source_status="success",
                payload={
                    "feedback_id": fb.id,
                    "target_kind": fb.target_kind,
                    "target_id": fb.target_id,
                    "action": fb.action,
                },
                artifact_refs=[
                    {"kind": "owner_feedback", "id": fb.id, "target_kind": fb.target_kind, "target_id": fb.target_id},
                    *([{"kind": "improvement", "id": fb.target_id}] if fb.target_kind == "improvement" else []),
                ],
            )
            s.commit()
            s.refresh(fb)
        return _ok(id_, {"id": fb.id, "ok": True, "status": target_status})

    if method == "improvement.detail":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpImprovement

        improvement_id = params.get("improvement_id") or params.get("improvementId")
        with Session(get_engine()) as s:
            improvement = s.get(OmpImprovement, improvement_id) if improvement_id else None
            if not improvement:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Improvement was not found.", "Compile the current pain again, then reopen the task workspace.")
            payload = _improvement_detail_payload(s, improvement)
        return _ok(id_, payload)

    if method == "improvement.list":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpImprovement, OmpPain

        project_id = params.get("project_id") or params.get("projectId")
        include_closed = bool(params.get("include_closed", params.get("includeClosed", False)))
        with Session(get_engine()) as s:
            q = (
                select(OmpImprovement, OmpPain)
                .join(OmpPain, OmpPain.id == OmpImprovement.pain_id)
                .order_by(OmpImprovement.created_at.desc(), OmpImprovement.id.desc())
            )
            if project_id:
                q = q.where(OmpPain.project_id == project_id)
            rows = s.exec(q).all()
            payloads = []
            for improvement, pain in rows:
                detail = _improvement_detail_payload(s, improvement, include_timeline=False)
                if not include_closed and detail["lifecycleState"] in {"closed", "owner_approved", "owner_ignored"}:
                    continue
                detail["title"] = pain.title if pain else f"Improvement {improvement.id}"
                detail["motivation"] = pain.description if pain else improvement.prompt[:140]
                detail["created_at"] = improvement.created_at.isoformat() if improvement.created_at else None
                detail["createdAt"] = improvement.created_at.isoformat() if improvement.created_at else None
                payloads.append(detail)
        return _ok(id_, payloads)

    if method == "task.resume":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpImprovement

        improvement_id = params.get("improvement_id") or params.get("improvementId")
        locale = _ui_locale(params.get("locale") or params.get("language"))
        with Session(get_engine()) as s:
            improvement = s.get(OmpImprovement, improvement_id) if improvement_id else None
            if not improvement:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Improvement was not found.", "Refresh the actionable inbox and reopen an existing task.")
            task = _task_payload_from_improvement(s, improvement, locale=locale)
            detail = _improvement_detail_payload(s, improvement)
        return _ok(id_, {"improvement_id": improvement.id, "improvementId": improvement.id, "task": task, "detail": detail})

    if method == "task.dispatch":
        from ohmyproduct.adapter.dispatch import dispatch
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpAuditLog, OmpImprovement, OmpPain
        import json as _json

        improvement_id = params.get("improvement_id") or params.get("improvementId")
        target = params.get("target", "task_only")
        raw_dry_run = params.get("dry_run", params.get("dryRun"))

        with Session(get_engine()) as s:
            imp = s.get(OmpImprovement, improvement_id) if improvement_id else None
            if not imp:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Improvement was not found.", "Compile the current pain again before dispatching it.")
            pain = s.get(OmpPain, imp.pain_id) if imp.pain_id else None
            project_id = params.get("project_id") or params.get("projectId") or (pain.project_id if pain else None)
            settings_data = _read_project_settings(s, project_id) if project_id else _default_project_settings()
            dry_run = settings_data.get("dispatch_dry_run_only", True) if raw_dry_run is None else bool(raw_dry_run)
            title = params.get("title", imp.prompt[:80] if imp else "")
            body = params.get("body", imp.prompt if imp else "")
            result = dispatch(target, title, body, dry_run=dry_run, **{k: v for k, v in params.items()
                              if k not in ("improvement_id", "improvementId", "target", "dry_run", "dryRun", "title", "body")})
            result["improvement_id"] = improvement_id
            result["improvementId"] = improvement_id
            result["dry_run"] = dry_run
            result["dryRun"] = dry_run
            log = OmpAuditLog(
                project_id=project_id,
                event_type=f"dispatch.{target}",
                payload_json=_json.dumps(result),
                created_at=datetime.utcnow()
            )
            s.add(log)
            imp.status = "dispatch_preview_ready" if dry_run else "dispatched"
            s.add(imp)
            _write_memory_event(
                s,
                project_id=project_id,
                run_id=getattr(pain, "source_run_id", None),
                event_type=f"dispatch.{target}",
                source_status="preview" if dry_run else "success",
                payload=result,
                artifact_refs=[{"kind": "improvement", "id": improvement_id}],
            )
            _bump_memory_version(s)
            s.commit()
        return _ok(id_, result)

    if method == "loop.cancel":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpLoopRun, OmpRetryQueue
        run_id = params.get("run_id") or params.get("runId")
        with Session(get_engine()) as s:
            run = s.get(OmpLoopRun, run_id)
            if run:
                run.state = "cancelled"
            for entry in s.exec(select(OmpRetryQueue).where(OmpRetryQueue.run_id == run_id)).all():
                entry.status = "cancelled"
            s.commit()
        return _ok(id_, {"run_id": run_id, "state": "cancelled"})

    if method == "aspiration.list":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpAspiration
        project_id = params.get("project_id") or params.get("projectId")
        with Session(get_engine()) as s:
            asps = s.exec(select(OmpAspiration).where(OmpAspiration.project_id == project_id)).all()
        return _ok(id_, [{"id": a.id, "content": a.content, "status": a.status} for a in asps])

    if method == "aspiration.promote":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpAspiration
        asp_id = params.get("aspiration_id")
        with Session(get_engine()) as s:
            asp = s.get(OmpAspiration, asp_id)
            if not asp:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Aspiration was not found.", "Refresh aspirations and retry with an existing aspiration.")
            asp.status = "promoted"
            s.commit()
        return _ok(id_, {"id": asp_id, "status": "promoted"})

    if method == "verify.run":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session
        from ohmyproduct.db.models import OmpImprovement, OmpVerification, OmpSchemaMeta, OmpPain, OmpProject
        from ohmyproduct.reason.artifacts import VerificationStep
        from ohmyproduct.verify.runner import run_verification
        import asyncio
        import json as _json
        improvement_id = params.get("improvement_id") or params.get("improvementId")
        root, root_error = _valid_project_root(params.get("root_path") or params.get("rootPath") or params.get("path"))
        if root_error:
            root_error["id"] = id_
            return root_error
        with Session(get_engine()) as s:
            imp = s.get(OmpImprovement, improvement_id)
            if not imp:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Improvement was not found.", "Compile the current pain again, then run verification on the returned improvement_id.")
            pain = s.get(OmpPain, imp.pain_id)
            if not pain:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Improvement is detached from its source Pain.", "Recompile the strategy from a real Pain, then retry verification.")
            project = s.get(OmpProject, pain.project_id)
            if not project:
                return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project for this improvement was not found.", "Re-open the workspace and compile a fresh implementation brief before verifying.")

            resolved_root = Path(root)
            if project.root_path and Path(project.root_path).resolve() != resolved_root:
                return _err(
                    id_,
                    ERROR_CODES["INVALID_PARAMS"],
                    "Verification path does not match the improvement workspace.",
                    "Verify against the same real workspace that produced this strategy.",
                )

            scope_paths = _json_loads(imp.scope_json, []) or []
            acceptance_criteria = _json_loads(imp.acceptance_json, []) or []
            step_payloads = params.get("verification_plan") or params.get("verificationPlan") or [
                {"kind": "file_diff", "spec": {}, "timeout_s": 30},
                {"kind": "build", "spec": {}, "timeout_s": 180},
                {"kind": "test", "spec": {}, "timeout_s": 180},
            ]
            verification_plan = [
                VerificationStep(
                    kind=step["kind"],
                    spec=step.get("spec", {}),
                    timeout_s=step.get("timeout_s", step.get("timeoutS", 60)),
                )
                for step in step_payloads
            ]
            verification_result = asyncio.run(
                run_verification(
                    str(improvement_id),
                    scope_paths,
                    acceptance_criteria,
                    verification_plan,
                    resolved_root,
                    params.get("observation_url") or params.get("observationUrl"),
                    None,
                )
            )
            signals = verification_result.signals
            ver = OmpVerification(improvement_id=improvement_id,
                                  signals_json=_json.dumps(signals),
                                  result=verification_result.result)
            s.add(ver)
            s.flush()
            imp.status = "verified" if verification_result.result in ("healed", "partially_healed") else "verification_failed"
            s.add(imp)
            _write_memory_event(
                s,
                project_id=project.id,
                run_id=pain.source_run_id,
                event_type="verification.completed",
                source_status="success" if verification_result.result in ("healed", "partially_healed") else verification_result.result,
                payload={
                    "improvement_id": improvement_id,
                    "verification_id": ver.id,
                    "result": verification_result.result,
                    "scope_paths": scope_paths,
                    "signals": signals,
                    "verification_plan": [step.model_dump() for step in verification_plan],
                },
                artifact_refs=[
                    {"kind": "improvement", "id": improvement_id},
                    {"kind": "verification", "id": ver.id},
                ],
            )
            _bump_memory_version(s)
            s.commit(); s.refresh(ver)
        return _ok(id_, {"verification_id": ver.id, "verificationId": ver.id, "result": ver.result, "signals": signals})

    if method == "audit.tail":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpAuditLog
        project_id = params.get("project_id") or params.get("projectId")
        limit = params.get("limit", 50)
        with Session(get_engine()) as s:
            q = select(OmpAuditLog)
            if project_id:
                q = q.where(OmpAuditLog.project_id == project_id)
            logs = s.exec(q.order_by(OmpAuditLog.created_at.desc()).limit(limit)).all()
        return _ok(id_, [{"id": l.id, "event_type": l.event_type,
                          "created_at": l.created_at.isoformat()} for l in logs])

    if method == "retry.queue":
        from ohmyproduct.db._session import get_engine
        from sqlmodel import Session, select
        from ohmyproduct.db.models import OmpRetryQueue
        with Session(get_engine()) as s:
            entries = s.exec(select(OmpRetryQueue).where(OmpRetryQueue.status == "pending")).all()
        return _ok(id_, [{"id": e.id, "run_id": e.run_id, "agent_id": e.agent_id,
                          "failure_kind": e.failure_kind, "attempts": e.attempts} for e in entries])

    return _err(id_, ERROR_CODES["METHOD_NOT_FOUND"], f"Method not found: {method}", "Update the UI/OpenRPC caller to use a supported engine method name.")

def serve():
    # Reserve real stdout for JSON-RPC frames only; any stray print/log from
    # third-party libs (litellm, urllib3, etc.) gets routed to stderr so it
    # cannot corrupt the JSON-RPC line protocol.
    _orig_stdout = sys.stdout
    sys.stdout = sys.stderr
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except json.JSONDecodeError as e:
            resp = _err(None, -32700, f"Parse error: {e}")
        else:
            try:
                resp = _handle(req)
            except Exception as e:
                code, message, recovery = _friendly_exception(e)
                resp = _err(req.get("id"), code, message, recovery, {"exception": e.__class__.__name__})
        _orig_stdout.write(json.dumps(resp) + "\n")
        _orig_stdout.flush()


def _loop_detail(id_, params):
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session, select
    from ohmyproduct.db.models import OmpLoopRun, OmpArtifact, OmpAgentInvocation, OmpStrategy, OmpMemoryEvent

    run_id = params.get("run_id") or params.get("runId")
    if not run_id:
        return _err(id_, ERROR_CODES["INVALID_PARAMS"], "run_id is required.", "Open a run from Home or run a new product loop, then retry Details.")
    with Session(get_engine()) as s:
        run = s.get(OmpLoopRun, run_id)
        if not run:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Loop run was not found.", "Run a new product loop and retry Details from the returned run_id.")
        artifacts = s.exec(select(OmpArtifact).where(OmpArtifact.run_id == run_id)).all()
        invocations = s.exec(select(OmpAgentInvocation).where(OmpAgentInvocation.run_id == run_id)).all()
        strategies = s.exec(select(OmpStrategy).where(OmpStrategy.run_id == run_id).order_by(OmpStrategy.created_at.desc())).all()
        events = s.exec(select(OmpMemoryEvent).where(OmpMemoryEvent.run_id == run_id).order_by(OmpMemoryEvent.created_at.asc())).all()
        from ohmyproduct.db.models import OmpProject
        project = s.get(OmpProject, run.project_id)
        project_root = project.root_path if project else None

    artifact_by_stage = {a.agent_id: a for a in artifacts}
    invocation_by_stage = {i.agent_id: i for i in invocations}
    stage_order = ["observe", "desire", "pain_primary", "feedback", "strategy", "compile", "remember"]

    stages = []
    for stage in stage_order:
        artifact = artifact_by_stage.get(stage)
        invocation = invocation_by_stage.get(stage)
        payload = _json_loads(artifact.payload_json, {}) if artifact else {}
        if stage == "observe":
            status = "success" if run.snapshot_id else ("running" if run.state == "running" else "skipped")
            output_summary = f"Snapshot {run.snapshot_id}" if run.snapshot_id else "No snapshot has been persisted yet."
        elif stage == "strategy":
            status = "success" if strategies else ("running" if run.state == "running" else "skipped")
            output_summary = strategies[0].summary if strategies else "No strategy artifact is available yet."
        elif stage == "compile":
            compiled_events = [e for e in events if e.event_type == "implementation_brief.compiled"]
            status = "success" if compiled_events else "skipped"
            output_summary = "Implementation brief compiled." if compiled_events else "No implementation brief has been compiled yet."
        elif stage == "remember":
            status = "success" if events else ("blocked" if run.state == "blocked" else "skipped")
            output_summary = f"{len(events)} Product Memory event(s)." if events else "No Product Memory event has been recorded for this run."
        else:
            status = "success" if artifact else ("running" if run.state == "running" else "skipped")
            output_summary = _summarize_stage_payload(stage, payload)
        stages.append({
            "stage": stage,
            "status": status,
            "input_summary": f"{stage} input from real workspace/run context.",
            "inputSummary": f"{stage} input from real workspace/run context.",
            "output_summary": output_summary,
            "outputSummary": output_summary,
            "artifact_id": artifact.id if artifact else None,
            "artifactId": artifact.id if artifact else None,
            "artifact": payload if artifact else None,
            "evidence_refs": _json_loads(artifact.evidence_refs, []) if artifact and artifact.evidence_refs else [],
            "evidenceRefs": _json_loads(artifact.evidence_refs, []) if artifact and artifact.evidence_refs else [],
            "decision_summary": _stage_decision_summary(stage, payload, run),
            "decisionSummary": _stage_decision_summary(stage, payload, run),
            "failure_reason": None if status != "blocked" else (run.arbiter_outcome or "blocked"),
            "failureReason": None if status != "blocked" else (run.arbiter_outcome or "blocked"),
            "recovery_actions": _stage_recovery_actions(stage, status, run),
            "recoveryActions": _stage_recovery_actions(stage, status, run),
            "created_at": artifact.created_at.isoformat() if artifact and artifact.created_at else None,
            "createdAt": artifact.created_at.isoformat() if artifact and artifact.created_at else None,
            "invocation_status": invocation.status if invocation else None,
            "invocationStatus": invocation.status if invocation else None,
        })

    return _ok(id_, {
        "run": _loop_shape(run),
        "stages": stages,
        "strategies": [_strategy_payload(s, project_root) for s in strategies],
        "memory_events": [_memory_payload(e) for e in events],
        "memoryEvents": [_memory_payload(e) for e in events],
        "decision_summary": _run_decision_summary(run, strategies),
        "decisionSummary": _run_decision_summary(run, strategies),
        "evidence_chain": _collect_evidence_chain(artifacts, strategies, project_root),
        "evidenceChain": _collect_evidence_chain(artifacts, strategies, project_root),
    })


def _summarize_stage_payload(stage, payload):
    if not payload:
        return f"{stage} has no persisted artifact yet."
    if stage == "desire":
        return payload.get("product_target") or "Desire artifact persisted."
    if stage == "pain_primary":
        pain = payload.get("primary_pain") or {}
        return pain.get("title") or "Pain artifact persisted."
    if stage == "feedback":
        return f"Feedback decision: {payload.get('decision', 'unknown')}"
    return f"{stage} artifact persisted."


def _stage_decision_summary(stage, payload, run):
    if stage == "strategy":
        return "Strategy is derived from the latest Desire/Pain/Feedback run artifacts."
    if stage == "remember":
        return "Product Memory records real product run events and source metadata."
    if payload:
        return f"{stage} output was persisted from the real product run."
    if run.state == "blocked":
        return f"{stage} is unavailable because the run is blocked."
    return f"{stage} has not produced an artifact yet."


def _stage_recovery_actions(stage, status, run):
    if status != "blocked":
        return []
    if run.arbiter_outcome == "route_unavailable":
        return ["Configure an OpenAI-compatible API key.", "Run engine.doctor.", "Retry the product loop."]
    return [f"Inspect {stage} inputs and engine diagnostics.", "Retry after fixing the reported blocker."]


def _run_decision_summary(run, strategies):
    if strategies:
        return strategies[0].decision_summary or strategies[0].summary
    state = _canonical_loop_state(run)
    if state == "needs_more_evidence":
        return "The run did not produce a compile-ready strategy; Details should show missing evidence and next recovery action."
    if state == "blocked":
        return "The run is blocked; resolve the reported environment or project issue before compiling a brief."
    return f"Run is currently {state}."


def _collect_evidence_chain(artifacts, strategies, project_root=None):
    refs = []
    for artifact in artifacts:
        for ref in _json_loads(artifact.evidence_refs, []) or []:
            refs.append(ref)
        payload = _json_loads(artifact.payload_json, {}) or {}
        for ref in payload.get("evidence_refs", []) or []:
            refs.append(ref)
    for strategy in strategies:
        refs.extend(_json_loads(strategy.evidence_refs_json, []) or [])
    deduped = []
    seen = set()
    for ref in refs:
        key = (ref.get("kind"), ref.get("uri"), ref.get("hash"))
        if key in seen:
            continue
        seen.add(key)
        deduped.append(ref)
    traceable = _traceable_evidence_refs(deduped, project_root)
    return traceable or deduped


def _compile_strategy_or_task(id_, params):
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session
    from ohmyproduct.db.models import OmpProject, OmpImprovement, OmpStrategy
    from ohmyproduct.compile.compiler import DEFAULT_ACCEPTANCE_CRITERIA, DEFAULT_NON_GOALS, DEFAULT_VERIFICATION_PLAN

    strategy_id = params.get("strategy_id") or params.get("strategyId")
    pain_id = params.get("pain_id") or params.get("painId")
    agent_target = params.get("agent_target") or params.get("agentTarget") or "generic"
    locale = _ui_locale(params.get("locale") or params.get("language"))

    with Session(get_engine()) as s:
        strategy = s.get(OmpStrategy, strategy_id) if strategy_id else None
        if not strategy and pain_id:
            strategy = _ensure_strategy_from_pain(s, pain_id, locale=locale)
        if not strategy:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Strategy was not found.", "Run the product loop or select a real strategy before generating an implementation brief.")
        if not strategy.pain_id:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Strategy is not attached to a real Pain.", "Run the full product loop until it produces a real Pain, then compile the resulting strategy.")

        project = s.get(OmpProject, strategy.project_id)
        evidence_refs = _traceable_evidence_refs(_json_loads(strategy.evidence_refs_json, []) or [], project.root_path if project else None)
        if not evidence_refs:
            return _err(
                id_,
                ERROR_CODES["LOOP_BLOCKED"],
                "Strategy has no traceable real evidence.",
                "Run the product loop again after the workspace has readable evidence, or select a strategy whose evidence refs resolve to real files/runtime records.",
                {"strategy_id": strategy.id, "run_id": strategy.run_id},
            )
        scope_paths = sorted({ref.get("uri") for ref in evidence_refs if ref.get("kind") == "repo" and ref.get("uri")})
        localized_defaults = _localized_compile_defaults(locale)
        brief = _brief_text(project=project, strategy=strategy, evidence_refs=evidence_refs, scope_paths=scope_paths, locale=locale)
        imp = OmpImprovement(
            pain_id=strategy.pain_id,
            agent_target=agent_target,
            prompt=brief,
            scope_json=_json_dumps(scope_paths),
            non_goals_json=_json_dumps(localized_defaults["non_goals"]),
            acceptance_json=_json_dumps(localized_defaults["acceptance_criteria"]),
            status="draft",
        )
        s.add(imp)
        s.commit()
        s.refresh(imp)

        strategy.status = "implementation_brief_ready"
        s.add(strategy)
        _write_memory_event(
            s,
            project_id=strategy.project_id,
            run_id=strategy.run_id,
            event_type="implementation_brief.compiled",
            source_status="success",
            payload={"strategy_id": strategy.id, "improvement_id": imp.id, "title": strategy.title},
            artifact_refs=[{"kind": "strategy", "id": strategy.id}, {"kind": "improvement", "id": imp.id}],
        )
        s.commit()
        s.refresh(imp)
        s.refresh(strategy)

        imp_id = imp.id
        strategy_id_value = strategy.id
        pain_id_value = strategy.pain_id
        title_value = strategy.title
        summary_value = strategy.summary
        strategy_result = _strategy_payload(strategy, project.root_path if project else None)
        source_result = {"run_id": strategy.run_id, "strategy_id": strategy.id, "project_id": strategy.project_id}

        task = {
        "task_id": str(imp_id),
        "taskId": str(imp_id),
        "strategy_id": strategy_id_value,
        "strategyId": strategy_id_value,
        "pain_id": pain_id_value,
        "painId": pain_id_value,
        "title": title_value,
        "motivation": summary_value,
        "prompt": brief,
        "implementation_brief": brief,
        "implementationBrief": brief,
        "evidence_refs": evidence_refs,
        "evidenceRefs": evidence_refs,
        "scope_paths": scope_paths,
        "scopePaths": scope_paths,
        "non_goals": localized_defaults["non_goals"],
        "nonGoals": localized_defaults["non_goals"],
        "acceptance_criteria": localized_defaults["acceptance_criteria"],
        "acceptanceCriteria": localized_defaults["acceptance_criteria"],
        "verification_plan": DEFAULT_VERIFICATION_PLAN,
        "verificationPlan": DEFAULT_VERIFICATION_PLAN,
        "agent_target": agent_target,
        "agentTarget": agent_target,
        "source": source_result,
        "lifecycle_state": "ready_to_dispatch",
        "lifecycleState": "ready_to_dispatch",
    }
    return _ok(id_, {"improvement_id": imp_id, "improvementId": imp_id, "strategy": strategy_result, "task": task, "implementation_brief": brief, "implementationBrief": brief})

def _ensure_strategy_from_pain(session, pain_id, locale="en"):
    zh = _ui_locale(locale) == "zh"
    from sqlmodel import select
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence, OmpProject, OmpStrategy

    pain = session.get(OmpPain, pain_id)
    if not pain:
        return None
    existing = session.exec(select(OmpStrategy).where(OmpStrategy.pain_id == pain_id).order_by(OmpStrategy.created_at.desc())).first()
    if existing:
        return existing
    project = session.get(OmpProject, pain.project_id)
    evidence = session.exec(select(OmpPainEvidence).where(OmpPainEvidence.pain_id == pain_id)).all()
    raw_refs = [{"kind": e.kind, "uri": e.uri, "hash": e.hash} for e in evidence]
    evidence_refs = _traceable_evidence_refs(raw_refs, project.root_path if project else None)
    if not evidence_refs:
        return None
    strategy = OmpStrategy(
        project_id=pain.project_id,
        run_id=pain.source_run_id,
        pain_id=pain.id,
        title=f"{'解决：' if zh else 'Resolve: '}{pain.title}",
        summary=pain.description,
        priority=1,
        status="ready_to_compile",
        evidence_refs_json=_json_dumps(evidence_refs),
        decision_summary="根据当前真实问题生成这条策略，便于继续整理成交接说明。" if zh else "Strategy generated from the current real Pain so it can be compiled into an implementation brief.",
        tradeoffs_json=_json_dumps(["在解决当前阻碍时保持产品范围稳定。"] if zh else ["Preserve product scope while resolving the cited blocker."]),
    )
    session.add(strategy)
    session.commit()
    session.refresh(strategy)
    _write_memory_event(
        session,
        project_id=pain.project_id,
        run_id=pain.source_run_id,
        event_type="strategy.created",
        source_status="success",
        payload={"strategy_id": strategy.id, "pain_id": pain.id, "title": strategy.title},
        artifact_refs=[{"kind": "pain", "id": pain.id}, {"kind": "strategy", "id": strategy.id}],
    )
    session.commit()
    return strategy


def _project_autoinit(id_, params):
    import asyncio, json as _json
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session, select
    from ohmyproduct.db.models import OmpProject, OmpLoopRun, OmpSnapshot, OmpArtifact, OmpAspiration, OmpSchemaMeta
    from ohmyproduct.ingest.scanner import scan
    from ohmyproduct.ingest.snapshot import build as build_snapshot
    from ohmyproduct.ingest.summarizer import summarize_with_cache, pick_key_files
    from ohmyproduct.memory.store import MemoryStore
    from ohmyproduct.reason.agents import run_desire
    from ohmyproduct.reason.artifacts import DesireArtifact

    def _shape(desire, run_id, snapshot_id, cached=False):
        return {
            "project_id": project_id,
            "projectId": project_id,
            "run_id": run_id,
            "runId": run_id,
            "snapshot_id": snapshot_id,
            "snapshotId": snapshot_id,
            "cached": cached,
            "product_target": desire.product_target,
            "productTarget": desire.product_target,
            "missing_caps": [c.model_dump() for c in desire.missing_caps],
            "missingCaps": [c.model_dump() for c in desire.missing_caps],
            "candidate_needs": [n.model_dump() for n in desire.candidate_needs],
            "candidateNeeds": [n.model_dump() for n in desire.candidate_needs],
            "aspirational_needs": [n.model_dump() for n in desire.aspirational_needs],
            "aspirationalNeeds": [n.model_dump() for n in desire.aspirational_needs],
        }

    project_id = params.get("project_id") or params.get("projectId")
    locale = _ui_locale(params.get("locale") or params.get("language"))
    root, root_error = _valid_project_root(params.get("root_path") or params.get("rootPath") or params.get("path"))
    if root_error:
        root_error["id"] = id_
        return root_error
    if not project_id:
        with Session(get_engine()) as s:
            proj = s.exec(select(OmpProject).where(OmpProject.root_path == root)).first()
            project_id = proj.id if proj else None
    if not project_id:
        return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project is not open yet.", "Open the workspace first, then retry automatic initialization.")
    with Session(get_engine()) as s:
        project = s.get(OmpProject, project_id)
    if not project:
        return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project was not found.", "Open the workspace again, then retry automatic initialization.")
    if project.root_path != root:
        return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project path does not match the opened workspace.", "Open the intended workspace again before retrying automatic initialization.")
    if not _has_llm_key():
        return _err(
            id_,
            ERROR_CODES["OPENAI_KEY_MISSING"],
            "Agent initialization needs an OpenAI-compatible API key.",
            "Set OMP_LLM_API_KEY or OMP_OPENAI_API_KEY, then retry automatic initialization.",
        )

    with Session(get_engine()) as s:
        entries, tree_hash = scan(root)
        cached_run = s.exec(
            select(OmpLoopRun)
            .where(
                OmpLoopRun.project_id == project_id,
                OmpLoopRun.state == "success",
                OmpLoopRun.arbiter_outcome == "autoinit",
            )
            .order_by(OmpLoopRun.id.desc())
        ).first()
        if cached_run and cached_run.snapshot_id:
            cached_snapshot = s.get(OmpSnapshot, cached_run.snapshot_id)
            cached_artifact = s.exec(
                select(OmpArtifact).where(
                    OmpArtifact.run_id == cached_run.id,
                    OmpArtifact.agent_id == "autoinit.desire",
                )
            ).first()
            if cached_snapshot and cached_snapshot.file_tree_hash == tree_hash and cached_artifact:
                cached_payload = _json_loads(cached_artifact.payload_json, {}) or {}
                cached_locale = _ui_locale(cached_payload.get("ui_locale"))
                if cached_locale == locale:
                    desire = DesireArtifact.model_validate(cached_payload)
                    return _ok(id_, _shape(desire, cached_run.id, cached_snapshot.id, cached=True))
        snap = OmpSnapshot(project_id=project_id, file_tree_hash=tree_hash, mode="autoinit",
                           stats_json=_json.dumps({"file_count": len(entries)}))
        s.add(snap); s.commit(); s.refresh(snap)
        snapshot_id = snap.id
        mv_row = s.get(OmpSchemaMeta, "memory_version")
        memory_version = mv_row.value if mv_row else "0"
        run = OmpLoopRun(
            project_id=project_id,
            snapshot_id=snap.id,
            memory_version=memory_version,
            state="running",
            arbiter_outcome="autoinit",
        )
        s.add(run); s.commit(); s.refresh(run)
        run_id = run.id
        summaries: dict[str, str] = {}
        key_entries = pick_key_files(entries, max_files=12)

        def _sync_invoke(role, messages):
            from ohmyproduct.llm.client import invoke as _llm_invoke_async
            return asyncio.run(_llm_invoke_async(role=role, messages=messages))

        for entry in key_entries:
            try:
                summary, _hash = summarize_with_cache(entry, root, snap.id, s, llm_invoke=_sync_invoke)
                summaries[entry.path] = summary
            except Exception:
                continue
        s.commit()

    try:
        snapshot = build_snapshot(project_id, root, entries, tree_hash, mode="autoinit", summaries=summaries)
        desire = asyncio.run(run_desire(str(project_id), snapshot, MemoryStore(project_id=project_id), locale=locale))
    except Exception as exc:
        with Session(get_engine()) as s:
            run_row = s.get(OmpLoopRun, run_id)
            if run_row:
                run_row.state = "blocked"
                s.commit()
        _code, message, recovery = _friendly_exception(exc)
        return _err(
            id_,
            ERROR_CODES["LOOP_BLOCKED"],
            "Agent initialization is blocked before project understanding is complete.",
            recovery,
            {"cause": message, "run_id": run_id},
        )

    with Session(get_engine()) as s:
        desire_payload = desire.model_dump(mode="json")
        desire_payload["ui_locale"] = locale
        art = OmpArtifact(run_id=run_id, agent_id="autoinit.desire", payload_json=_json_dumps(desire_payload))
        s.add(art)
        project = s.get(OmpProject, project_id)
        if project and not project.goal:
            project.goal = desire.product_target
        for asp in desire.aspirational_needs:
            s.add(OmpAspiration(project_id=project_id, run_id=run_id, content=asp.title, born_snapshot_id=snapshot_id))
        _bump_memory_version(s)
        run_row = s.get(OmpLoopRun, run_id)
        if run_row:
            run_row.state = "success"
        s.commit()

    return _ok(id_, _shape(desire, run_id, snapshot_id))


def _project_background_trigger(id_, params):
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session, select
    from ohmyproduct.db.models import OmpLoopRun, OmpProject, OmpSnapshot
    from ohmyproduct.ingest.scanner import scan

    project_id = params.get("project_id") or params.get("projectId")
    trigger = str(params.get("trigger") or "project_open").strip().lower()
    locale = _ui_locale(params.get("locale") or params.get("language"))
    root, root_error = _valid_project_root(params.get("root_path") or params.get("rootPath") or params.get("path"))
    if root_error:
        root_error["id"] = id_
        return root_error

    with Session(get_engine()) as s:
        project = s.get(OmpProject, project_id) if project_id else s.exec(select(OmpProject).where(OmpProject.root_path == root)).first()
        if not project:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project was not found.", "Open the workspace first, then retry the background trigger.")
        if project.root_path != root:
            return _err(id_, ERROR_CODES["INVALID_PARAMS"], "Project path does not match the opened workspace.", "Open the intended workspace again before retrying the background trigger.")

        settings_data = _read_project_settings(s, project.id)
        latest_run = s.exec(
            select(OmpLoopRun)
            .where(OmpLoopRun.project_id == project.id)
            .order_by(OmpLoopRun.created_at.desc(), OmpLoopRun.id.desc())
        ).first()
        active_run = s.exec(
            select(OmpLoopRun)
            .where(OmpLoopRun.project_id == project.id)
            .where(OmpLoopRun.state == "running")
            .order_by(OmpLoopRun.created_at.desc(), OmpLoopRun.id.desc())
        ).first()
        latest_snapshot = s.exec(
            select(OmpSnapshot)
            .where(OmpSnapshot.project_id == project.id)
            .order_by(OmpSnapshot.taken_at.desc(), OmpSnapshot.id.desc())
        ).first()

        entries, tree_hash = scan(root)
        repo_changed = latest_snapshot is None or latest_snapshot.file_tree_hash != tree_hash
        changed_paths = _recent_changed_paths(entries, latest_snapshot.taken_at if latest_snapshot else None)
        interval_minutes = _coerce_int(
            settings_data.get("scheduled_scan_interval_minutes"),
            60,
            minimum=5,
            maximum=24 * 60,
        )
        now = datetime.utcnow()
        scheduled_due = latest_run is None or latest_run.created_at <= (now - timedelta(minutes=interval_minutes))
        reminders = _background_trigger_reminders(s, project.id, stale_after_minutes=interval_minutes)
        follow_up_due = bool(reminders["follow_up_improvement_ids"] or reminders["stale_pain_ids"])
        trigger_enabled = _project_trigger_enabled(settings_data, trigger)
        blocked_path_match = _matches_blocked_auto_run_paths(settings_data, changed_paths)
        trigger_metadata = {
            "trigger": trigger,
            "project_id": project.id,
            "projectId": project.id,
            "repo_changed": repo_changed,
            "repoChanged": repo_changed,
            "scheduled_due": scheduled_due,
            "scheduledDue": scheduled_due,
            "follow_up_due": follow_up_due,
            "followUpDue": follow_up_due,
            "changed_paths": changed_paths,
            "changedPaths": changed_paths,
            "tree_hash": tree_hash,
            "treeHash": tree_hash,
            "previous_tree_hash": latest_snapshot.file_tree_hash if latest_snapshot else None,
            "previousTreeHash": latest_snapshot.file_tree_hash if latest_snapshot else None,
            "blocked_path_match": blocked_path_match,
            "blockedPathMatch": blocked_path_match,
            "scheduled_scan_interval_minutes": interval_minutes,
            "scheduledScanIntervalMinutes": interval_minutes,
            "reminders": reminders,
        }

        if active_run:
            return _ok(id_, {
                "trigger": trigger,
                "started": False,
                "reason": "already_running",
                "run": _loop_shape(active_run, reason="already_running"),
                "metadata": trigger_metadata,
            })
        if not trigger_enabled:
            return _ok(id_, {
                "trigger": trigger,
                "started": False,
                "reason": "policy_disabled",
                "run": None,
                "metadata": trigger_metadata,
            })
        if blocked_path_match:
            return _ok(id_, {
                "trigger": trigger,
                "started": False,
                "reason": "blocked_path_match",
                "run": None,
                "metadata": trigger_metadata,
            })

        should_start = False
        if trigger == "project_open":
            should_start = latest_run is None or repo_changed or follow_up_due
        elif trigger == "scheduled":
            should_start = scheduled_due and (latest_run is None or repo_changed or follow_up_due)
        elif trigger == "repo_change":
            should_start = repo_changed
        elif trigger == "follow_up":
            should_start = follow_up_due

        if not should_start:
            reason = {
                "project_open": "no_new_signal",
                "scheduled": "scheduled_not_due",
                "repo_change": "no_repo_change",
                "follow_up": "no_follow_up_due",
            }.get(trigger, "policy_skipped")
            return _ok(id_, {
                "trigger": trigger,
                "started": False,
                "reason": reason,
                "run": None,
                "metadata": trigger_metadata,
            })

    loop_resp = _loop_run(id_, {
        "projectId": project.id,
        "rootPath": root,
        "locale": locale,
        "trigger": trigger,
        "triggerMetadata": trigger_metadata,
    })
    if "error" in loop_resp:
        return loop_resp
    return _ok(id_, {
        "trigger": trigger,
        "started": True,
        "reason": "started",
        "run": loop_resp["result"],
        "metadata": trigger_metadata,
    })


def _loop_run(id_, params):
    import threading
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session
    from ohmyproduct.db.models import OmpLoopRun, OmpSchemaMeta

    project_id = params.get("project_id") or params.get("projectId")
    locale = _ui_locale(params.get("locale") or params.get("language"))
    trigger = str(params.get("trigger") or "manual").strip().lower()
    trigger_metadata = params.get("trigger_metadata", params.get("triggerMetadata")) or {}
    root, root_error = _valid_project_root(params.get("root_path") or params.get("rootPath") or params.get("path"))
    if root_error:
        root_error["id"] = id_
        return root_error
    if not _has_llm_key():
        with Session(get_engine()) as s:
            blocked = OmpLoopRun(project_id=project_id, memory_version="0", state="blocked", arbiter_outcome="route_unavailable")
            s.add(blocked); s.commit(); s.refresh(blocked)
            if project_id:
                _write_memory_event(
                    s,
                    project_id=project_id,
                    run_id=blocked.id,
                    event_type="loop.blocked",
                    source_status="blocked",
                    payload={"reason": "missing_llm_api_key", "recovery": "Set OMP_LLM_API_KEY or OMP_OPENAI_API_KEY, then retry Run loop."},
                )
                s.commit()
            blocked_shape = _loop_shape(blocked, reason="missing_llm_api_key")
        return _err(
            id_,
            ERROR_CODES["OPENAI_KEY_MISSING"],
            "OpenAI-compatible API key is required before running the reasoning loop.",
            "Set OMP_LLM_API_KEY or OMP_OPENAI_API_KEY, then retry Run loop.",
            {"loop": blocked_shape},
        )

    with Session(get_engine()) as s:
        mv_row = s.get(OmpSchemaMeta, "memory_version")
        memory_version = mv_row.value if mv_row else "0"
        run = OmpLoopRun(project_id=project_id, memory_version=memory_version, state="running", arbiter_outcome="queued")
        s.add(run); s.commit(); s.refresh(run)
        _write_memory_event(
            s,
            project_id=project_id,
            run_id=run.id,
            event_type="loop.started",
            source_status="running",
            payload={
                "root_path": root,
                "memory_version": memory_version,
                "trigger": trigger,
                "trigger_metadata": trigger_metadata,
                "triggerMetadata": trigger_metadata,
            },
        )
        s.commit()
        result = _loop_shape(run, reason=f"started:{trigger}" if trigger and trigger != "manual" else "started")
        run_id = run.id

    thread = threading.Thread(target=_loop_run_worker, args=(run_id, project_id, root, locale), daemon=True)
    thread.start()
    return _ok(id_, result)


def _loop_is_cancelled(run_id: int) -> bool:
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session
    from ohmyproduct.db.models import OmpLoopRun

    with Session(get_engine()) as s:
        run = s.get(OmpLoopRun, run_id)
        return run is None or run.state == "cancelled"


def _loop_run_worker(run_id: int, project_id: int, root: str, locale: str = "en"):
    import asyncio, hashlib, json as _json
    from ohmyproduct.db._session import get_engine
    from sqlmodel import Session
    from ohmyproduct.db.models import (
        OmpLoopRun, OmpSnapshot, OmpPain, OmpPainEvidence, OmpStrategy,
        OmpArtifact, OmpAgentInvocation, OmpAspiration, OmpSchemaMeta,
    )
    from ohmyproduct.ingest.scanner import scan
    from ohmyproduct.ingest.snapshot import build as build_snapshot
    from ohmyproduct.ingest.summarizer import summarize_with_cache, pick_key_files
    from ohmyproduct.llm.client import invoke as _llm_invoke_async
    from ohmyproduct.memory.store import MemoryStore
    from ohmyproduct.reason.agents import run_desire, run_pain, run_feedback
    from ohmyproduct.reason.arbiter import decide

    def _ihash(*parts):
        return hashlib.sha256(_json.dumps(parts, default=str).encode()).hexdigest()

    def _stop_if_cancelled() -> bool:
        return _loop_is_cancelled(run_id)

    snap_id = None
    try:
        if _stop_if_cancelled():
            return

        with Session(get_engine()) as s:
            entries, tree_hash = scan(root)
            snap = OmpSnapshot(project_id=project_id, file_tree_hash=tree_hash, mode="full",
                               stats_json=_json.dumps({"file_count": len(entries)}))
            s.add(snap); s.commit(); s.refresh(snap)
            snap_id = snap.id
            mv_row = s.get(OmpSchemaMeta, "memory_version")
            memory_version = mv_row.value if mv_row else "0"
            run = s.get(OmpLoopRun, run_id)
            if not run or run.state == "cancelled":
                return
            run.snapshot_id = snap_id
            run.memory_version = memory_version
            run.arbiter_outcome = None
            s.add(run)
            _write_memory_event(
                s,
                project_id=project_id,
                run_id=run_id,
                event_type="snapshot.created",
                source_status="success",
                payload={"snapshot_id": snap_id, "file_count": len(entries), "tree_hash": tree_hash},
                artifact_refs=[{"kind": "snapshot", "id": snap_id}],
            )
            s.commit()

            summaries: dict[str, str] = {}
            key_entries = pick_key_files(entries, max_files=30)

            def _sync_invoke(role, messages):
                return asyncio.run(_llm_invoke_async(role=role, messages=messages))

            for entry in key_entries:
                if _stop_if_cancelled():
                    return
                try:
                    summary, _hash = summarize_with_cache(entry, root, snap_id, s, llm_invoke=_sync_invoke)
                    summaries[entry.path] = summary
                except Exception:
                    continue
            s.commit()

        if _stop_if_cancelled():
            return
        snapshot = build_snapshot(project_id, root, entries, tree_hash, summaries=summaries)
        mem = MemoryStore(project_id=project_id)

        desire = asyncio.run(run_desire(str(project_id), snapshot, mem, locale=locale))
        if _stop_if_cancelled():
            return
        with Session(get_engine()) as s:
            art = OmpArtifact(run_id=run_id, agent_id="desire", payload_json=desire.model_dump_json())
            s.add(art); s.commit(); s.refresh(art)
            s.add(OmpAgentInvocation(run_id=run_id, agent_id="desire", model_id="gpt-4o",
                                     provider="openai", input_hash=_ihash("desire", project_id),
                                     output_artifact_id=art.id,
                                     requested_scopes="goal_history,snapshot_files", status="ok"))
            _write_memory_event(
                s, project_id=project_id, run_id=run_id, event_type="stage.completed", source_status="success",
                payload={"stage": "desire", "product_target": desire.product_target, "missing_caps": [c.model_dump() for c in desire.missing_caps]},
                artifact_refs=[{"kind": "artifact", "id": art.id, "stage": "desire"}],
            )
            s.commit()

        pain_primary = asyncio.run(run_pain(str(project_id), desire, snapshot, mem, locale=locale))
        if _stop_if_cancelled():
            return
        with Session(get_engine()) as s:
            art = OmpArtifact(run_id=run_id, agent_id="pain_primary",
                              payload_json=pain_primary.model_dump_json(),
                              evidence_refs=_json.dumps([r.model_dump() for r in pain_primary.evidence_refs]))
            s.add(art); s.commit(); s.refresh(art)
            s.add(OmpAgentInvocation(run_id=run_id, agent_id="pain_primary", model_id="gpt-4o-mini",
                                     provider="openai",
                                     input_hash=_ihash("pain", project_id, desire.model_dump_json()),
                                     output_artifact_id=art.id,
                                     requested_scopes="pain_history,snapshot_files", status="ok"))
            _write_memory_event(
                s, project_id=project_id, run_id=run_id, event_type="stage.completed", source_status="success",
                payload={"stage": "pain_primary", "title": pain_primary.primary_pain.title, "confidence": pain_primary.confidence},
                artifact_refs=[{"kind": "artifact", "id": art.id, "stage": "pain_primary"}],
            )
            s.commit()

        feedback = asyncio.run(run_feedback(str(project_id), pain_primary, mem, locale=locale))
        if _stop_if_cancelled():
            return
        with Session(get_engine()) as s:
            art = OmpArtifact(run_id=run_id, agent_id="feedback", payload_json=feedback.model_dump_json())
            s.add(art); s.commit(); s.refresh(art)
            s.add(OmpAgentInvocation(run_id=run_id, agent_id="feedback", model_id="gpt-4o-mini",
                                     provider="openai",
                                     input_hash=_ihash("feedback", project_id, pain_primary.model_dump_json()),
                                     output_artifact_id=art.id,
                                     requested_scopes="pain_history,outcome_history,owner_feedback", status="ok"))
            _write_memory_event(
                s, project_id=project_id, run_id=run_id, event_type="stage.completed", source_status="success",
                payload={"stage": "feedback", "decision": feedback.decision, "calibrated_priority": feedback.calibrated_priority},
                artifact_refs=[{"kind": "artifact", "id": art.id, "stage": "feedback"}],
            )
            s.commit()

        decision = decide(desire, pain_primary, feedback, None, {}, 0)
        if _stop_if_cancelled():
            return

        final_pain_id = None
        if decision.outcome == "final_pain" and decision.final_pain:
            fp = decision.final_pain
            with Session(get_engine()) as s:
                run_row = s.get(OmpLoopRun, run_id)
                if not run_row or run_row.state == "cancelled":
                    return
                pain_row = OmpPain(project_id=project_id, source_run_id=run_id,
                                   title=fp.title, description=fp.description,
                                   status="open", confidence=fp.confidence_eff,
                                   flags_json=_json.dumps(decision.flags))
                s.add(pain_row); s.commit(); s.refresh(pain_row)
                for ref in fp.evidence_refs:
                    s.add(OmpPainEvidence(pain_id=pain_row.id, kind=ref.kind, uri=ref.uri, hash=ref.hash))
                for asp in desire.aspirational_needs:
                    s.add(OmpAspiration(project_id=project_id, run_id=run_id,
                                        content=asp.title, born_snapshot_id=snap_id))
                _bump_memory_version(s)
                evidence_refs = [ref.model_dump() for ref in fp.evidence_refs]
                strategy = OmpStrategy(
                    project_id=project_id,
                    run_id=run_id,
                    pain_id=pain_row.id,
                    title=f"{'解决：' if locale == 'zh' else 'Resolve: '}{fp.title}",
                    summary=fp.description,
                    priority=max(1, min(5, int(getattr(feedback, "calibrated_priority", 1) or 1))),
                    status="ready_to_compile",
                    evidence_refs_json=_json.dumps(evidence_refs),
                    decision_summary="这条策略来自已完成的 Desire / Pain / Feedback 真实运行，并且已经绑定到持久化的问题记录上。" if locale == "zh" else "Strategy created from the completed Desire/Pain/Feedback run and attached to the real persisted Pain.",
                    tradeoffs_json=_json.dumps(["以引用到的仓库证据作为修改边界。", "除非证据表明会阻塞当前策略，否则不要改动无关产品行为。"] if locale == "zh" else ["Use cited repository evidence as the edit boundary.", "Preserve unrelated product behavior unless evidence shows it blocks the selected strategy."]),
                )
                s.add(strategy); s.commit(); s.refresh(strategy)
                strat_art = OmpArtifact(
                    run_id=run_id,
                    agent_id="strategy",
                    payload_json=_json_dumps(_strategy_payload(strategy)),
                    evidence_refs=_json.dumps(evidence_refs),
                )
                s.add(strat_art)
                _write_memory_event(
                    s, project_id=project_id, run_id=run_id, event_type="pain.persisted", source_status="success",
                    payload={"pain_id": pain_row.id, "title": pain_row.title, "confidence": pain_row.confidence},
                    artifact_refs=[{"kind": "pain", "id": pain_row.id}],
                )
                _write_memory_event(
                    s, project_id=project_id, run_id=run_id, event_type="strategy.created", source_status="success",
                    payload={"strategy_id": strategy.id, "pain_id": pain_row.id, "title": strategy.title, "priority": strategy.priority},
                    artifact_refs=[{"kind": "pain", "id": pain_row.id}, {"kind": "strategy", "id": strategy.id}],
                )
                s.commit()
                final_pain_id = pain_row.id

        if final_pain_id is None:
            # The product must always surface at least one strategy after a completed pass.
            # When the arbiter does not promote a final pain, persist the primary pain as a
            # reviewable strategy and leave rejected candidates available through proposal.list.
            pp = pain_primary.primary_pain
            evidence_refs = [ref.model_dump() for ref in pain_primary.evidence_refs]
            with Session(get_engine()) as s:
                run_row = s.get(OmpLoopRun, run_id)
                if not run_row or run_row.state == "cancelled":
                    return
                pain_row = OmpPain(
                    project_id=project_id,
                    source_run_id=run_id,
                    title=pp.title,
                    description=pp.description,
                    status="open",
                    confidence=pain_primary.confidence,
                    flags_json=_json.dumps([*(decision.flags or []), "strategy_required_fallback"]),
                )
                s.add(pain_row); s.commit(); s.refresh(pain_row)
                for ref in pain_primary.evidence_refs:
                    s.add(OmpPainEvidence(pain_id=pain_row.id, kind=ref.kind, uri=ref.uri, hash=ref.hash))
                for asp in desire.aspirational_needs:
                    s.add(OmpAspiration(project_id=project_id, run_id=run_id,
                                        content=asp.title, born_snapshot_id=snap_id))
                _bump_memory_version(s)
                strategy = OmpStrategy(
                    project_id=project_id,
                    run_id=run_id,
                    pain_id=pain_row.id,
                    title=f"{'解决：' if locale == 'zh' else 'Resolve: '}{pp.title}",
                    summary=pp.description,
                    priority=max(1, min(5, int(getattr(feedback, "calibrated_priority", 1) or 1))),
                    status="ready_to_compile",
                    evidence_refs_json=_json.dumps(evidence_refs),
                    decision_summary="因为产品必须始终给出一条可执行策略，所以这里直接采用主问题生成策略；未选中的提议仍可单独查看。" if locale == "zh" else "Strategy created from the primary Pain because the product must always provide an actionable strategy; non-selected proposals remain reviewable separately.",
                    tradeoffs_json=_json.dumps(["把它视为当前选定的可执行路径。", "改变方向前，先去提议复盘窗口查看未选中的方案。"] if locale == "zh" else ["Treat this as the selected actionable path.", "Review non-selected proposals in the proposal review window before changing course."]),
                )
                s.add(strategy); s.commit(); s.refresh(strategy)
                s.add(OmpArtifact(
                    run_id=run_id,
                    agent_id="strategy",
                    payload_json=_json_dumps(_strategy_payload(strategy)),
                    evidence_refs=_json.dumps(evidence_refs),
                ))
                _write_memory_event(
                    s, project_id=project_id, run_id=run_id, event_type="pain.persisted", source_status="success",
                    payload={"pain_id": pain_row.id, "title": pain_row.title, "confidence": pain_row.confidence, "fallback": True},
                    artifact_refs=[{"kind": "pain", "id": pain_row.id}],
                )
                _write_memory_event(
                    s, project_id=project_id, run_id=run_id, event_type="strategy.created", source_status="success",
                    payload={"strategy_id": strategy.id, "pain_id": pain_row.id, "title": strategy.title, "fallback": True},
                    artifact_refs=[{"kind": "pain", "id": pain_row.id}, {"kind": "strategy", "id": strategy.id}],
                )
                s.commit()
                final_pain_id = pain_row.id

        final_state = "success" if final_pain_id is not None else decision.outcome
        with Session(get_engine()) as s:
            run_row = s.get(OmpLoopRun, run_id)
            if run_row and run_row.state != "cancelled":
                run_row.state = final_state
                run_row.arbiter_outcome = decision.outcome
                run_row.final_pain_id = final_pain_id
                event_type = "loop.completed" if final_state == "success" else "loop.needs_more_evidence"
                _write_memory_event(
                    s, project_id=project_id, run_id=run_id, event_type=event_type, source_status=final_state,
                    payload={"outcome": decision.outcome, "final_pain_id": final_pain_id, "flags": decision.flags, "trace": decision.trace, "next_round_directive": decision.next_round_directive},
                )
                s.commit()

    except Exception as e:
        with Session(get_engine()) as s:
            run_row = s.get(OmpLoopRun, run_id)
            if run_row and run_row.state != "cancelled":
                run_row.state = "blocked"
                run_row.arbiter_outcome = "blocked"
                _write_memory_event(
                    s, project_id=project_id, run_id=run_id, event_type="loop.blocked", source_status="blocked",
                    payload={"reason": str(e) or e.__class__.__name__},
                )
                s.commit()
        code, message, recovery = _friendly_exception(e)
        print(_json.dumps({"event": "loop.worker.blocked", "run_id": run_id, "code": code, "message": message, "recovery": recovery}), file=sys.stderr)


def _disk_free_mb():
    import shutil
    try:
        return round(shutil.disk_usage("/").free / 1024 / 1024, 1)
    except Exception:
        return -1.0

