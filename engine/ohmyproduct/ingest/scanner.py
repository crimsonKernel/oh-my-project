import hashlib
import os
from pathlib import Path
from dataclasses import dataclass, field

SKIP_DIRS = {".git", "node_modules", "__pycache__", ".venv", "venv", "dist", "build", ".next", "target"}


@dataclass
class FileEntry:
    path: str
    mtime: float
    hash: str
    size: int


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def scan(root: str, prev: dict[str, FileEntry] | None = None) -> tuple[list[FileEntry], str]:
    root_path = Path(root)
    entries: list[FileEntry] = []

    for dirpath, dirnames, filenames in os.walk(root_path):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fname in filenames:
            fpath = Path(dirpath) / fname
            try:
                stat = fpath.stat()
                rel = str(fpath.relative_to(root_path))
                mtime = stat.st_mtime

                if prev and rel in prev and prev[rel].mtime == mtime:
                    entries.append(prev[rel])
                else:
                    entries.append(FileEntry(
                        path=rel,
                        mtime=mtime,
                        hash=_sha256(fpath),
                        size=stat.st_size,
                    ))
            except (OSError, PermissionError):
                continue

    tree_hash = hashlib.sha256(
        "\n".join(sorted(f"{e.path}:{e.hash}" for e in entries)).encode()
    ).hexdigest()

    return entries, tree_hash
