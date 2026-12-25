"""The examples of the API page: each is asked of the real app over an invented site (little_site.py) and kept as it answered.

`make api-examples` writes them to resources/api/examples.json. test_api.py asks again and says when an answer changed its
status, its headers or its shape, so the page can never tell something the API no longer does.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import re
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass, field, replace
from typing import Any, Final

from app.contracts import Json
from app.enums import ApiCase, CollectionName, DigestName, PageName
from app.settings import TRAINER_HEADER
from app.support.examples import FILE, NO_BODY
from fastapi import FastAPI
from little_site import KEY, NOTE, LittleSite, little_site
from serve import HEADER

type Headers = Mapping[str, str]

PAGE: Final[Headers] = {HEADER: "1"}
NUMBER: Final = "7f3a91c2b8d40e65"
KEPT: Final = ("Content-Type", "Cache-Control", "ETag", "Retry-After", "Content-Disposition", "X-Request-ID")
"""The headers a caller has a use for. The rest is the same on every answer."""
SAMPLES: Final[Mapping[str, str]] = {"learner": "learner-1", "run": "102", "job": "501", "form": "csv", "key": "readme", "part": "refs", "other": "learner-2", "note": NOTE, "ref": "main", "path": "docs/logo.svg"}
OWN: Final[Mapping[tuple[str, str], str]] = {
    ("page", "name"): PageName.SITE,
    ("report", "name"): "learners",
    ("report_file", "name"): "learners",
    ("digest", "name"): DigestName.GROUP,
    ("digest_file", "name"): DigestName.GROUP,
    ("digest_file", "form"): "md",
    ("collection", "name"): CollectionName.HTTP,
    ("bundle_file", "names"): "learners,ai",
    ("bundle_file", "form"): "json",
    ("document_file", "name"): "results",
    ("document_file", "form"): "txt",
    ("deadline", "until"): "2027-01-10T18:00:00Z",
}
"""A sample that only one address takes."""
FAULT: Final = {"kind": "card", "card": "marks", "page": "results", "why": "TypeError: rows is not iterable", "build": "18f3c3f5", "source": "index.js:12:345", "lang": "en", "screen": "1440x900"}


@dataclass(frozen=True, slots=True)
class Ask:
    case: ApiCase
    path: str
    about: str = ""
    """Which of several answers of one kind it is: a page, a part, a file type."""
    site: str = ""
    """How the site stands: words of little_site.py. "again" asks once before it turns that way."""
    headers: Headers = field(default_factory=dict)
    body: Json | None = None
    times: int = 1


@dataclass(frozen=True, slots=True)
class Reply:
    status: int
    headers: Headers
    body: bytes


def send(app: FastAPI, method: str, path: str, headers: Headers, body: bytes = b"") -> Reply:
    """One question to the app itself: no socket, no client library."""
    where, _, query = path.partition("?")
    told: dict[str, Any] = {"status": 0, "headers": {}, "body": b""}
    named = {"Host": "127.0.0.1:8770", **headers, **({"Content-Length": str(len(body))} if body else {})}
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "scheme": "http",
        "server": ("127.0.0.1", 8770),
        "path": where,
        "raw_path": where.encode(),
        "query_string": query.encode(),
        "headers": [(name.lower().encode(), value.encode()) for name, value in named.items()],
    }

    async def receive() -> Json:
        return {"type": "http.request", "body": body, "more_body": False}

    async def answer(message: Any) -> None:
        if message["type"] == "http.response.start":
            told["status"] = message["status"]
            told["headers"] = {name.decode().lower(): value.decode() for name, value in message["headers"]}
        told["body"] += message.get("body", b"")

    asyncio.run(app(scope, receive, answer))
    return Reply(told["status"], told["headers"], told["body"])


def _filled(path: str, key: str, changed: Mapping[str, str] | None = None) -> str:
    def one(found: re.Match[str]) -> str:
        name = found[1]
        return (changed or {}).get(name) or OWN.get((key, name)) or SAMPLES[name]

    return re.sub(r"\{(\w+)(?::path)?\}", one, path)


def usual(key: str, method: str, path: str, about: Json) -> Iterator[Ask]:
    """What can be asked of any address, by what its description says it answers."""
    params = {param["name"]: param for param in about.get("parameters", [])}
    needed = [name for name, param in params.items() if param["in"] == "query" and param["required"]]
    query = "&".join([*(f"{name}={OWN.get((key, name)) or SAMPLES[name]}" for name in needed)])
    asked = _filled(path, key) + (f"?{query}" if query else "")
    plain = Ask(ApiCase.READY, asked, headers=PAGE if method == "post" else {})
    if method == "post":
        yield replace(plain, case=ApiCase.STRANGER, headers={})
        return
    yield plain
    if "304" in about["responses"]:
        yield replace(plain, case=ApiCase.SAME)
    if "lang" in params:
        yield replace(plain, case=ApiCase.BANGLA, path=f"{asked}{'&' if query else '?'}lang=bn")
    closed = next((name for name, param in params.items() if param["in"] == "path" and ("$ref" in param["schema"] or param["schema"].get("type") == "integer")), None)
    if closed:
        yield replace(plain, case=ApiCase.VALUE, path=_filled(path, key, {closed: "nothing"}) + (f"?{query}" if query else ""))
    elif "lang" in params:
        yield replace(plain, case=ApiCase.VALUE, path=f"{asked}?lang=nothing")
    if "404" in about["responses"] and "learner" in params:
        yield replace(plain, case=ApiCase.UNKNOWN, path=_filled(path, key, {"learner": "nobody"}) + (f"?{query}" if query else ""))
    if needed:
        yield replace(plain, case=ApiCase.NEEDED, path=_filled(path, key))


NOTE_SAID: Final = {"learner": "learner-1", "text": "Asked for a second look at the tests."}


def _door(path: str) -> list[Ask]:
    """How an address of the trainer's part answers whoever has no key, and too many who guess it."""
    guess = {TRAINER_HEADER: "not-the-key-at-all"}
    return [
        Ask(ApiCase.READY, path, site="key", headers={TRAINER_HEADER: KEY}),
        Ask(ApiCase.LOCKED, path, site="key"),
        Ask(ApiCase.OFTEN, path, site="key", headers=guess, times=21),
        Ask(ApiCase.UNKNOWN, path, "off", site="served"),
    ]


