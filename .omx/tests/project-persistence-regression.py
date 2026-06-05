import json
import tempfile
from pathlib import Path

from sqlmodel import SQLModel, create_engine

from ohmyproduct.db._session import set_engine
import ohmyproduct.db.models  # noqa: F401 - register SQLModel tables before create_all
from ohmyproduct.ipc import _handle


def call(method, params=None, request_id=1):
    payload = _handle({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params or {}})
    if "error" in payload:
        raise AssertionError(payload["error"])
    return payload["result"]


def main():
    engine = create_engine("sqlite:///:memory:")
    set_engine(engine)
    SQLModel.metadata.create_all(engine)

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "product"
        root.mkdir()
        project = call("project.open", {"path": str(root), "goal": "persist workflows"})
        project_id = project["projectId"]

        try:
            call("loop.run", {"projectId": project_id, "rootPath": str(root)})
        except AssertionError:
            # Missing API key is still a persisted blocked run, which is enough
            # to prove project.list restores workflow state from the database.
            pass

        projects = call("project.list")
        restored = next(row for row in projects if row["projectId"] == project_id)
        assert restored["latestLoop"], restored
        assert restored["latestLoop"]["state"] in {"blocked", "running", "success", "cancelled"}, restored

        run_id = restored["latestLoop"]["runId"]
        cancelled = call("loop.cancel", {"runId": run_id})
        assert cancelled["state"] == "cancelled", cancelled

        restored_after_cancel = next(row for row in call("project.list") if row["projectId"] == project_id)
        assert restored_after_cancel["latestLoop"]["state"] == "cancelled", restored_after_cancel

    print("project persistence regression checks passed")


if __name__ == "__main__":
    main()
