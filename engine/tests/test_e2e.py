"""End-to-end harness — real API calls.

Run with:
  set OMP_E2E=1
  cd engine
  python -m pytest tests/test_e2e.py -v -s
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

pytestmark = pytest.mark.skipif(
    os.environ.get("OMP_E2E") != "1",
    reason="Set OMP_E2E=1 to run end-to-end tests (uses real LLM calls).",
)


def _stderr_text(proc):
    """Snapshot stderr accumulated by the background drainer."""
    buf = getattr(proc, "_stderr_buf", None)
    return "".join(buf) if buf else ""


def _ipc(proc: subprocess.Popen, method: str, params=None, *, timeout: float = 120.0):
    """Send one JSON-RPC request, read until a JSON line arrives, with timeout.

    Skips any non-JSON lines on stdout (defensive against third-party libs
    that emit warnings to stdout despite engine-side stderr redirection).
    Stderr is drained by the engine_proc fixture's background thread.
    """
    if proc.poll() is not None:
        raise RuntimeError(f"Engine exited with code {proc.returncode}. Stderr:\n{_stderr_text(proc)}")

    req = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})
    proc.stdin.write(req + "\n")
    proc.stdin.flush()

    import queue
    import time
    q: "queue.Queue[str]" = proc._stdout_queue  # type: ignore[attr-defined]

    deadline = time.monotonic() + timeout
    skipped = []
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            proc.kill()
            raise TimeoutError(
                f"IPC {method} timed out after {timeout}s. "
                f"Skipped lines:\n{''.join(skipped)}\nEngine stderr:\n{_stderr_text(proc)}"
            )
        try:
            line = q.get(timeout=remaining)
        except queue.Empty:
            continue

        if not line:
            raise RuntimeError(
                f"Engine closed stdout for {method}. "
                f"Skipped lines:\n{''.join(skipped)}\nStderr:\n{_stderr_text(proc)}"
            )
        candidate = line.strip()
        if not candidate or not candidate.startswith("{"):
            skipped.append(line)
            continue
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            skipped.append(line)
            continue


@pytest.fixture
def engine_proc(tmp_path):
    """Function-scoped: each test gets a fresh engine subprocess + fresh DB.
    Avoids cascade failures when one test kills the proc on timeout.

    Drains stderr in a background thread to prevent pipe-full deadlock —
    third-party libs (litellm, urllib3) emit warnings on stderr; if we never
    consume them, the OS pipe (~64KB on Windows) fills up and the engine
    blocks on its next stderr write, halting the reasoning loop forever.
    """
    import threading

    db_path = str(tmp_path / "omp.db")
    env = {
        **os.environ,
        "OMP_DB_PATH": db_path,
        # Keep the real-LLM E2E suite bounded and deterministic. The default
        # developer .env can point at frontier routes that are valid for the
        # app but slow or relay-flaky enough to exceed CI/local E2E budgets.
        "OMP_LLM_MODEL_DESIRE": os.environ.get("OMP_E2E_LLM_MODEL", "openai/gpt-5.4-mini"),
        "OMP_LLM_MODEL_PAIN": os.environ.get("OMP_E2E_LLM_MODEL", "openai/gpt-5.4-mini"),
        "OMP_LLM_MODEL_FEEDBACK": os.environ.get("OMP_E2E_LLM_MODEL", "openai/gpt-5.4-mini"),
    }
    proc = subprocess.Popen(
        [sys.executable, "-m", "ohmyproduct.cli", "awaken"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env=env,
        bufsize=1,
    )

    # Drain stderr continuously into a buffer (test-visible on failure).
    proc._stderr_buf = []  # type: ignore[attr-defined]

    def _drain_stderr():
        try:
            for line in proc.stderr:
                proc._stderr_buf.append(line)  # type: ignore[attr-defined]
        except Exception:
            pass

    drainer = threading.Thread(target=_drain_stderr, daemon=True)
    drainer.start()
    proc._stderr_drainer = drainer  # type: ignore[attr-defined]

    proc._stdout_queue = __import__("queue").Queue()  # type: ignore[attr-defined]

    def _drain_stdout():
        try:
            for line in proc.stdout:
                proc._stdout_queue.put(line)  # type: ignore[attr-defined]
        except Exception as e:
            proc._stdout_queue.put(f"<read_error:{e}>")  # type: ignore[attr-defined]

    stdout_drainer = threading.Thread(target=_drain_stdout, daemon=True)
    stdout_drainer.start()
    proc._stdout_drainer = stdout_drainer  # type: ignore[attr-defined]

    yield proc, db_path
    try:
        proc.stdin.close()
    except Exception:
        pass
    try:
        proc.terminate()
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()


@pytest.fixture
def tiny_project(tmp_path):
    """Synthetic 3-file project — caps summarizer LLM calls to ~3 instead of 30+."""
    root = tmp_path / "tiny_app"
    root.mkdir()
    (root / "main.py").write_text(
        "def greet(name):\n"
        "    return f'Hello, {name}!'\n\n"
        "if __name__ == '__main__':\n"
        "    print(greet('world'))\n"
    )
    (root / "README.md").write_text(
        "# Tiny App\n\n"
        "A minimal Python greeter used for end-to-end testing.\n"
        "Goal: validate that the project loop produces a coherent pain.\n"
    )
    (root / "config.py").write_text(
        "DEBUG = True\n"
        "PORT = 8000\n"
        "API_TIMEOUT_SECONDS = 30\n"
    )
    return str(root)


def test_ping(engine_proc):
    proc, _ = engine_proc
    resp = _ipc(proc, "engine.ping")
    assert resp["result"]["status"] == "ok"
    assert resp["result"]["version"]


def test_doctor(engine_proc):
    proc, _ = engine_proc
    resp = _ipc(proc, "engine.doctor")
    assert "python" in resp["result"]
    assert resp["result"]["openai_key"]["ok"] is True, "Set OMP_LLM_API_KEY before running E2E"


def test_full_loop_with_summarizer_cache(engine_proc, tiny_project):
    proc, db_path = engine_proc

    # 1. Open project
    resp = _ipc(proc, "project.open", {"root_path": tiny_project, "name": "tiny_app"})
    assert "error" not in resp, resp.get("error")
    project_id = resp["result"]["id"]
    assert project_id

    # 2. Run loop (real LLM calls — small project keeps it under 5 minutes)
    resp = _ipc(proc, "loop.run", {"project_id": project_id, "root_path": tiny_project}, timeout=600.0)
    assert "error" not in resp, resp.get("error")
    result = resp["result"]
    run_id = result["run_id"]
    assert run_id
    assert result["state"] in ("success", "no_actionable", "next_round", "blocked")

    # 3. Verify run persisted via loop.status
    resp = _ipc(proc, "loop.status", {"run_id": run_id})
    assert "error" not in resp, resp.get("error")
    assert resp["result"]["state"] == result["state"]

    # 4. Direct DB checks — OmpLoopRun + memory_version + summary cache
    from sqlmodel import Session, create_engine, select
    from ohmyproduct.db.models import OmpLoopRun, OmpSchemaMeta, OmpFileSummary, OmpSnapshot

    engine = create_engine(f"sqlite:///{db_path}")
    with Session(engine) as s:
        run_row = s.get(OmpLoopRun, run_id)
        assert run_row is not None, "OmpLoopRun row not persisted"
        assert run_row.project_id == project_id

        mv = s.get(OmpSchemaMeta, "memory_version")
        if result["state"] == "success":
            assert mv is not None and int(mv.value) >= 1, "memory_version should bump after success"

        snap = s.exec(
            select(OmpSnapshot).where(OmpSnapshot.project_id == project_id).order_by(OmpSnapshot.id.desc()).limit(1)
        ).first()
        assert snap is not None, "Snapshot row missing"
        summaries = s.exec(select(OmpFileSummary).where(OmpFileSummary.snapshot_id == snap.id)).all()
        assert len(summaries) >= 1, "Summarizer wiring did not populate OmpFileSummary"

    if result["state"] == "success":
        resp = _ipc(proc, "pain.list", {"project_id": project_id})
        assert "error" not in resp, resp.get("error")
        assert len(resp["result"]) >= 1


def test_audit_tail(engine_proc):
    proc, _ = engine_proc
    resp = _ipc(proc, "audit.tail", {"limit": 10})
    assert "error" not in resp, resp.get("error")
    assert isinstance(resp["result"], list)


def test_method_not_found(engine_proc):
    proc, _ = engine_proc
    resp = _ipc(proc, "does.not.exist")
    assert "error" in resp
    assert resp["error"]["code"] == -32601
