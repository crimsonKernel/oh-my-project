from __future__ import annotations
import os
from dataclasses import dataclass
from typing import Optional


@dataclass
class GitHubIssue:
    number: int
    url: str
    title: str


def create_issue(
    repo: str,  # "owner/repo"
    title: str,
    body: str,
    labels: list[str] | None = None,
    dry_run: bool = True,
) -> GitHubIssue | dict:
    """Create a GitHub issue. dry_run=True returns the payload without calling the API."""
    payload = {"title": title, "body": body, "labels": labels or []}
    if dry_run:
        return {"dry_run": True, "would_create": payload, "repo": repo}

    import urllib.request, json
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("OMP_GITHUB_TOKEN")
    if not token:
        raise ValueError("GITHUB_TOKEN not set")

    data = json.dumps(payload).encode()
    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo}/issues",
        data=data,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
        },
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        result = json.loads(resp.read())
    return GitHubIssue(number=result["number"], url=result["html_url"], title=result["title"])


def create_pr_description(title: str, body: str, branch: str, base: str = "main") -> dict:
    """Generate a PR description dict (no API call — owner pastes this)."""
    return {"title": title, "body": body, "head": branch, "base": base}
