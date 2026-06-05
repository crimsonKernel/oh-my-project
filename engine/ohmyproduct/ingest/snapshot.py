from dataclasses import dataclass, field
from .scanner import FileEntry


@dataclass
class ProjectSnapshot:
    project_id: int
    root: str
    mode: str  # full | incremental
    file_tree: list[FileEntry]
    file_tree_hash: str
    key_file_summaries: dict[str, str] = field(default_factory=dict)
    recent_change_summary: str = ""


def build(project_id: int, root: str, entries: list[FileEntry], tree_hash: str,
          mode: str = "full", summaries: dict[str, str] | None = None,
          change_summary: str = "") -> ProjectSnapshot:
    return ProjectSnapshot(
        project_id=project_id,
        root=root,
        mode=mode,
        file_tree=entries,
        file_tree_hash=tree_hash,
        key_file_summaries=summaries or {},
        recent_change_summary=change_summary,
    )
