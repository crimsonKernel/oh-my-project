import base64
import json
from pathlib import Path
from .models import UIObservation, VisionFinding

_CHECKLIST = [
    "Does the first screen communicate the product value?",
    "Is the primary action clear?",
    "Is the core path visible and usable?",
    "Are there placeholders, dead buttons, empty states, or broken flows?",
    "Does UI behavior match the stated product goal?",
]

_MOBILE_CHECK = "Is mobile layout usable?"

_SCHEMA = {
    "type": "object",
    "properties": {
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "check": {"type": "string"},
                    "severity": {"type": "string", "enum": ["ok", "warn", "fail"]},
                    "detail": {"type": "string"},
                },
                "required": ["check", "severity", "detail"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["findings"],
    "additionalProperties": False,
}


def _encode(path: str) -> str:
    return base64.b64encode(Path(path).read_bytes()).decode()


async def analyze(observation: UIObservation, openai_client) -> list[VisionFinding]:
    if observation.runtime_unavailable:
        return []

    findings: list[VisionFinding] = []

    for screenshot in observation.screenshots:
        is_mobile = "mobile" in Path(screenshot).stem
        checks = _CHECKLIST + ([_MOBILE_CHECK] if is_mobile else [])
        checklist_text = "\n".join(f"{i+1}. {c}" for i, c in enumerate(checks))

        try:
            resp = await openai_client.chat.completions.create(
                model="gpt-4o",
                response_format={
                    "type": "json_schema",
                    "json_schema": {"name": "findings", "strict": True, "schema": _SCHEMA},
                },
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "text",
                                "text": (
                                    f"Evaluate this {'mobile' if is_mobile else 'desktop'} UI screenshot "
                                    f"against each checklist item. Return a finding for every item.\n\n"
                                    f"Checklist:\n{checklist_text}"
                                ),
                            },
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:image/png;base64,{_encode(screenshot)}"},
                            },
                        ],
                    }
                ],
                max_tokens=1024,
            )
            data = json.loads(resp.choices[0].message.content)
            for f in data.get("findings", []):
                findings.append(
                    VisionFinding(
                        check=f["check"],
                        severity=f["severity"],
                        detail=f["detail"],
                        screenshot_ref=screenshot,
                    )
                )
        except Exception:
            pass

    return findings