def _posted(path: str, body: Json | None) -> list[Ask]:
    guess = {**PAGE, TRAINER_HEADER: "not-the-key-at-all"}
    return [
        Ask(ApiCase.READY, path, headers=PAGE, body=body),
        Ask(ApiCase.STRANGER, path, body=body),
        Ask(ApiCase.LOCKED, path, site="key", headers=PAGE, body=body),
        Ask(ApiCase.OFTEN, path, site="key", headers=guess, body=body, times=21),
    ]


def _parts() -> Iterator[Ask]:
    """Every part of a repo has an answer of its own."""
    asked = {
        "refs": "",
        "tree": "ref=main",
        "latest": "ref=main",
        "text": "ref=main&path=api/main.py",
        "commits": "ref=main&per=2",
        "commit": "ref=idea",
        "compare": "base=main&ref=idea",
        "graph": "",
        "blame": "ref=idea&path=api/main.py",
        "search": "ref=main&q=two",
        "work": "ref=idea",
        "origins": "",
    }
    for part, query in asked.items():
        yield Ask(ApiCase.READY, f"/api/repos/learner-1/{part}" + (f"?{query}" if query else ""), part)


MORE: Final[Mapping[str, Sequence[Ask]]] = {
    "health": [Ask(ApiCase.SPARE, "/api/health", site="spare"), Ask(ApiCase.DOWN, "/api/health", site="down")],
    "health_ready": [Ask(ApiCase.DOWN, "/api/health/ready", site="down")],
    "sync_off": [Ask(ApiCase.OFF, "/api/sync", site="off")],
    "sync_start": [Ask(ApiCase.STARTED, "/api/sync", headers=PAGE), Ask(ApiCase.BUSY, "/api/sync", site="busy", headers=PAGE)],
    "refresh": [Ask(ApiCase.STARTED, "/api/refresh", headers=PAGE), Ask(ApiCase.OFTEN, "/api/refresh", site="often", headers=PAGE)],
    "fault": [
        Ask(ApiCase.STRANGER, "/api/faults", body=FAULT),
        Ask(ApiCase.NOTED, "/api/faults", headers=PAGE, body=FAULT),
        Ask(ApiCase.BODY, "/api/faults", headers=PAGE, body={**FAULT, "who": "learner-1"}),
        Ask(ApiCase.LONG, "/api/faults", headers=PAGE, body={**FAULT, "why": "a" * 16_000}),
        Ask(ApiCase.OFTEN, "/api/faults", headers=PAGE, body=FAULT, times=31),
    ],
    "report": [
        Ask(ApiCase.READY, "/api/reports/learners", "learners"),
        Ask(ApiCase.READY, "/api/reports/commits?group=kind&measure=added", "group"),
        Ask(ApiCase.READY, "/api/reports/commits?board=kind", "board"),
        Ask(ApiCase.EMPTY, "/api/reports/learners?q=nobody"),
        Ask(ApiCase.PAST_END, "/api/reports/learners?page=9"),
        Ask(ApiCase.FILTER, "/api/reports/learners?sort=nothing"),
    ],
    "report_file": [
        Ask(ApiCase.HIDDEN, "/api/reports/learners/file.csv?unseen=person"),
        Ask(ApiCase.READY, "/api/reports/learners/file.csv?cols=learner,percent,band&unseen=off", "csv"),
        Ask(ApiCase.READY, "/api/reports/learners/file.md?cols=learner,percent,band&unseen=off", "md"),
        Ask(ApiCase.READY, "/api/reports/learners/file.xlsx?unseen=off", "xlsx"),
        Ask(ApiCase.EMPTY, "/api/reports/learners/file.csv?cols=learner,percent&q=nobody&unseen=off"),
        Ask(ApiCase.FILTER, "/api/reports/learners/file.csv?is.nothing=one&unseen=off"),
    ],
    "digest": [
        Ask(ApiCase.READY, "/api/digests/group", "group"),
        Ask(ApiCase.READY, "/api/digests/student?of=learner-1", "student"),
        Ask(ApiCase.UNKNOWN, "/api/digests/student?of=nobody"),
    ],
    "digest_file": [
        Ask(ApiCase.HIDDEN, "/api/digests/group/file.md?unseen=person"),
        Ask(ApiCase.READY, "/api/digests/group/file.md?unseen=off", "md"),
        Ask(ApiCase.READY, "/api/digests/student/file.json?of=learner-1&unseen=off", "json"),
        Ask(ApiCase.READY, "/api/digests/group/file.pdf?unseen=off", "pdf"),
        Ask(ApiCase.UNKNOWN, "/api/digests/student/file.md?of=nobody&unseen=off"),
    ],
    "document_file": [
        Ask(ApiCase.HIDDEN, "/api/documents/results/file.md?unseen=person"),
        Ask(ApiCase.READY, "/api/documents/questions/file.md", "md"),
        Ask(ApiCase.READY, "/api/documents/results/file.pdf?unseen=off", "pdf"),
        Ask(ApiCase.UNKNOWN, "/api/documents/results/file.md?of=nobody&unseen=off"),
        Ask(ApiCase.VALUE, "/api/documents/questions/file.md?until=soon"),
    ],
    "deadline": [
        Ask(ApiCase.UNKNOWN, "/api/documents/deadline.ics?until=2027-01-10T18:00:00Z&module=nothing"),
        Ask(ApiCase.VALUE, "/api/documents/deadline.ics?until=soon"),
    ],
    "bundle_file": [
        Ask(ApiCase.HIDDEN, "/api/bundle/file.json?names=learners,ai&unseen=person"),
        Ask(ApiCase.READY, "/api/bundle/file.json?names=learners,ai&unseen=off", "json"),
        Ask(ApiCase.READY, "/api/bundle/file.csv?names=learners,ai&unseen=off", "csv"),
        Ask(ApiCase.FILTER, "/api/bundle/file.json?names=learners,nothing&unseen=off"),
    ],
    "repo_raw": [Ask(ApiCase.DOWN, "/api/repos/learner-1/raw?ref=main&path=docs/logo.svg", site="mute"), Ask(ApiCase.READY, "/api/repos/learner-1/raw?ref=main&path=docs/logo.svg", "svg"), Ask(ApiCase.READY, "/api/repos/learner-1/raw?ref=main&path=docs/logo.png", "png")],
    "repo_part": [
        *_parts(),
        Ask(ApiCase.EMPTY, "/api/repos/learner-1/search?ref=main&q=nothing"),
        Ask(ApiCase.PAST_END, "/api/repos/learner-1/commits?ref=main&page=99"),
        Ask(ApiCase.UNKNOWN, "/api/repos/learner-1/tree?ref=gone", "ref"),
        Ask(ApiCase.DOWN, "/api/repos/learner-1/tree?ref=main", site="mute"),
    ],
    "growth": [
        Ask(ApiCase.READY, "/api/growth/learner-1", "main"),
        Ask(ApiCase.READY, "/api/growth/learner-1?ref=idea", "idea"),
        Ask(ApiCase.VALUE, "/api/growth/learner-1?ref=nothing"),
    ],
    "runs_newest": [Ask(case, "/api/runs/learner-1", site=site) for case, site in ((ApiCase.OLD, "again old"), (ApiCase.LIMIT, "again limit"), (ApiCase.GONE, "gone"))],
    "run_one": [Ask(ApiCase.LIMIT, "/api/runs/learner-1/101", site="limit"), Ask(ApiCase.GONE, "/api/runs/learner-1/999", site="gone")],
    "run_log": [
        Ask(ApiCase.READY, "/api/runs/learner-1/jobs/501/log", site="signed"),
        Ask(ApiCase.SIGN_IN, "/api/runs/learner-1/jobs/501/log"),
        Ask(ApiCase.GONE, "/api/runs/learner-1/jobs/999/log", site="signed gone"),
    ],
    "alike": _door("/api/trainer/alike"),
    "alike_pair": [
        *_door("/api/trainer/alike/learner-1/learner-2"),
        Ask(ApiCase.UNKNOWN, "/api/trainer/alike/learner-1/nobody"),
        Ask(ApiCase.DOWN, "/api/trainer/alike/learner-1/learner-2", site="mute"),
    ],
    "notes": _door("/api/trainer/notes"),
    "alerts": _door("/api/trainer/alerts"),
    "note_add": [
        *_posted("/api/trainer/notes", NOTE_SAID),
        Ask(ApiCase.UNKNOWN, "/api/trainer/notes", headers=PAGE, body={**NOTE_SAID, "learner": "nobody"}),
        Ask(ApiCase.BODY, "/api/trainer/notes", headers=PAGE, body={**NOTE_SAID, "text": ""}),
        Ask(ApiCase.LONG, "/api/trainer/notes", headers=PAGE, body={**NOTE_SAID, "text": "a" * 16_000}),
    ],
    "note_remove": [
        *_posted(f"/api/trainer/notes/{NOTE}/remove", None),
        Ask(ApiCase.UNKNOWN, "/api/trainer/notes/nothing/remove", headers=PAGE),
    ],
    "doc": [Ask(ApiCase.UNKNOWN, "/api/docs/nothing")],
    "page": [
        *(Ask(ApiCase.READY, f"/api/{name}", name) for name in PageName),
        Ask(ApiCase.WAITING, "/api/activity", site="waiting"),
        Ask(ApiCase.OFF, "/api/host", site="alone"),
        Ask(ApiCase.FAULTY, "/api/site", site="faulty"),
    ],
    "collection": [Ask(ApiCase.READY, f"/api/collections/{name}", name) for name in CollectionName],
}
"""What only some addresses have. A plain answer here stands for the usual one."""
ANYWHERE: Final = (Ask(ApiCase.WRONG_HOST, "/api/site", headers={"Host": "somewhere.example"}), Ask(ApiCase.BROKE, "/api/site", site="broke"))


