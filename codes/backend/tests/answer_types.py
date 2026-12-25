"""Holds every answer of the API against the type the pages read it as (codes/frontend/src/lib/dto).

`make types` runs it: the real app answers over an invented site (little_site.py), each answer is written down as a typed
value, and the TypeScript compiler says where the two sides differ. A key only one side knows is an error too.
"""

from __future__ import annotations

import json
import sys
from collections.abc import Iterator, Mapping
from typing import Any, Final

from api_examples import asks, reply_of
from app.enums import ApiCase
from app.settings import ROOT
from little_site import little_site

FILE: Final = ROOT / "tools" / "answers" / "answers.generated.ts"
TYPES: Final[Mapping[str, str]] = {
    "page": "Answers['{name}']",
    "search": "Answers['search']",
    "repo_part": "RepoAnswers['{name}']",
    "report": "ReportPage",
    "digest": "Digest",
    "growth": "Grown",
    "past_one": "Shifts",
    "runs_newest": "NewestRuns",
    "run_one": "OneRun",
    "run_log": "JobLog",
    "endpoints": "ApiList",
    "doc": "Doc",
    "sync_state": "SyncState",
    "refresh_state": "Reading",
    "health": "HealthAnswer",
    "health_ready": "HealthAnswer",
    "alike": "Alike",
    "alike_pair": "Beside",
    "notes": "Notes",
    "note_add": "Note",
    "alerts": "AlertState",
}
"""What the pages read an address as. One that is not here is a file, or nothing a page reads."""
FINE: Final = 300


def _without_commas(value: Any, path: str) -> Any:
    """A text with a comma, unquoted in a YAML file, ends early and leaves a key of its own with nothing in it. Said here, not hidden."""
    if isinstance(value, list):
        return [_without_commas(item, path) for item in value]
    if not isinstance(value, dict):
        return value
    lost = [key for key, item in value.items() if item is None and " " in key]
    for key in lost:
        print(f"warning: {path}: a text was cut at its comma, before {key!r}: put it in quotes", file=sys.stderr)
    return {key: _without_commas(item, path) for key, item in value.items() if key not in lost}


def _typed() -> Iterator[str]:
    """One line for each answer: its type and the whole of it."""
    with little_site() as site:
        listed = [ask for ask in asks(site.app("").openapi()) if ask[0] in TYPES and ask[2].case is not ApiCase.BANGLA]
        for index, (key, method, ask) in enumerate(listed):
            _, reply = reply_of(site, method, ask)
            if reply.status < FINE:
                name = ask.path.partition("?")[0].rpartition("/")[2]
                body = json.dumps(_without_commas(json.loads(reply.body), ask.path), ensure_ascii=False)
                yield f"/* {method.upper()} {ask.path} */\nexport const answer{index}: {TYPES[key].format(name=name)} = {body}\n"


def main() -> None:
    lines = list(_typed())
    names = sorted({kind.partition("[")[0] for kind in TYPES.values()})
    FILE.write_text(f"import type {{ {', '.join(names)} }} from '@/lib/dto'\n\n" + "\n".join(lines), encoding="utf-8")
    print(f"{len(lines)} answers to hold against the types of the pages")


if __name__ == "__main__":
    main()
