"""Prompt loader. Reads system prompts from .md files alongside this module."""
from pathlib import Path
from functools import lru_cache

_PROMPTS_DIR = Path(__file__).parent


@lru_cache(maxsize=8)
def load(name: str) -> str:
    """Load a prompt by name (e.g. 'desire' -> desire.md)."""
    path = _PROMPTS_DIR / f"{name}.md"
    if not path.exists():
        raise FileNotFoundError(f"Prompt not found: {path}")
    return path.read_text(encoding="utf-8")


DESIRE = load("desire")
PAIN = load("pain")
PAIN_SECOND = load("pain_second")
FEEDBACK = load("feedback")
