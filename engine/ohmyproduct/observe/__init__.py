from pathlib import Path
from .models import ObservationInput, UIObservation, VisionFinding
from .browser import capture
from .vision import analyze


async def run_observation(input: ObservationInput, output_dir: Path, openai_client) -> UIObservation:
    try:
        observation = await capture(input, output_dir)
        observation.vision_findings = await analyze(observation, openai_client)
        return observation
    except Exception:
        return UIObservation(url=input.url, runtime_unavailable=True)


__all__ = ["run_observation", "ObservationInput", "UIObservation", "VisionFinding"]