def asks(schema: Json) -> Iterator[tuple[str, str, Ask]]:
    for path, methods in schema["paths"].items():
        for method, about in methods.items():
            key = about["operationId"]
            more = MORE.get(key, ())
            own = {(ask.case, ask.about) for ask in more}
            plain = any(ask.case is ApiCase.READY for ask in more)
            for ask in usual(key, method, path, about):
                if not (ask.case is ApiCase.READY and plain) and (ask.case, ask.about) not in own:
                    yield key, method, ask
            yield from ((key, method, ask) for ask in more if ask.site != "off")


def reply_of(site: LittleSite, method: str, ask: Ask) -> tuple[Ask, Reply]:
    """The answer, and what was asked in full: a tag is known only after a first answer."""
    app = site.app(ask.site)
    headers = dict(ask.headers)
    body = json.dumps(ask.body).encode() if ask.body else b""
    if body:
        headers["Content-Type"] = "application/json"
    if "again" in ask.site:
        send(app, method, ask.path, headers)
    site.turn(ask.site)
    if ask.case is ApiCase.SAME:
        headers["If-None-Match"] = send(app, method, ask.path, headers).headers["etag"]
    for _ in range(ask.times - 1):
        send(app, method, ask.path, headers, body)
    return replace(ask, headers=headers), send(app, method, ask.path, headers, body)


