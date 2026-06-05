from typing import Literal
from pydantic import BaseModel


class ObservationInput(BaseModel):
    url: str
    mobile: bool = True


class VisionFinding(BaseModel):
    check: str
    severity: Literal["ok", "warn", "fail"]
    detail: str
    screenshot_ref: str


class UIObservation(BaseModel):
    url: str
    screenshots: list[str] = []
    dom_outline: str = ""
    console_errors: list[str] = []
    network_errors: list[str] = []
    vision_findings: list[VisionFinding] = []
    runtime_unavailable: bool = False
