"""The OpenAPI document in full: FastAPI's own, with what each status means, its headers and the answers that were kept.

The page, the exports and other tools all read this one document. What OpenAPI has no field for stands in `x-cases` of a
response: the question that got the answer, and what to do about it.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from copy import deepcopy
from http import HTTPStatus
from typing import Final

from serve import HEADER

from app.contracts import Json
from app.enums import ApiPart, HttpMethod
from app.modules.apidoc.shapes import shape_of
from app.settings import TRAINER_HEADER
from app.support.examples import ANYWHERE, examples

type Said = Mapping[str, str]

ASKS_HEADER: Final = "If-None-Match"
MEDIA: Final = "Content-Type"
WHOLE: Final = frozenset({"Retry-After"})
"""Headers that hold a number."""


def spec(schema: Json, said: Said, servers: Sequence[tuple[str, str]]) -> Json:
    """`servers` are addresses with their names."""
    doc = deepcopy(schema)
    known = examples()
    doc["info"]["description"] = said["api.about"]
    doc["servers"] = [{"url": url, "description": name} for name, url in servers]
    doc["tags"] = [{"name": part.value, "description": said[f"api.{part}.text"]} for part in ApiPart]
    shared = _by_status(known.get(ANYWHERE, []))
    doc["components"]["headers"] = _headers(known, said)
    doc["components"]["responses"] = {f"Any{status}": _response(status, cases, said) for status, cases in shared.items()}
    for about in (about for methods in doc["paths"].values() for method, about in methods.items() if method.upper() in HttpMethod):
        _describe(about, _by_status(known.get(about["operationId"], [])), doc["components"], said)
        about["responses"] = {**{str(status): {"$ref": f"#/components/responses/Any{status}"} for status in shared}, **about["responses"]}
        about["responses"] = dict(sorted(about["responses"].items()))
    return doc


def _by_status(cases: Iterable[Json]) -> dict[int, list[Json]]:
    found: dict[int, list[Json]] = {}
    for case in cases:
        found.setdefault(case["status"], []).append(case)
    return found


def _headers(known: Mapping[str, list[Json]], said: Said) -> Json:
    found: Json = {}
    for case in (case for cases in known.values() for case in cases):
        for name, value in case["headers"].items():
            if name != MEDIA and name not in found:
                kind = "integer" if name in WHOLE else "string"
                found[name] = {"description": said[f"api.head.{name}"], "schema": {"type": kind}, "example": int(value) if name in WHOLE else value}
    return found


def _describe(about: Json, answers: Mapping[int, list[Json]], components: Json, said: Said) -> None:
    key = about["operationId"]
    about["summary"], about["description"] = said[f"api.op.{key}"], said[f"api.op.{key}.text"]
    about["parameters"] = [_param(one, components["schemas"], said) for one in [*about.get("parameters", []), *_sent(about, answers, said)]]
    if not about["parameters"]:
        del about["parameters"]
    given = next((case["asked"]["body"] for cases in answers.values() for case in cases if case["asked"]["body"]), None)
    if given and "requestBody" in about:
        about["requestBody"]["content"]["application/json"]["example"] = given
    if HTTPStatus.UNPROCESSABLE_ENTITY not in answers:
        # FastAPI tells of a 422 wherever there is a parameter, but free text is never refused.
        about["responses"].pop(str(HTTPStatus.UNPROCESSABLE_ENTITY.value), None)
    for status, cases in answers.items():
        about["responses"][str(status)] = _response(status, cases, said)


def _sent(about: Json, answers: Mapping[int, list[Json]], said: Said) -> list[Json]:
    """The headers a question may carry, or must."""
    found = []
    if str(HTTPStatus.NOT_MODIFIED.value) in about["responses"]:
        found.append({"name": ASKS_HEADER, "in": "header", "required": False, "schema": {"type": "string"}})
    if HTTPStatus.FORBIDDEN in answers:
        found.append({"name": HEADER, "in": "header", "required": True, "schema": {"type": "string", "enum": ["1"]}})
    if HTTPStatus.UNAUTHORIZED in answers:
        found.append({"name": TRAINER_HEADER, "in": "header", "required": False, "schema": {"type": "string"}})
    return [{**one, "description": said[f"api.in.{one['name']}"]} for one in found]


def _param(one: Json, schemas: Json, said: Said) -> Json:
    """With its closed list in place, so a tool that imports the file can offer it."""
    kind = dict(one["schema"])
    pointed = kind.pop("$ref", "").rpartition("/")[2]
    if pointed:
        kind = {"type": "string", "enum": schemas[pointed]["enum"], **kind}
    return {**one, "description": said[f"api.in.{one['name']}"], "schema": kind}


def name_of(case: Json) -> str:
    """The name of an example inside its response."""
    return "_".join(filter(None, (case["case"], case["about"])))


def title_of(case: Json, said: Said) -> str:
    title = said[f"api.case.{case['case']}"]
    return f"{title}: {case['about']}" if case["about"] else title


def _response(status: int, cases: Sequence[Json], said: Said) -> Json:
    told: Json = {"description": said[f"api.code.{status}"], "headers": {name: {"$ref": f"#/components/headers/{name}"} for case in cases for name in case["headers"] if name != MEDIA}}
    content: Json = {}
    for case in cases:
        if MEDIA not in case["headers"]:
            continue
        media = case["headers"][MEDIA].partition(";")[0]
        kind = content.setdefault(media, {"schema": {}, "examples": {}})
        if case["body"] is not None:
            kind["examples"][name_of(case)] = {"summary": title_of(case, said), "description": said[f"api.case.{case['case']}.when"], "value": case["body"]}
    for media, kind in content.items():
        values = [one["value"] for one in kind["examples"].values()]
        kind["schema"] = shape_of(values[0]) if len(values) == 1 else {"anyOf": _once([shape_of(value) for value in values])}
        if not values:
            kind["schema"] = {"type": "string", "contentMediaType": media}
            del kind["examples"]
    if content:
        told["content"] = content
    told["x-cases"] = [{name: value for name, value in case.items() if name != "body"} for case in cases]
    return told


def _once(shapes: Sequence[Json]) -> list[Json]:
    return [shape for index, shape in enumerate(shapes) if shape not in shapes[:index]]
