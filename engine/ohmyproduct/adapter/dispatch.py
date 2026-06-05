from __future__ import annotations
from typing import Literal
from .github import create_issue, create_pr_description
from .email import draft_email


DispatchTarget = Literal["github_issue", "pr_description", "email_draft", "task_only"]


def dispatch(
    target: DispatchTarget,
    title: str,
    body: str,
    dry_run: bool = True,
    **kwargs,
) -> dict:
    if target == "github_issue":
        repo = kwargs.get("repo", "")
        result = create_issue(repo, title, body, dry_run=dry_run)
        return {"target": target, "result": result if isinstance(result, dict) else vars(result)}
    if target == "pr_description":
        return {"target": target, "result": create_pr_description(title, body, kwargs.get("branch", "fix/omp"))}
    if target == "email_draft":
        return {"target": target, "result": draft_email(kwargs.get("to", ""), title, body)}
    # task_only
    return {"target": "task_only", "result": {"title": title, "body": body}}
