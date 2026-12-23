"""How the values of a choice look on the page: an icon or a picture, and the colour the scoring gives a band."""

from __future__ import annotations

from typing import Final

from app.enums import RunResult, Status, Strength, Tone
from app.modules.reports.columns import Facts, Labels

RESULT: Final[dict[str, tuple[str, Tone]]] = {
    RunResult.PASSED: ("s-pass", Tone.GREEN),
    RunResult.FAILED: ("s-fail", Tone.RED),
    RunResult.STOPPED: ("pause", Tone.GREY),
    RunResult.RUNNING: ("play", Tone.BLUE),
}
BAND: Final[dict[str, str]] = {Tone.GREEN: "medal", Tone.BLUE: "passed", Tone.AMBER: "gauge", Tone.RED: "flag", Tone.GREY: "tag"}
"""The same as BAND_ICON in codes/frontend/src/lib/results.ts: a band has one icon on every page."""


def icons(facts: Facts) -> dict[str, Labels]:
    tools = {key: tool["icon"] for key, tool in facts.tools.items()}
    bands = {band["title"]: BAND.get(band.get("tone", Tone.GREY), "medal") for module in facts.modules for band in module["scoring"]["bands"]}
    models = {one["model"]: facts.makers.get(one["maker"], {}).get("icon", "chip") for repo in facts.repos.values() for one in repo.get("models", [])}
    return {
        "tool": tools,
        "maker": {key: maker["icon"] for key, maker in facts.makers.items()},
        "model": models,
        "named": models,
        "claim": {"link": "link", "path": "folder", "command": "terminal"},
        "assistant": tools,
        "method": tools,
        "hinted": tools,
        "stack": {key: tech["icon"] for key, tech in facts.techs.items()},
        "role": facts.pictures.get("kinds", {}),
        "item": facts.pictures.get("items", {}),
        "category": facts.pictures.get("categories", {}),
        "language": {name: one["icon"] for name, one in facts.languages.items()},
        "event": facts.pictures.get("events", {}),
        "status": {status.value: f"s-{status}" for status in Status},
        "passed": {"yes": "s-pass", "no": "s-fail"},
        "tested": {"yes": "it-test"},
        "ai": {"yes": "spark"},
        "band": bands,
        "result": {result: icon for result, (icon, _) in RESULT.items()},
    }


def tones(facts: Facts) -> dict[str, Labels]:
    scorings = [module["scoring"] for module in facts.modules]
    return {
        "band": {band["title"]: band.get("tone", "grey") for scoring in scorings for band in scoring["bands"]},
        "category": {key: one.get("tone", "grey") for scoring in scorings for key, one in scoring["categories"].items()},
        "result": {result: tone.value for result, (_, tone) in RESULT.items()},
        "sure": {Strength.SURE: Tone.GREEN, Strength.LIKELY: Tone.BLUE, Strength.HINT: Tone.GREY},
    }