MOST_LINES: Final = 18
MOST_TEXT: Final = 140
FEW: Final = 4
KEYS: Final = (40, 12, 10, 6, 4, 3)
"""How many keys of an object are shown, by how deep it lies."""
OF_ITSELF: Final = (40, 3, 5, 4, 3, 2)
"""The same for the addresses that tell about the API: enough to see how they are built."""
ITEMS: Final = (2, 2, 2, 1)


def _least(table: Sequence[int], depth: int) -> int:
    return table[min(depth, len(table) - 1)]


def trimmed(value: Any, keys: Sequence[int] = KEYS, depth: int = 0) -> tuple[Any, bool]:
    """Short enough to read: the first of a list, the first keys of a long object, the start of a text. True when cut."""
    if isinstance(value, str):
        return (f"{value[:MOST_TEXT].rstrip()}…", True) if len(value) > MOST_TEXT else (value, False)
    if isinstance(value, list):
        short = len(value) <= FEW and not any(isinstance(item, list | dict) for item in value)
        most = FEW if short else _least(ITEMS, depth)
        kept = [trimmed(item, keys, depth + 1) for item in value[:most]]
        return [item for item, _ in kept], len(value) > most or any(cut for _, cut in kept)
    if isinstance(value, dict):
        most = _least(keys, depth)
        named = {key: trimmed(item, keys, depth + 1) for key, item in list(value.items())[:most]}
        return {key: item for key, (item, _) in named.items()}, len(value) > most or any(cut for _, cut in named.values())
    return value, False


