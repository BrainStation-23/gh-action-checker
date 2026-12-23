"""The API told three ways from one document: OpenAPI, the list its own page draws, and a file for each tool."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Mapping
from typing import Final

import yaml

from app.contracts import Addresses, File, Json
from app.enums import CollectionName, Lang
from app.modules.apidoc.book import Book, Place, folders_of, text_of
from app.modules.apidoc.makers import MAKERS
from app.modules.apidoc.spec import MEDIA, Said, spec
from app.settings import Settings
from app.support.answers import Texts
from app.support.endpoints import endpoints, settings_list

SAMPLE: Final[Mapping[str, str]] = {"learner": "learner-1", "module": "shop"}
"""Values of the invented site the examples come from. Whoever imports a file puts their own in the environment."""
SAID_OF: Final = ("title", "when", "do")


class ApiDocs:
    """`schema` gives FastAPI's own description of the routes. `addresses` are the two addresses of the site: here, and on a server."""

    def __init__(self, settings: Settings, texts: Texts, schema: Callable[[], Json]) -> None:
        self._settings = settings
        self._texts = texts
        self._schema = schema

    def openapi(self, lang: Lang, addresses: Addresses) -> Json:
        said = self._texts(lang)
        return spec(self._schema(), said, tuple(zip((said["api.place.here"], said["api.place.server"]), addresses, strict=True)))

    def listed(self, lang: Lang, addresses: Addresses) -> Json:
        """What the API page is drawn from."""
        said = self._texts(lang)
        doc = self.openapi(lang, addresses)
        shared = doc["components"]["responses"]
        abouts = {about["operationId"]: about for methods in doc["paths"].values() for about in methods.values()}
        found = endpoints(doc, said)
        for one in found:
            one["cases"] = [case for response in abouts[one["key"]]["responses"].values() for case in _cases(response, shared, said)]
        return {
            "endpoints": found,
            "settings": settings_list(self._settings, said),
            "headers": {name: about["description"] for name, about in doc["components"]["headers"].items()},
            "collections": [{"name": name.value, "title": said[f"api.file.{name}"], "text": said[f"api.file.{name}.text"]} for name in CollectionName],
        }

    def file(self, name: CollectionName, lang: Lang, addresses: Addresses) -> File:
        doc = self.openapi(lang, addresses)
        if name is CollectionName.OPENAPI_JSON:
            return File("openapi.json", "application/json", (json.dumps(doc, ensure_ascii=False, indent=2) + "\n").encode())
        if name is CollectionName.OPENAPI_YAML:
            return File("openapi.yaml", "application/yaml", yaml.safe_dump(doc, allow_unicode=True, sort_keys=False, width=120).encode())
        return MAKERS[name](self._book(doc, lang, addresses))

    def _book(self, doc: Json, lang: Lang, addresses: Addresses) -> Book:
        said = self._texts(lang)
        name = said["api.file.name"]
        places = [Place(said[key], {"base": base, "lang": lang.value, **SAMPLE}) for key, base in zip(("api.place.here", "api.place.server"), addresses, strict=True)]
        slug = re.sub(r"[^a-z0-9]+", "-", self._texts.names(Lang.EN)["app"].lower()).strip("-") or "api"
        return Book(slug, name, doc["info"]["description"], said["api.also"], folders_of(doc, said), *places)


def _cases(response: Json, shared: Json, said: Said) -> list[Json]:
    told = shared[response["$ref"].rpartition("/")[2]] if "$ref" in response else response
    return [{**case, **_said(case, said), "body": _body(case, told)} for case in told.get("x-cases", [])]


def _said(case: Json, said: Said) -> dict[str, str]:
    key = f"api.case.{case['case']}"
    return dict(zip(SAID_OF, (said[key], said[f"{key}.when"], said[f"{key}.do"]), strict=True))


def _body(case: Json, told: Json) -> str:
    media = case["headers"].get(MEDIA, "").partition(";")[0]
    kept = told.get("content", {}).get(media, {}).get("examples", {})
    name = "_".join(filter(None, (case["case"], case["about"])))
    return text_of(kept[name]["value"]) if name in kept else ""
