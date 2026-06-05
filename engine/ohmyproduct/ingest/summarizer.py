import hashlib
from pathlib import Path
from sqlmodel import Session, select
from ohmyproduct.db.models import OmpFileSummary
from .scanner import FileEntry

_KEY_EXTENSIONS = {".py", ".ts", ".tsx", ".js", ".jsx", ".md", ".rs", ".go", ".java"}


def summarize(entry: FileEntry, root: str, llm_invoke=None) -> str:
    fpath = Path(root) / entry.path
    try:
        text = fpath.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""

    lines = text.splitlines()
    if len(lines) < 200:
        return text

    if llm_invoke is None:
        return "\n".join(lines[:50]) + f"\n... ({len(lines)} lines total)"

    chunks = ["\n".join(lines[i:i+200]) for i in range(0, len(lines), 200)]
    summaries = []
    for chunk in chunks:
        result = llm_invoke(
            role="summarizer",
            messages=[{"role": "user", "content": f"Summarize this code chunk briefly:\n\n{chunk}"}],
        )
        summaries.append(result)
    return "\n---\n".join(summaries)


def summarize_with_cache(
    entry: FileEntry,
    root: str,
    snapshot_id: int,
    session: Session,
    llm_invoke=None,
) -> tuple[str, str]:
    """Return (summary, content_hash), persisting a new OmpFileSummary row for this snapshot."""
    fpath = Path(root) / entry.path
    try:
        file_bytes = fpath.read_bytes()
    except OSError:
        return "", entry.hash

    content_hash = hashlib.sha256(file_bytes).hexdigest()

    # Cache hit: reuse existing summary text, but still record a row for this snapshot.
    existing = session.exec(
        select(OmpFileSummary).where(OmpFileSummary.content_hash == content_hash).limit(1)
    ).first()

    if existing is not None:
        summary = existing.summary
    else:
        summary = summarize(entry, root, llm_invoke)

    lines_count = len(file_bytes.decode("utf-8", errors="replace").splitlines())
    row = OmpFileSummary(
        snapshot_id=snapshot_id,
        path=entry.path,
        summary=summary,
        ref_start=0,
        ref_end=lines_count,
        content_hash=content_hash,
    )
    session.add(row)

    return summary, content_hash


def pick_key_files(entries: list[FileEntry], max_files: int = 30) -> list[FileEntry]:
    """Return up to max_files entries filtered to key source extensions, sorted by size desc."""
    filtered = [e for e in entries if Path(e.path).suffix.lower() in _KEY_EXTENSIONS]
    filtered.sort(key=lambda e: e.size, reverse=True)
    return filtered[:max_files]