def _body(reply: Reply, keys: Sequence[int]) -> tuple[Any, bool]:
    media = reply.headers.get("content-type", "")
    if not reply.body:
        return NO_BODY, False
    if media.startswith("application/json"):
        return trimmed(json.loads(reply.body), keys)
    try:
        lines = reply.body.decode("utf-8-sig").splitlines()
    except UnicodeDecodeError:
        return NO_BODY, False
    return "\n".join(lines[:MOST_LINES]) + "\n", len(lines) > MOST_LINES


SMALL: Final = 2000
WHOLE: Final = ("health", "health_ready")
"""Shown to the end: any part of the site may be the one that is down."""


def _steady(ask: Ask, headers: Mapping[str, str]) -> dict[str, str]:
    """A number and a tag that stay as they are: the real ones change with every question and every word of the site."""
    tag = f'"{hashlib.sha256(ask.path.encode()).hexdigest()[:20]}"'
    stays = {"X-Request-ID": NUMBER, "ETag": tag, "If-None-Match": tag}
    return {name: stays.get(name, value) for name, value in headers.items()}


def example(key: str, method: str, ask: Ask, reply: Reply) -> Json:
    body, cut = _body(reply, OF_ITSELF if key in ("openapi", "endpoints", "collection") else KEYS)
    told = {name: reply.headers[name.lower()] for name in KEPT if name.lower() in reply.headers}
    if key in WHOLE:
        body, cut = json.loads(reply.body), False
    if ask.case is ApiCase.BROKE:
        body = {"detail": "broke", "fault": NUMBER}
    sent = {name: value for name, value in ask.headers.items() if name != "Host" or ask.case is ApiCase.WRONG_HOST}
    given = ask.body if not ask.body or ask.case is not ApiCase.LONG else {**ask.body, "why": "aaaa…"}
    return {
        "case": ask.case.value,
        "about": ask.about,
        "status": reply.status,
        "asked": {"method": method.upper(), "path": ask.path, "headers": _steady(ask, sent), "body": given},
        "headers": _steady(ask, told),
        "bytes": len(reply.body) if len(reply.body) < SMALL else round(len(reply.body), -3),
        "cut": cut,
        "body": body,
    }


def made() -> dict[str, list[Json]]:
    """Every address with every way it answers."""
    found: dict[str, list[Json]] = {}
    with little_site() as site:
        listed = [*asks(site.app("").openapi())]
        listed += [("sync_off", "get", ask) for ask in MORE["sync_off"]]
        listed += [("anywhere", "get", ask) for ask in ANYWHERE]
        for key, method, ask in listed:
            full, reply = reply_of(site, method, ask)
            found.setdefault(key, []).append(example(key, method, full, reply))
    order = {case.value: at for at, case in enumerate(ApiCase)}
    return {key: sorted(cases, key=lambda case: (case["status"], order[case["case"]])) for key, cases in found.items()}


def written(found: Mapping[str, Sequence[Json]]) -> str:
    """One example on a line, so a change shows as the lines it touches."""
    lines = {key: ",\n".join(f"  {json.dumps(case, ensure_ascii=False)}" for case in cases) for key, cases in found.items()}
    return "{\n" + ",\n".join(f' "{key}": [\n{text}\n ]' for key, text in lines.items()) + "\n}\n"


if __name__ == "__main__":
    FILE.parent.mkdir(parents=True, exist_ok=True)
    FILE.write_text(written(made()), encoding="utf-8")
