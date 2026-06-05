import tempfile
import json
import os
import subprocess
import sys
from pathlib import Path

from ohmyproduct.ipc import _handle


def _call(method, params=None):
    return _handle({"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})


def test_engine_ping_contract():
    resp = _call("engine.ping")
    assert "error" not in resp
    assert resp["result"]["ok"] is True
    assert resp["result"]["version"]


def test_project_open_list_and_pain_list_contract(db_session):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# test product", encoding="utf-8")

        opened = _call("project.open", {"path": str(root), "goal": "test goal"})
        assert "error" not in opened
        project_id = opened["result"]["projectId"]
        assert project_id == opened["result"]["id"]
        assert opened["result"]["root_path"] == str(root)

        listed = _call("project.list")
        assert "error" not in listed
        assert any(p["id"] == project_id for p in listed["result"])

        pains = _call("pain.list", {"projectId": project_id})
        assert "error" not in pains
        assert pains["result"] == []


def test_project_list_marks_invalid_saved_paths(db_session):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# test product", encoding="utf-8")

        opened = _call("project.open", {"path": str(root), "goal": "test goal"})
        assert "error" not in opened
        project_id = opened["result"]["projectId"]

    listed = _call("project.list")
    assert "error" not in listed
    project = next(p for p in listed["result"] if p["projectId"] == project_id)
    assert project["pathValid"] is False
    assert project["pathStatus"] == "missing"
    assert "does not exist" in project["invalidReason"]


def test_project_remove_clears_invalid_saved_project_and_related_data(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpLoopRun, OmpMemoryEvent, OmpProject
    from sqlmodel import Session, select

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# stale project", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "cleanup me"})
        assert "error" not in opened
        project_id = opened["result"]["projectId"]
        _call("project.settings.update", {"projectId": project_id, "autoInitOnOpen": False})

        with Session(get_engine()) as s:
            s.add(OmpLoopRun(project_id=project_id, state="success"))
            s.add(OmpMemoryEvent(project_id=project_id, event_type="test.event", source_status="success", payload_json=json.dumps({"ok": True})))
            s.commit()

    listed_before = _call("project.list")
    project = next(p for p in listed_before["result"] if p["projectId"] == project_id)
    assert project["pathValid"] is False

    removed = _call("project.remove", {"projectId": project_id})
    assert "error" not in removed
    assert removed["result"]["ok"] is True
    assert removed["result"]["removed"]["projectId"] == project_id

    listed_after = _call("project.list")
    assert all(p["projectId"] != project_id for p in listed_after["result"])

    with Session(get_engine()) as s:
      assert s.get(OmpProject, project_id) is None
      assert s.exec(select(OmpLoopRun).where(OmpLoopRun.project_id == project_id)).first() is None
      assert s.exec(select(OmpMemoryEvent).where(OmpMemoryEvent.project_id == project_id)).first() is None


def test_project_open_invalid_path_has_recovery():
    resp = _call("project.open", {"path": "Z:/definitely/not/a/real/path", "goal": "x"})
    assert resp["error"]["code"] == -32042
    assert resp["error"]["data"]["recovery"]


def test_project_open_can_apply_owner_goal_correction_to_existing_project(db_session):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# correction target", encoding="utf-8")

        opened = _call("project.open", {"path": str(root)})
        assert "error" not in opened
        assert opened["result"]["goal"] is None

        corrected = _call("project.open", {"path": str(root), "goal": "Owner corrected target"})
        assert "error" not in corrected
        assert corrected["result"]["projectId"] == opened["result"]["projectId"]
        assert corrected["result"]["goal"] == "Owner corrected target"


def test_project_settings_defaults_roundtrip_and_isolation(db_session):
    with tempfile.TemporaryDirectory() as tmp1, tempfile.TemporaryDirectory() as tmp2:
        root1 = Path(tmp1)
        root2 = Path(tmp2)
        (root1 / "README.md").write_text("# project one", encoding="utf-8")
        (root2 / "README.md").write_text("# project two", encoding="utf-8")

        opened1 = _call("project.open", {"path": str(root1), "goal": "project one"})
        opened2 = _call("project.open", {"path": str(root2), "goal": "project two"})
        assert "error" not in opened1
        assert "error" not in opened2

        project1 = opened1["result"]["projectId"]
        project2 = opened2["result"]["projectId"]

        defaults = opened1["result"]["projectSettings"]
        assert defaults["autoInitOnOpen"] is True
        assert defaults["followUpReminders"] is True
        assert defaults["dispatchDryRunOnly"] is True
        assert defaults["scheduledScanEnabled"] is False
        assert defaults["scheduledScanIntervalMinutes"] == 60
        assert defaults["repoChangeTrigger"] is True
        assert defaults["blockedAutoRunPaths"] == []

        read_defaults = _call("project.settings", {"projectId": project1})
        assert "error" not in read_defaults
        assert read_defaults["result"]["autoInitOnOpen"] is True
        assert read_defaults["result"]["followUpReminders"] is True
        assert read_defaults["result"]["dispatchDryRunOnly"] is True
        assert read_defaults["result"]["scheduledScanEnabled"] is False
        assert read_defaults["result"]["scheduledScanIntervalMinutes"] == 60
        assert read_defaults["result"]["repoChangeTrigger"] is True
        assert read_defaults["result"]["blockedAutoRunPaths"] == []

        updated = _call(
            "project.settings.update",
            {
                "projectId": project1,
                "autoInitOnOpen": False,
                "followUpReminders": False,
                "dispatchDryRunOnly": True,
                "scheduledScanEnabled": True,
                "scheduledScanIntervalMinutes": 30,
                "repoChangeTrigger": False,
                "blockedAutoRunPaths": ["docs", "src/generated"],
            },
        )
        assert "error" not in updated
        assert updated["result"]["autoInitOnOpen"] is False
        assert updated["result"]["followUpReminders"] is False
        assert updated["result"]["dispatchDryRunOnly"] is True
        assert updated["result"]["scheduledScanEnabled"] is True
        assert updated["result"]["scheduledScanIntervalMinutes"] == 30
        assert updated["result"]["repoChangeTrigger"] is False
        assert updated["result"]["blockedAutoRunPaths"] == ["docs", "src/generated"]

        reread = _call("project.settings", {"projectId": project1})
        assert "error" not in reread
        assert reread["result"]["autoInitOnOpen"] is False
        assert reread["result"]["followUpReminders"] is False
        assert reread["result"]["scheduledScanEnabled"] is True
        assert reread["result"]["scheduledScanIntervalMinutes"] == 30
        assert reread["result"]["repoChangeTrigger"] is False
        assert reread["result"]["blockedAutoRunPaths"] == ["docs", "src/generated"]

        second_project = _call("project.settings", {"projectId": project2})
        assert "error" not in second_project
        assert second_project["result"]["autoInitOnOpen"] is True
        assert second_project["result"]["followUpReminders"] is True
        assert second_project["result"]["scheduledScanEnabled"] is False
        assert second_project["result"]["scheduledScanIntervalMinutes"] == 60
        assert second_project["result"]["repoChangeTrigger"] is True
        assert second_project["result"]["blockedAutoRunPaths"] == []

        listed = _call("project.list")
        assert "error" not in listed
        listed1 = next(project for project in listed["result"] if project["projectId"] == project1)
        listed2 = next(project for project in listed["result"] if project["projectId"] == project2)
        assert listed1["projectSettings"]["autoInitOnOpen"] is False
        assert listed1["projectSettings"]["followUpReminders"] is False
        assert listed1["projectSettings"]["scheduledScanEnabled"] is True
        assert listed1["projectSettings"]["scheduledScanIntervalMinutes"] == 30
        assert listed1["projectSettings"]["repoChangeTrigger"] is False
        assert listed1["projectSettings"]["blockedAutoRunPaths"] == ["docs", "src/generated"]
        assert listed2["projectSettings"]["autoInitOnOpen"] is True
        assert listed2["projectSettings"]["scheduledScanEnabled"] is False


def test_project_background_trigger_respects_disabled_project_open_policy(db_session, monkeypatch):
    calls = []

    def fake_loop_run(id_, params):
        calls.append((id_, params))
        return {"jsonrpc": "2.0", "id": id_, "result": {"runId": 99, "state": "running"}}

    monkeypatch.setattr("ohmyproduct.ipc._loop_run", fake_loop_run)

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# trigger policy", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "policy gate"})
        project_id = opened["result"]["projectId"]
        updated = _call("project.settings.update", {"projectId": project_id, "autoInitOnOpen": False})
        assert "error" not in updated

        triggered = _call("project.background.trigger", {"projectId": project_id, "rootPath": str(root), "trigger": "project_open"})
        assert "error" not in triggered
        assert triggered["result"]["started"] is False
        assert triggered["result"]["reason"] == "policy_disabled"
        assert triggered["result"]["run"] is None
        assert triggered["result"]["metadata"]["trigger"] == "project_open"
        assert calls == []


def test_project_background_trigger_skips_when_changed_paths_are_blocked(db_session, monkeypatch):
    from datetime import datetime, timedelta
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpSnapshot
    from ohmyproduct.ingest.scanner import scan
    from sqlmodel import Session

    calls = []

    def fake_loop_run(id_, params):
        calls.append((id_, params))
        return {"jsonrpc": "2.0", "id": id_, "result": {"runId": 100, "state": "running"}}

    monkeypatch.setattr("ohmyproduct.ipc._loop_run", fake_loop_run)

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# trigger block", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "blocked paths"})
        project_id = opened["result"]["projectId"]
        updated = _call("project.settings.update", {"projectId": project_id, "blockedAutoRunPaths": ["docs"]})
        assert "error" not in updated

        entries, tree_hash = scan(str(root))
        with Session(get_engine()) as s:
            snapshot = OmpSnapshot(
                project_id=project_id,
                file_tree_hash=tree_hash,
                mode="full",
                stats_json=json.dumps({"file_count": len(entries)}),
                taken_at=datetime.utcnow() - timedelta(minutes=15),
            )
            s.add(snapshot)
            s.commit()

        docs = root / "docs"
        docs.mkdir()
        (docs / "guide.md").write_text("updated", encoding="utf-8")

        triggered = _call("project.background.trigger", {"projectId": project_id, "rootPath": str(root), "trigger": "project_open"})
        assert "error" not in triggered
        assert triggered["result"]["started"] is False
        assert triggered["result"]["reason"] == "blocked_path_match"
        assert triggered["result"]["run"] is None
        assert "docs/guide.md" in triggered["result"]["metadata"]["changedPaths"]
        assert triggered["result"]["metadata"]["blockedPathMatch"] is True
        assert calls == []


def test_project_background_trigger_starts_first_project_open_run(db_session, monkeypatch):
    captured = {}

    def fake_loop_run(id_, params):
        captured["id"] = id_
        captured["params"] = params
        return {
            "jsonrpc": "2.0",
            "id": id_,
            "result": {
                "runId": 101,
                "run_id": 101,
                "state": "running",
                "userState": "queued",
                "reason": "started:project_open",
            },
        }

    monkeypatch.setattr("ohmyproduct.ipc._loop_run", fake_loop_run)

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# trigger start", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "start background"})
        project_id = opened["result"]["projectId"]

        triggered = _call("project.background.trigger", {"projectId": project_id, "rootPath": str(root), "trigger": "project_open", "locale": "en"})
        assert "error" not in triggered
        assert triggered["result"]["started"] is True
        assert triggered["result"]["reason"] == "started"
        assert triggered["result"]["run"]["runId"] == 101
        assert captured["params"]["projectId"] == project_id
        assert captured["params"]["trigger"] == "project_open"
        assert captured["params"]["locale"] == "en"
        assert captured["params"]["triggerMetadata"]["repoChanged"] is True
        assert captured["params"]["triggerMetadata"]["projectId"] == project_id


def test_project_settings_update_requires_real_project(db_session):
    missing = _call("project.settings.update", {"projectId": 999, "autoInitOnOpen": False})
    assert missing["error"]["code"] == -32602
    assert "Project was not found" in missing["error"]["message"]


def test_loop_run_missing_key_returns_owner_recovery(db_session, monkeypatch):
    monkeypatch.setattr("ohmyproduct.ipc._has_llm_key", lambda: False)
    with tempfile.TemporaryDirectory() as tmp:
        opened = _call("project.open", {"path": tmp, "goal": "test goal"})
        project_id = opened["result"]["projectId"]

        resp = _call("loop.run", {"projectId": project_id, "rootPath": tmp})
        assert resp["error"]["code"] == -32041
        assert "recovery" in resp["error"]["data"]
        assert resp["error"]["data"]["details"]["loop"]["state"] == "blocked"


def test_project_autoinit_missing_key_does_not_fake_goal(db_session, monkeypatch):
    monkeypatch.setattr("ohmyproduct.ipc._has_llm_key", lambda: False)
    with tempfile.TemporaryDirectory() as tmp:
        opened = _call("project.open", {"path": tmp})
        project_id = opened["result"]["projectId"]
        assert opened["result"]["goal"] is None

        resp = _call("project.autoinit", {"projectId": project_id, "rootPath": tmp})
        assert resp["error"]["code"] == -32041
        assert "automatic initialization" in resp["error"]["data"]["recovery"]


def test_project_autoinit_uses_desire_agent_and_persists_run(db_session, monkeypatch):
    from datetime import datetime
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpArtifact, OmpLoopRun, OmpProject
    from ohmyproduct.reason.artifacts import Capability, CandidateNeed, AspirationalNeed, DesireArtifact
    from sqlmodel import Session, select

    monkeypatch.setattr("ohmyproduct.ipc._has_llm_key", lambda: True)
    desire_calls = 0

    async def fake_run_desire(project_id, snapshot, memory_store, locale=None):
        nonlocal desire_calls
        desire_calls += 1
        assert snapshot.mode == "autoinit"
        assert snapshot.key_file_summaries["README.md"]
        return DesireArtifact(
            product_target="Evidence-derived developer desktop product",
            missing_caps=[Capability(id="cap.init", name="Project understanding")],
            candidate_needs=[CandidateNeed(capability_id="cap.init", title="Initialize from repo evidence", scope_paths=["README.md"])],
            aspirational_needs=[AspirationalNeed(capability_id="cap.init", title="Reduce owner setup friction")],
            generated_at=datetime.utcnow(),
        )

    monkeypatch.setattr("ohmyproduct.reason.agents.run_desire", fake_run_desire)
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# Desktop product\n\nReal project context.", encoding="utf-8")
        opened = _call("project.open", {"path": str(root)})
        project_id = opened["result"]["projectId"]

        resp = _call("project.autoinit", {"projectId": project_id, "rootPath": str(root), "locale": "en"})
        assert "error" not in resp
        result = resp["result"]
        assert result["productTarget"] == "Evidence-derived developer desktop product"
        assert result["runId"]
        assert result["candidateNeeds"][0]["scope_paths"] == ["README.md"]

        with Session(get_engine()) as s:
            run = s.get(OmpLoopRun, result["runId"])
            assert run.state == "success"
            assert run.arbiter_outcome == "autoinit"
            artifact = s.exec(select(OmpArtifact).where(OmpArtifact.run_id == result["runId"])).first()
            assert artifact is not None
            assert artifact.agent_id == "autoinit.desire"
            project = s.get(OmpProject, project_id)
            assert project.goal == "Evidence-derived developer desktop product"

        cached = _call("project.autoinit", {"projectId": project_id, "rootPath": str(root), "locale": "en"})
        assert "error" not in cached
        assert cached["result"]["cached"] is True
        assert cached["result"]["runId"] == result["runId"]
        assert desire_calls == 1


def test_project_autoinit_failure_marks_run_blocked(db_session, monkeypatch):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpLoopRun
    from sqlmodel import Session, select

    monkeypatch.setattr("ohmyproduct.ipc._has_llm_key", lambda: True)

    async def failing_run_desire(project_id, snapshot, memory_store, locale=None):
        raise RuntimeError("provider refused initialization")

    monkeypatch.setattr("ohmyproduct.reason.agents.run_desire", failing_run_desire)
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# Desktop product", encoding="utf-8")
        opened = _call("project.open", {"path": str(root)})
        project_id = opened["result"]["projectId"]

        resp = _call("project.autoinit", {"projectId": project_id, "rootPath": str(root), "locale": "en"})
        assert resp["error"]["code"] == -32043
        run_id = resp["error"]["data"]["details"]["run_id"]
        with Session(get_engine()) as s:
            run = s.exec(select(OmpLoopRun).where(OmpLoopRun.id == run_id)).first()
            assert run.state == "blocked"


def test_loop_run_returns_immediately_and_can_be_cancelled(monkeypatch):
    import asyncio
    import tempfile
    import threading
    import time
    from sqlmodel import SQLModel, Session, create_engine
    import ohmyproduct.db.models  # noqa: F401
    from ohmyproduct.db._session import get_engine, set_engine
    from ohmyproduct.db.models import OmpLoopRun

    old_engine = get_engine()
    started = threading.Event()
    release = threading.Event()

    async def slow_run_desire(project_id, snapshot, memory_store, locale=None):
        started.set()
        for _ in range(50):
            if release.is_set():
                break
            await asyncio.sleep(0.02)
        raise RuntimeError("cancel test should not complete")

    monkeypatch.setattr("ohmyproduct.ipc._has_llm_key", lambda: True)
    monkeypatch.setattr("ohmyproduct.reason.agents.run_desire", slow_run_desire)

    with tempfile.TemporaryDirectory() as tmp:
        db_path = Path(tmp) / "omp.sqlite"
        engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
        SQLModel.metadata.create_all(engine)
        set_engine(engine)
        try:
            root = Path(tmp) / "project"
            root.mkdir()
            (root / "README.md").write_text("# Async product", encoding="utf-8")
            opened = _call("project.open", {"path": str(root), "goal": "async UX"})
            project_id = opened["result"]["projectId"]

            before = time.perf_counter()
            resp = _call("loop.run", {"projectId": project_id, "rootPath": str(root), "locale": "en"})
            elapsed = time.perf_counter() - before
            assert "error" not in resp
            assert elapsed < 0.5
            run_id = resp["result"]["runId"]
            assert resp["result"]["state"] == "running"

            status = _call("loop.status", {"runId": run_id})
            assert status["result"]["state"] == "running"
            assert started.wait(timeout=3), "background worker did not start"

            cancelled = _call("loop.cancel", {"runId": run_id})
            assert cancelled["result"]["state"] == "cancelled"
            release.set()
            time.sleep(0.2)
            with Session(engine) as s:
                run = s.get(OmpLoopRun, run_id)
                assert run.state == "cancelled"
        finally:
            release.set()
            time.sleep(0.3)
            engine.dispose()
            set_engine(old_engine)


def test_loop_task_and_verify_shapes_are_ui_consumable(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# contract drift\n\nUI cannot consume response.", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "test goal"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Contract drift", description="UI cannot consume response")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="test-readme"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        assert "error" not in compiled
        assert compiled["result"]["improvement_id"]
        task = compiled["result"]["task"]
        assert task["task_id"]
        assert isinstance(task["scope_paths"], list)
        assert isinstance(task["non_goals"], list)
        assert isinstance(task["acceptance_criteria"], list)
        assert isinstance(task["verification_plan"], list)

        verified = _call("verify.run", {"improvementId": compiled["result"]["improvement_id"], "rootPath": tmp})
        assert "error" not in verified
        assert verified["result"]["verification_id"]
        assert isinstance(verified["result"]["signals"], list)


def test_task_compile_blocks_without_traceable_real_evidence(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        opened = _call("project.open", {"path": tmp, "goal": "no fake briefs"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="No evidence", description="Should not compile without evidence")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        assert compiled["error"]["code"] == -32602
        assert "Strategy was not found" in compiled["error"]["message"]


def test_verify_run_executes_real_runner_and_persists_memory(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpMemoryEvent, OmpPainEvidence, OmpVerification, OmpImprovement
    from sqlmodel import Session, select

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# verify target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "verify goal"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Broken verification stub", description="verify.run should execute real checks")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="test-readme"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        assert "error" not in compiled
        improvement_id = compiled["result"]["improvement_id"]

        verified = _call(
            "verify.run",
            {
                "improvementId": improvement_id,
                "rootPath": str(root),
                "verificationPlan": [{"kind": "test", "spec": {"command": f'{sys.executable} -c \"print(123)\"'}, "timeoutS": 10}],
            },
        )
        assert "error" not in verified
        assert verified["result"]["result"] == "healed"
        assert verified["result"]["signals"][0]["kind"] == "test"
        assert verified["result"]["signals"][0]["status"] == "pass"

        with Session(get_engine()) as s:
            verification = s.get(OmpVerification, verified["result"]["verification_id"])
            assert verification is not None
            improvement = s.get(OmpImprovement, improvement_id)
            assert improvement is not None
            assert improvement.status == "verified"
            memory = s.exec(
                select(OmpMemoryEvent).where(OmpMemoryEvent.project_id == project_id).order_by(OmpMemoryEvent.created_at.desc())
            ).first()
            assert memory is not None
            assert memory.event_type == "verification.completed"
            payload = json.loads(memory.payload_json)
            assert payload["verification_id"] == verification.id
            assert payload["signals"][0]["kind"] == "test"


def test_improvement_detail_tracks_dispatch_verify_and_owner_closure(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# lifecycle target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 lifecycle"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Lifecycle gap", description="Need actionable closure")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-lifecycle"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert "error" not in detail
        assert detail["result"]["lifecycleState"] == "ready_to_dispatch"

        dispatched = _call("task.dispatch", {"improvementId": improvement_id, "target": "github_issue", "dryRun": True})
        assert "error" not in dispatched
        assert dispatched["result"]["improvementId"] == improvement_id

        after_dispatch = _call("improvement.detail", {"improvementId": improvement_id})
        assert after_dispatch["result"]["lifecycleState"] == "dispatch_preview_ready"
        assert after_dispatch["result"]["currentAction"] == "preview_dispatch_payload"

        verified = _call(
            "verify.run",
            {
                "improvementId": improvement_id,
                "rootPath": str(root),
                "verificationPlan": [{"kind": "test", "spec": {"command": f'{sys.executable} -c \"print(456)\"'}, "timeoutS": 10}],
            },
        )
        assert "error" not in verified

        recorded = _call("feedback.record", {"targetKind": "improvement", "targetId": improvement_id, "action": "mark_fixed"})
        assert "error" not in recorded
        assert recorded["result"]["status"] == "completed"

        final_detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert final_detail["result"]["status"] == "completed"
        assert final_detail["result"]["lifecycleState"] == "closed"
        assert final_detail["result"]["currentAction"] == "none"
        assert final_detail["result"]["lastFeedback"]["action"] == "mark_fixed"
        assert any(event["eventType"].startswith("dispatch.") for event in final_detail["result"]["timeline"])
        assert any(event["eventType"] == "verification.completed" for event in final_detail["result"]["timeline"])


def test_improvement_detail_tracks_snoozed_follow_up_state(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# follow-up target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 follow-up"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Follow-up gap", description="Need durable reminder state")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-follow-up"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        dispatched = _call("task.dispatch", {"improvementId": improvement_id, "target": "github_issue", "dryRun": True})
        assert "error" not in dispatched

        snoozed = _call("feedback.record", {"targetKind": "improvement", "targetId": improvement_id, "action": "snooze"})
        assert "error" not in snoozed
        assert snoozed["result"]["status"] == "follow_up"

        detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert "error" not in detail
        assert detail["result"]["status"] == "follow_up"
        assert detail["result"]["lifecycleState"] == "follow_up_scheduled"
        assert detail["result"]["currentAction"] == "review_follow_up"
        assert detail["result"]["lastFeedback"]["action"] == "snooze"
        assert any(event["eventType"] == "owner_feedback.recorded" for event in detail["result"]["timeline"])
        assert any(event["eventType"].startswith("dispatch.") for event in detail["result"]["timeline"])


def test_improvement_detail_hides_follow_up_action_when_reminders_disabled(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# follow-up toggle target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 follow-up toggle"})
        project_id = opened["result"]["projectId"]
        updated = _call("project.settings.update", {"projectId": project_id, "followUpReminders": False})
        assert "error" not in updated
        assert updated["result"]["followUpReminders"] is False

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Follow-up toggle gap", description="Reminder CTA should respect project setting")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-follow-up-toggle"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        dispatched = _call("task.dispatch", {"improvementId": improvement_id, "target": "github_issue", "dryRun": True})
        assert "error" not in dispatched

        snoozed = _call("feedback.record", {"targetKind": "improvement", "targetId": improvement_id, "action": "snooze"})
        assert "error" not in snoozed
        assert snoozed["result"]["status"] == "follow_up"

        detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert "error" not in detail
        assert detail["result"]["status"] == "follow_up"
        assert detail["result"]["lifecycleState"] == "follow_up_scheduled"
        assert detail["result"]["currentAction"] == "none"
        assert detail["result"]["lastFeedback"]["action"] == "snooze"

        listed = _call("improvement.list", {"projectId": project_id})
        assert "error" not in listed
        assert len(listed["result"]) == 1
        assert listed["result"][0]["currentAction"] == "none"

        resumed = _call("task.resume", {"improvementId": improvement_id, "locale": "en"})
        assert "error" not in resumed
        assert resumed["result"]["detail"]["currentAction"] == "none"


def test_improvement_detail_tracks_verified_state_until_owner_decision(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# verification review target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 verification owner review"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Verification review gap", description="Need durable awaiting-owner state")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-verification-review"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        verified = _call(
            "verify.run",
            {
                "improvementId": improvement_id,
                "rootPath": str(root),
                "verificationPlan": [{"kind": "test", "spec": {"command": f'{sys.executable} -c \"print(789)\"'}, "timeoutS": 10}],
            },
        )
        assert "error" not in verified
        assert verified["result"]["result"] == "healed"

        detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert "error" not in detail
        assert detail["result"]["status"] == "verified"
        assert detail["result"]["lifecycleState"] == "awaiting_owner_confirmation"
        assert detail["result"]["currentAction"] == "record_owner_decision"
        assert detail["result"]["lastVerification"]["result"] == "healed"
        assert any(event["eventType"] == "verification.completed" for event in detail["result"]["timeline"])


def test_improvement_list_and_task_resume_surface_actionable_items(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# actionable inbox target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 actionable inbox"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Inbox gap", description="Need resumable actionable tasks")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-inbox"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        listed = _call("improvement.list", {"projectId": project_id})
        assert "error" not in listed
        assert len(listed["result"]) == 1
        row = listed["result"][0]
        assert row["improvementId"] == improvement_id
        assert row["title"] == "Inbox gap"
        assert row["lifecycleState"] == "ready_to_dispatch"
        assert row["currentAction"] == "preview_dispatch_payload"

        resumed = _call("task.resume", {"improvementId": improvement_id, "locale": "en"})
        assert "error" not in resumed
        assert resumed["result"]["improvementId"] == improvement_id
        assert resumed["result"]["task"]["title"] == "Inbox gap"
        assert resumed["result"]["task"]["lifecycleState"] == "ready_to_dispatch"
        assert resumed["result"]["detail"]["lifecycleState"] == "ready_to_dispatch"


def test_improvement_detail_non_dry_run_dispatch_awaits_verification(db_session, monkeypatch):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    monkeypatch.setattr(
        "ohmyproduct.adapter.dispatch.create_issue",
        lambda repo, title, body, labels=None, dry_run=True: {
            "dry_run": dry_run,
            "repo": repo,
            "number": 123,
            "url": "https://example.test/issues/123",
            "title": title,
        },
    )

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# dispatch target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 dispatch lifecycle"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Dispatch gap", description="Need dispatch to imply follow-up verification")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-dispatch"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        dispatched = _call("task.dispatch", {"improvementId": improvement_id, "target": "task_only", "dryRun": False})
        assert "error" not in dispatched

        detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert "error" not in detail
        assert detail["result"]["status"] == "dispatched"
        assert detail["result"]["lifecycleState"] == "awaiting_verification"
        assert detail["result"]["currentAction"] == "run_verification"
        assert detail["result"]["lastDispatch"]["dryRun"] is False


def test_task_dispatch_uses_project_preview_policy_when_dry_run_is_omitted(db_session, monkeypatch):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpPainEvidence
    from sqlmodel import Session

    monkeypatch.setattr(
        "ohmyproduct.adapter.dispatch.create_issue",
        lambda repo, title, body, labels=None, dry_run=True: {
            "dry_run": dry_run,
            "repo": repo,
            "number": 456,
            "url": "https://example.test/issues/456",
            "title": title,
        },
    )

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# dispatch policy target", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "phase 1 dispatch policy"})
        project_id = opened["result"]["projectId"]
        updated = _call("project.settings.update", {"projectId": project_id, "dispatchDryRunOnly": False})
        assert "error" not in updated
        assert updated["result"]["dispatchDryRunOnly"] is False

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Dispatch policy gap", description="Need UI dispatch to follow project policy")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            s.add(OmpPainEvidence(pain_id=pain.id, kind="repo", uri="README.md", hash="hash-dispatch-policy"))
            s.commit()
            pain_id = pain.id

        compiled = _call("task.compile", {"painId": pain_id})
        improvement_id = compiled["result"]["improvement_id"]

        dispatched = _call("task.dispatch", {"improvementId": improvement_id, "target": "github_issue", "repo": "owner/repo"})
        assert "error" not in dispatched
        assert dispatched["result"]["dryRun"] is False
        assert dispatched["result"]["result"]["repo"] == "owner/repo"

        detail = _call("improvement.detail", {"improvementId": improvement_id})
        assert "error" not in detail
        assert detail["result"]["lifecycleState"] == "awaiting_verification"
        assert detail["result"]["lastDispatch"]["dryRun"] is False


def test_feedback_record_increments_memory_version(db_session):
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpPain, OmpSchemaMeta
    from sqlmodel import Session

    with tempfile.TemporaryDirectory() as tmp:
        opened = _call("project.open", {"path": tmp, "goal": "track feedback memory"})
        project_id = opened["result"]["projectId"]

        with Session(get_engine()) as s:
            pain = OmpPain(project_id=project_id, title="Feedback target", description="Feedback must point to a real row")
            s.add(pain)
            s.commit()
            s.refresh(pain)
            pain_id = pain.id
            baseline = s.get(OmpSchemaMeta, "memory_version")
            baseline_value = int(baseline.value) if baseline else 0

        recorded = _call("feedback.record", {"projectId": project_id, "targetKind": "pain", "targetId": pain_id, "action": "approve"})
        assert "error" not in recorded
        assert recorded["result"]["ok"] is True

        with Session(get_engine()) as s:
            updated = s.get(OmpSchemaMeta, "memory_version")
            assert updated is not None
            assert int(updated.value) == baseline_value + 1
            from ohmyproduct.db.models import OmpMemoryEvent
            from sqlmodel import select
            event = s.exec(select(OmpMemoryEvent).where(OmpMemoryEvent.project_id == project_id).order_by(OmpMemoryEvent.created_at.desc())).first()
            assert event.event_type == "owner_feedback.recorded"
            assert json.loads(event.payload_json)["action"] == "approve"


def test_feedback_record_rejects_invalid_action_and_missing_target(db_session):
    with tempfile.TemporaryDirectory() as tmp:
        opened = _call("project.open", {"path": tmp, "goal": "validate feedback"})
        project_id = opened["result"]["projectId"]

        bad_action = _call("feedback.record", {"projectId": project_id, "targetKind": "pain", "targetId": 999, "action": "ship_it"})
        assert bad_action["error"]["code"] == -32602
        assert "Unsupported feedback action" in bad_action["error"]["message"]

        missing_target = _call("feedback.record", {"projectId": project_id, "targetKind": "pain", "targetId": 999, "action": "approve"})
        assert missing_target["error"]["code"] == -32602
        assert "target was not found" in missing_target["error"]["message"]


def test_unknown_method_has_recovery():
    resp = _call("missing.method")
    assert resp["error"]["code"] == -32601
    assert resp["error"]["data"]["recovery"]


def test_stdio_awaken_minimum_desktop_path_roundtrip():
    with tempfile.TemporaryDirectory() as tmp:
        env = {**os.environ, "OMP_DB_PATH": str(Path(tmp) / "omp.sqlite")}
        proc = subprocess.Popen(
            [sys.executable, "-m", "ohmyproduct.cli", "awaken"],
            cwd=Path(__file__).resolve().parents[1],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            env=env,
        )
        try:
            assert proc.stdin is not None
            assert proc.stdout is not None
            calls = [
                ("engine.ping", {}),
                ("project.open", {"path": tmp, "goal": "stdio smoke"}),
                ("project.list", {}),
            ]
            project_id = None
            for idx, (method, params) in enumerate(calls, start=1):
                proc.stdin.write(json.dumps({
                    "jsonrpc": "2.0",
                    "id": idx,
                    "method": method,
                    "params": params,
                }) + "\n")
                proc.stdin.flush()
                line = proc.stdout.readline()
                assert line, proc.stderr.read() if proc.stderr else "no stdout"
                response = json.loads(line)
                assert "error" not in response, response.get("error")
                if method == "engine.ping":
                    assert response["result"]["ok"] is True
                    assert response["result"]["version"]
                if method == "project.open":
                    project_id = response["result"]["projectId"]
                if method == "project.list":
                    assert any(p["id"] == project_id for p in response["result"])

            proc.stdin.write(json.dumps({
                "jsonrpc": "2.0",
                "id": 4,
                "method": "pain.list",
                "params": {"projectId": project_id},
            }) + "\n")
            proc.stdin.flush()
            response = json.loads(proc.stdout.readline())
            assert "error" not in response, response.get("error")
            assert response["result"] == []
        finally:
            proc.terminate()
            proc.wait(timeout=5)



def test_full_vertical_chain_persists_strategy_memory_detail_and_brief(db_session, monkeypatch):
    from datetime import datetime
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpLoopRun, OmpProject
    from ohmyproduct.ipc import _loop_run_worker
    from ohmyproduct.reason.artifacts import (
        AspirationalNeed,
        Capability,
        CandidateNeed,
        DesireArtifact,
        EvidenceRef,
        FeedbackArtifact,
        PainArtifact,
        PrimaryPain,
    )
    from sqlmodel import Session

    async def fake_run_desire(project_id, snapshot, memory_store, locale=None):
        return DesireArtifact(
            product_target="A real product cockpit that turns project evidence into implementation-ready strategy.",
            missing_caps=[Capability(id="cap.vertical", name="Complete vertical traceability")],
            candidate_needs=[CandidateNeed(capability_id="cap.vertical", title="Make one strategy compile from real run output", scope_paths=["README.md"])],
            aspirational_needs=[AspirationalNeed(capability_id="cap.vertical", title="Every run explains its ambition, reality, and next move")],
            generated_at=datetime.utcnow(),
        )

    async def fake_run_pain(project_id, desire, snapshot, memory_store, locale=None):
        return PainArtifact(
            primary_pain=PrimaryPain(
                capability_id="cap.vertical",
                title="Completed runs do not expose an implementation-ready strategy",
                description="The real workspace can be read, but the product chain must persist strategy, memory, and details after the run.",
                consequence="Users cannot trust or reuse the recommendation without a traceable strategy and brief.",
            ),
            evidence_refs=[EvidenceRef(kind="repo", uri="README.md", hash="hash-readme")],
            confidence=0.91,
            rejected_candidates=[],
            generated_at=datetime.utcnow(),
        )

    async def fake_run_feedback(project_id, pain_primary, memory_store, locale=None):
        return FeedbackArtifact(
            decision="continue",
            calibrated_priority=4,
            reason_refs=[EvidenceRef(kind="memory", uri="owner-feedback://latest", hash="hash-feedback")],
            generated_at=datetime.utcnow(),
        )

    monkeypatch.setattr("ohmyproduct.reason.agents.run_desire", fake_run_desire)
    monkeypatch.setattr("ohmyproduct.reason.agents.run_pain", fake_run_pain)
    monkeypatch.setattr("ohmyproduct.reason.agents.run_feedback", fake_run_feedback)

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# Real product\n\nVertical chain evidence.", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "complete vertical chain"})
        project_id = opened["result"]["projectId"]
        with Session(get_engine()) as s:
            project = s.get(OmpProject, project_id)
            run = OmpLoopRun(project_id=project_id, memory_version="0", state="running", arbiter_outcome="queued")
            s.add(run)
            s.commit()
            s.refresh(run)
            run_id = run.id

        _loop_run_worker(run_id, project_id, str(root))

        status = _call("loop.status", {"runId": run_id})
        assert "error" not in status
        assert status["result"]["state"] == "success"
        assert status["result"]["userState"] == "ready_to_compile"
        assert status["result"]["finalPainId"]

        strategies = _call("strategy.list", {"projectId": project_id, "runId": run_id})
        assert "error" not in strategies
        assert len(strategies["result"]) == 1
        strategy = strategies["result"][0]
        assert strategy["painId"] == status["result"]["finalPainId"]
        assert strategy["priority"] == 4
        assert strategy["evidenceRefs"][0]["uri"] == "README.md"
        assert strategy["evidenceRefs"][0]["sourcePath"] == "README.md"
        assert "Vertical chain evidence" in strategy["evidenceRefs"][0]["snippet"]

        detail = _call("loop.detail", {"runId": run_id})
        assert "error" not in detail
        detail_result = detail["result"]
        assert {stage["stage"] for stage in detail_result["stages"]} >= {"observe", "desire", "pain_primary", "feedback", "strategy", "remember"}
        assert any(stage["stage"] == "strategy" and stage["status"] == "success" for stage in detail_result["stages"])
        assert any(event["eventType"] == "strategy.created" for event in detail_result["memoryEvents"])
        assert any(ref["uri"] == "README.md" for ref in detail_result["evidenceChain"])
        assert "Strategy created" in detail_result["decisionSummary"]

        compiled = _call("strategy.compile", {"strategyId": strategy["strategyId"], "locale": "en"})
        assert "error" not in compiled
        result = compiled["result"]
        assert result["improvementId"]
        assert result["implementationBrief"].startswith("# Engineering Implementation Brief")
        assert "run_id=" in result["implementationBrief"]
        assert "No concrete evidence refs" not in result["implementationBrief"]
        assert "snippet: # Real product" in result["implementationBrief"]
        assert result["task"]["source"] == {"run_id": run_id, "strategy_id": strategy["strategyId"], "project_id": project_id}
        assert result["task"]["implementationBrief"] == result["implementationBrief"]

        compiled_zh = _call("strategy.compile", {"strategyId": strategy["strategyId"], "locale": "zh"})
        assert "error" not in compiled_zh
        assert compiled_zh["result"]["implementationBrief"].startswith("# 工程交接说明")
        assert compiled_zh["result"]["task"]["nonGoals"][0].startswith("不要")

        memory = _call("memory.timeline", {"projectId": project_id, "runId": run_id})
        assert "error" not in memory
        event_types = [event["eventType"] for event in memory["result"]]
        assert "loop.started" in event_types or "snapshot.created" in event_types
        assert "strategy.created" in event_types
        assert "implementation_brief.compiled" in event_types


def test_fallback_strategy_is_actionable_but_distinct_and_bumps_memory(db_session, monkeypatch):
    from datetime import datetime
    from ohmyproduct.db._session import get_engine
    from ohmyproduct.db.models import OmpLoopRun, OmpMemoryEvent, OmpProject, OmpSchemaMeta
    from ohmyproduct.ipc import _loop_run_worker
    from ohmyproduct.reason.artifacts import (
        AspirationalNeed,
        Capability,
        CandidateNeed,
        DesireArtifact,
        EvidenceRef,
        FeedbackArtifact,
        PainArtifact,
        PrimaryPain,
    )
    from sqlmodel import Session, select

    async def fake_run_desire(project_id, snapshot, memory_store, locale=None):
        return DesireArtifact(
            product_target="A desktop steward that still offers a candidate next step when confidence is low.",
            missing_caps=[Capability(id="cap.fallback", name="Fallback candidate")],
            candidate_needs=[CandidateNeed(capability_id="cap.fallback", title="Surface a cautious candidate", scope_paths=["README.md"])],
            aspirational_needs=[AspirationalNeed(capability_id="cap.fallback", title="Keep the background loop useful")],
            generated_at=datetime.utcnow(),
        )

    async def fake_run_pain(project_id, desire, snapshot, memory_store, locale=None):
        return PainArtifact(
            primary_pain=PrimaryPain(
                capability_id="cap.fallback",
                title="Low confidence runs lose the usable loop",
                description="The project still has readable evidence, so the app should show a cautious candidate instead of a fake final pain.",
                consequence="Users cannot get a next prompt while the background loop is uncertain.",
                scope_paths=["README.md"],
            ),
            evidence_refs=[EvidenceRef(kind="repo", uri="README.md", hash="hash-readme")],
            confidence=0.3,
            rejected_candidates=[],
            generated_at=datetime.utcnow(),
        )

    async def fake_run_feedback(project_id, pain_primary, memory_store, locale=None):
        return FeedbackArtifact(
            decision="continue",
            calibrated_priority=2,
            reason_refs=[EvidenceRef(kind="memory", uri="owner-feedback://latest", hash="hash-feedback")],
            generated_at=datetime.utcnow(),
        )

    monkeypatch.setattr("ohmyproduct.reason.agents.run_desire", fake_run_desire)
    monkeypatch.setattr("ohmyproduct.reason.agents.run_pain", fake_run_pain)
    monkeypatch.setattr("ohmyproduct.reason.agents.run_feedback", fake_run_feedback)

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / "README.md").write_text("# Real fallback\n\nCandidate evidence.", encoding="utf-8")
        opened = _call("project.open", {"path": str(root), "goal": "fallback loop"})
        project_id = opened["result"]["projectId"]
        with Session(get_engine()) as s:
            project = s.get(OmpProject, project_id)
            run = OmpLoopRun(project_id=project_id, memory_version="0", state="running", arbiter_outcome="queued")
            s.add(run)
            s.commit()
            s.refresh(run)
            run_id = run.id
            baseline = s.get(OmpSchemaMeta, "memory_version")
            baseline_value = int(baseline.value) if baseline else 0

        _loop_run_worker(run_id, project_id, str(root))

        status = _call("loop.status", {"runId": run_id})
        assert "error" not in status
        assert status["result"]["state"] == "success"
        assert status["result"]["outcome"] == "no_actionable"
        assert status["result"]["userState"] == "actionable_fallback"

        strategies = _call("strategy.list", {"projectId": project_id, "runId": run_id})
        assert "error" not in strategies
        strategy = strategies["result"][0]
        assert strategy["status"] == "ready_to_compile"
        assert "strategy_required_fallback" in strategy["flags"]
        assert strategy["painId"] == status["result"]["finalPainId"]

        compiled = _call("strategy.compile", {"strategyId": strategy["strategyId"], "locale": "en"})
        assert "error" not in compiled
        assert "snippet: # Real fallback" in compiled["result"]["implementationBrief"]

        with Session(get_engine()) as s:
            updated = s.get(OmpSchemaMeta, "memory_version")
            assert updated is not None
            assert int(updated.value) == baseline_value + 1
            events = s.exec(select(OmpMemoryEvent).where(OmpMemoryEvent.project_id == project_id, OmpMemoryEvent.run_id == run_id)).all()
            event_types = [event.event_type for event in events]
            assert "pain.persisted" in event_types
            assert "strategy.created" in event_types


def test_missing_key_run_writes_product_memory_event(db_session, monkeypatch):
    monkeypatch.setattr("ohmyproduct.ipc._has_llm_key", lambda: False)
    with tempfile.TemporaryDirectory() as tmp:
        opened = _call("project.open", {"path": tmp, "goal": "test goal"})
        project_id = opened["result"]["projectId"]

        resp = _call("loop.run", {"projectId": project_id, "rootPath": tmp})
        assert resp["error"]["code"] == -32041
        run_id = resp["error"]["data"]["details"]["loop"]["runId"]
        memory = _call("memory.timeline", {"projectId": project_id, "runId": run_id})
        assert "error" not in memory
        assert any(event["eventType"] == "loop.blocked" and event["sourceStatus"] == "blocked" for event in memory["result"])
