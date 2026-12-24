"""The API against its own description: every address and status has an example, and the app still answers that way."""

from __future__ import annotations

import json
import re
import unittest
from collections.abc import Iterator
from dataclasses import replace
from typing import Any, ClassVar, Final

from api_examples import made
from app.contracts import Json
from app.enums import Lang
from app.modules.apidoc.shapes import NAMES, shape_of
from app.modules.site.shares import head_count, shares
from app.settings import ROOT
from app.support.answers import look, words
from app.support.examples import ANYWHERE, examples
from app.support.locks import Locks
from fastapi.openapi.models import OpenAPI
from little_site import little_site

AT: Final = ("http://127.0.0.1:8770", "https://checker.example.com")
OPERATION: Final = re.compile(r"api\.op\.(\w+)")
MAKE: Final = "run `make api-examples` and look at what changed"


def shape(value: Any) -> Any:
    """What a reader relies on: the names and kinds. A list is as good as its first item."""
    return shape_of(value[:1] if isinstance(value, list) else value)


def fits(value: Any, schema: Json) -> bool:
    if "anyOf" in schema:
        return any(fits(value, one) for one in schema["anyOf"])
    kinds = schema.get("type", [])
    kinds = [kinds] if isinstance(kinds, str) else kinds
    kind = {dict: "object", list: "array", type(None): "null", **NAMES}[type(value)]
    if kinds and kind not in kinds:
        return False
    if isinstance(value, dict):
        own, rest = schema.get("properties", {}), schema.get("additionalProperties", {})
        return all(fits(item, own.get(key, rest)) for key, item in value.items())
    return all(fits(item, schema.get("items", {})) for item in value) if isinstance(value, list) else True


def pointers(value: Any) -> Iterator[str]:
    if isinstance(value, dict):
        yield from ([value["$ref"]] if isinstance(value.get("$ref"), str) else [])
        value = list(value.values())
    if isinstance(value, list):
        for item in value:
            yield from pointers(item)


class ExamplesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.kept = examples()
        cls.now = made()

    def test_every_address_has_its_examples(self) -> None:
        said = {found[1] for found in map(OPERATION.fullmatch, words(Lang.EN)) if found}
        self.assertEqual(set(self.kept) - {ANYWHERE}, said, f"add a new address to tests/api_examples.py or little_site.py, then {MAKE}")

    def test_the_app_still_answers_as_it_is_told_to(self) -> None:
        self.assertEqual({key: len(cases) for key, cases in self.now.items()}, {key: len(cases) for key, cases in self.kept.items()}, MAKE)
        for key, cases in self.now.items():
            for now, kept in zip(cases, self.kept[key], strict=True):
                with self.subTest(key, case=now["case"], about=now["about"]):
                    for part in ("case", "about", "status", "asked"):
                        self.assertEqual(now[part] if part != "asked" else now[part]["path"], kept[part] if part != "asked" else kept[part]["path"], MAKE)
                    self.assertEqual([*now["headers"]], [*kept["headers"]], MAKE)
                    self.assertEqual(shape(now["body"]), shape(kept["body"]), MAKE)

    def test_nobody_real_is_in_an_example(self) -> None:
        text = json.dumps(self.kept, ensure_ascii=False)
        saved = [json.loads(path.read_text(encoding="utf-8")) for path in ROOT.glob("modules/*/site.json")]
        real = {str(row[name]) for module in saved for row in module["learners"] for name in ("id", "name", "repo")} | {look()["repo"]}
        self.assertEqual([name for name in real if name in text], [])


class DescriptionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        with little_site() as site:
            app = site.app("")
            cls.plain = app.openapi()
            route = next(route for route in app.routes if getattr(route, "path", "") == "/api/openapi.json")
            cls.docs = {lang: cls.read(route.endpoint, lang) for lang in Lang}
        cls.doc = cls.docs[Lang.EN]

    @staticmethod
    def read(endpoint: Any, lang: Lang) -> Json:
        class Asked:
            headers: ClassVar = {"host": AT[0].partition("://")[2]}

        found: Json = json.loads(endpoint(Asked, lang).body)
        return found

    def abouts(self) -> Iterator[tuple[str, Json]]:
        return ((path, about) for path, methods in self.doc["paths"].items() for about in methods.values())

    def test_it_is_openapi(self) -> None:
        for lang, doc in self.docs.items():
            OpenAPI.model_validate(doc)
            for pointer in set(pointers(doc)):
                found: Any = doc
                for step in pointer.removeprefix("#/").split("/"):
                    self.assertIn(step, found, (lang, pointer))
                    found = found[step]
        names = [about["operationId"] for _, about in self.abouts()]
        self.assertEqual(len(names), len(set(names)))

    def test_the_parts_of_a_path_are_its_parameters(self) -> None:
        for path, about in self.abouts():
            told = {one["name"] for one in about.get("parameters", []) if one["in"] == "path"}
            self.assertEqual(told, set(re.findall(r"\{(\w+)\}", path)), path)

    def test_every_status_has_an_example_and_every_example_is_documented(self) -> None:
        known = examples()
        for path, about in self.abouts():
            plain = self.plain["paths"][path][self.method_of(path, about)]
            routed = {int(code) for code in plain["responses"]} - (set() if self.can_refuse(plain) else {422})
            shown = {case["status"] for case in known[about["operationId"]]}
            self.assertEqual(shown, routed, f"{path}: the route's codes, and the statuses of its examples")
            self.assertTrue({"400", "503"} <= set(about["responses"]), path)

    def can_refuse(self, plain: Json) -> bool:
        """Free text is refused only where the route says so itself, though FastAPI says so of every parameter."""
        told = plain["responses"].get("422", {}).get("description") == words(Lang.EN)["api.code.422"]
        closed = any("$ref" in one["schema"] or one["schema"].get("type") == "integer" for one in plain.get("parameters", []))
        needed = any(one["in"] == "query" and one["required"] for one in plain.get("parameters", []))
        return told or closed or needed or "requestBody" in plain

    def method_of(self, path: str, about: Json) -> str:
        return next(method for method, one in self.doc["paths"][path].items() if one["operationId"] == about["operationId"])

    def test_an_example_fits_its_schema(self) -> None:
        for path, about in self.abouts():
            for status, response in about["responses"].items():
                for media, kind in response.get("content", {}).items():
                    for name, one in kind.get("examples", {}).items():
                        self.assertTrue(fits(one["value"], kind["schema"]), (path, status, media, name))

    def test_what_can_be_filled_in_is_said_in_both_languages(self) -> None:
        for lang, doc in self.docs.items():
            texts = [one["description"] for methods in doc["paths"].values() for about in methods.values() for one in about.get("parameters", [])]
            self.assertTrue(all(texts) and texts, lang)
        self.assertNotEqual(self.docs[Lang.EN]["info"]["description"], self.docs[Lang.BN]["info"]["description"])


class ModulesTest(unittest.TestCase):
    """A learner who is in two modules, both in one repo."""

    def test_a_branch_that_waits_for_its_first_check_is_not_the_module_before(self) -> None:
        with little_site() as site:
            first = site.entries[0]
        later = replace(first, id="later--learner-1", ref="week-2", module=replace(first.module, key="later", week="Week 2"))
        row = {"id": first.id, "repo": "Acme/One", "branch": "main", "commit": "3f9c1ab", "folder": ""}
        checked = {"key": first.module.key, "week": "Week 1", "title": first.module.title, "learners": [row]}
        waiting = Locks(entries=(first, later)).unchecked({first.id})
        self.assertEqual([one["key"] for one in waiting], ["later"])
        self.assertEqual(shares([checked, *waiting])[first.id].others, ("week-2",))

    def test_somebody_in_two_modules_is_one_learner(self) -> None:
        ids = (("shop--learner-1", "shop--learner-2"), ("later--learner-1",))
        self.assertEqual(head_count({"learners": [{"id": one} for one in module]} for module in ids), 2)


if __name__ == "__main__":
    unittest.main()
