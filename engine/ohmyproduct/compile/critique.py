from __future__ import annotations
import json
from ohmyproduct.reason.artifacts import CompiledTask


async def run_critique(compiled: CompiledTask, openai_client) -> list[str]:
    resp = await openai_client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {
                "role": "user",
                "content": (
                    f"Review this code-agent task prompt for executability:\n\n"
                    f"Title: {compiled.title}\n"
                    f"Prompt: {compiled.prompt}\n"
                    f"Acceptance criteria: {compiled.acceptance_criteria}\n\n"
                    "List any blockers that would prevent a code agent from executing this. "
                    "Respond with JSON: {\"blockers\": [\"...\"]}"
                ),
            }
        ],
        response_format={"type": "json_object"},
    )
    data = json.loads(resp.choices[0].message.content)
    return data.get("blockers", [])
