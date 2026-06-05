from __future__ import annotations
import asyncio
import json
import os
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Optional


async def signal_file_diff(scope_paths: list[str], project_root: Path, created_at: datetime) -> dict:
    modified = []
    ts = created_at.timestamp()
    for rel in scope_paths:
        p = project_root / rel
        if p.exists() and os.path.getmtime(p) > ts:
            modified.append(rel)
    status = "pass" if modified else "fail"
    return {"kind": "file_diff", "status": status, "ref": modified}


async def signal_docs_coverage(spec: dict, project_root: Path) -> dict:
    title = spec.get("capability_title", "")
    docs_dir = project_root / spec.get("docs_dir", "docs")
    found = False
    if docs_dir.exists():
        for f in docs_dir.rglob("*.md"):
            if title.lower() in f.read_text(errors="ignore").lower():
                found = True
                break
    return {"kind": "docs_coverage", "status": "pass" if found else "fail", "ref": str(docs_dir)}


def _detect_build_cmd(project_root: Path) -> Optional[str]:
    pkg = project_root / "package.json"
    if pkg.exists():
        data = json.loads(pkg.read_text())
        scripts = data.get("scripts", {})
        if "build" in scripts:
            return "npm run build"
    if (project_root / "Makefile").exists():
        return "make build"
    return None


def _detect_test_cmd(project_root: Path) -> Optional[str]:
    pkg = project_root / "package.json"
    if pkg.exists():
        data = json.loads(pkg.read_text())
        scripts = data.get("scripts", {})
        if "test" in scripts:
            return "npm test"
    if (project_root / "Makefile").exists():
        return "make test"
    if (project_root / "pyproject.toml").exists():
        return "pytest"
    return None


def _run_cmd(cmd: str, cwd: Path, timeout: int) -> dict:
    try:
        result = subprocess.run(
            cmd, shell=True, cwd=cwd, capture_output=True, text=True, timeout=timeout
        )
        status = "pass" if result.returncode == 0 else "fail"
        return {"status": status, "ref": result.stdout[-500:] + result.stderr[-500:]}
    except subprocess.TimeoutExpired:
        return {"status": "fail", "ref": "timeout"}
    except Exception as e:
        return {"status": "fail", "ref": str(e)}


async def signal_build(spec: dict, project_root: Path, timeout: int) -> dict:
    cmd = spec.get("command") or _detect_build_cmd(project_root)
    if not cmd:
        return {"kind": "build", "status": "skip", "ref": "no build command found"}
    r = await asyncio.get_event_loop().run_in_executor(None, _run_cmd, cmd, project_root, timeout)
    return {"kind": "build", **r}


async def signal_test(spec: dict, project_root: Path, timeout: int) -> dict:
    cmd = spec.get("command") or _detect_test_cmd(project_root)
    if not cmd:
        return {"kind": "test", "status": "skip", "ref": "no test command found"}
    r = await asyncio.get_event_loop().run_in_executor(None, _run_cmd, cmd, project_root, timeout)
    return {"kind": "test", **r}


async def signal_playwright(spec: dict, observation_url: Optional[str], timeout: int) -> dict:
    url = spec.get("url") or observation_url
    if not url:
        return {"kind": "playwright", "status": "skip", "ref": "no url"}
    try:
        from playwright.async_api import async_playwright
        errors = []
        async with async_playwright() as p:
            browser = await p.chromium.launch()
            page = await browser.new_page()
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
            await page.goto(url, timeout=timeout * 1000)
            await page.wait_for_timeout(2000)
            await browser.close()
        status = "pass" if not errors else "fail"
        return {"kind": "playwright", "status": status, "ref": errors[:5]}
    except Exception as e:
        return {"kind": "playwright", "status": "fail", "ref": str(e)}


async def signal_vision_diff(spec: dict, project_root: Path, openai_client) -> dict:
    old_path = spec.get("old_screenshot")
    new_path = spec.get("new_screenshot")
    if not old_path or not new_path:
        return {"kind": "vision_diff", "status": "skip", "ref": "missing screenshots"}
    import base64
    def _read_b64(p):
        return base64.b64encode(Path(p).read_bytes()).decode()
    try:
        old_b64 = _read_b64(old_path)
        new_b64 = _read_b64(new_path)
        resp = await openai_client.chat.completions.create(
            model="gpt-4o",
            messages=[{
                "role": "user",
                "content": [
                    {"type": "text", "text": f"Did the visual issue '{spec.get('issue', '')}' improve? Answer: improved / unchanged / worse"},
                    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{old_b64}"}},
                    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{new_b64}"}},
                ],
            }],
        )
        answer = resp.choices[0].message.content.lower()
        status = "pass" if "improved" in answer else "fail"
        return {"kind": "vision_diff", "status": status, "ref": answer}
    except Exception as e:
        return {"kind": "vision_diff", "status": "fail", "ref": str(e)}


async def signal_acceptance(spec: dict, acceptance_criteria: list[str], openai_client) -> dict:
    evidence = spec.get("evidence", "")
    if not acceptance_criteria:
        return {"kind": "acceptance", "status": "skip", "ref": "no criteria"}
    try:
        resp = await openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{
                "role": "user",
                "content": (
                    f"Evidence: {evidence}\n\n"
                    f"Acceptance criteria:\n" + "\n".join(f"- {c}" for c in acceptance_criteria) +
                    "\n\nFor each criterion, respond pass or fail. "
                    'JSON: {"results": [{"criterion": "...", "status": "pass|fail"}]}'
                ),
            }],
            response_format={"type": "json_object"},
        )
        data = json.loads(resp.choices[0].message.content)
        results = data.get("results", [])
        passed = sum(1 for r in results if r.get("status") == "pass")
        status = "pass" if passed == len(results) else ("partial" if passed > 0 else "fail")
        return {"kind": "acceptance", "status": status, "ref": results}
    except Exception as e:
        return {"kind": "acceptance", "status": "fail", "ref": str(e)}
