"""The files for other tools, each opened again and held against what its tool reads."""

from __future__ import annotations

import io
import json
import re
import unittest
import zipfile
from typing import Any, Final

import yaml
from api_examples import send
from app.contracts import Json
from app.enums import CollectionName, HttpMethod, Lang
from little_site import little_site

VARIABLE: Final = re.compile(r"\{\{\s*(?:_\.)?(\w+)\s*\}\}")
LEFT: Final = re.compile(r"(?<!\{)\{\w+\}(?!\})")
"""A part of an address nobody filled in."""
KNOWN: Final = {"base", "lang", "learner", "module"}
BLOCK: Final = re.compile(r"^([\w:-]+) \{\n(.*?)\n\}$", re.MULTILINE | re.DOTALL)
SECRET: Final = re.compile(r"token|secret|password", re.IGNORECASE)


class FilesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        with little_site() as site:
            app = site.app("")
            asked = {(name, lang): send(app, "get", f"/api/collections/{name}?lang={lang}", {}) for name in CollectionName for lang in Lang}
            cls.server = send(app, "get", "/api/collections/postman-server", {}).body
        cls.replies = asked
        cls.doc = json.loads(asked[CollectionName.OPENAPI_JSON, Lang.EN].body)
        cls.asks = [(method.upper(), path) for path, methods in cls.doc["paths"].items() for method in methods if method.upper() in HttpMethod]

    def body(self, name: CollectionName, lang: Lang = Lang.EN) -> bytes:
        return self.replies[name, lang].body

    def json(self, name: CollectionName, lang: Lang = Lang.EN) -> Json:
        data: Json = json.loads(self.body(name, lang))
        return data

    def test_each_is_a_file_with_a_name(self) -> None:
        for (name, lang), reply in self.replies.items():
            with self.subTest(name, lang=lang):
                self.assertEqual(reply.status, 200)
                self.assertRegex(reply.headers["content-disposition"], r'^attachment; filename="[\w.-]+"$')
                self.assertGreater(len(reply.body), 200)

    def test_openapi_reads_the_same_in_both_forms(self) -> None:
        self.assertEqual(yaml.safe_load(self.body(CollectionName.OPENAPI_YAML)), self.doc)

    def test_postman_reads_every_address_and_its_answers(self) -> None:
        for lang in Lang:
            data = self.json(CollectionName.POSTMAN, lang)
            self.assertTrue(data["info"]["schema"].endswith("/collection/v2.1.0/collection.json"))
            items = [item for folder in data["item"] for item in folder["item"]]
            self.assertEqual(len(items), len(self.asks))
            for item in items:
                with self.subTest(item["name"]):
                    self.postman_request(item["request"])
                    self.assertTrue(item["response"])
                    for one in item["response"]:
                        self.assertEqual({"name", "originalRequest", "status", "code", "header", "cookie", "body", "_postman_previewlanguage"} - set(one), set())
                        if one["_postman_previewlanguage"] == "json" and one["body"]:
                            json.loads(one["body"])

    def postman_request(self, request: Json) -> None:
        url = request["url"]
        self.assertTrue(url["raw"].startswith("{{base}}/api/"))
        self.assertEqual(url["host"], ["{{base}}"])
        named = [step.removeprefix(":") for step in url["path"] if step.startswith(":")]
        self.assertEqual(named, [one["key"] for one in url["variable"]])
        self.assertIsNone(LEFT.search(json.dumps(url["path"])))
        self.assertEqual(self.variables(request) - KNOWN, set())

    def variables(self, value: Any) -> set[str]:
        return set(VARIABLE.findall(value if isinstance(value, str) else json.dumps(value)))

    def test_an_environment_names_a_place_and_no_secret(self) -> None:
        for name, base in ((CollectionName.POSTMAN_HERE, "http://127.0.0.1:8770"), (CollectionName.POSTMAN_SERVER, "https://checker.example.com")):
            data = self.json(name)
            values = {one["key"]: one["value"] for one in data["values"]}
            self.assertEqual((data["_postman_variable_scope"], set(values), values["base"]), ("environment", KNOWN, base))
            self.assertIsNone(SECRET.search(json.dumps(data)))
        self.assertEqual({one["value"] for one in self.json(CollectionName.POSTMAN_HERE, Lang.BN)["values"]} & {"en", "bn"}, {"bn"})

    def test_insomnia_finds_every_parent(self) -> None:
        data = self.json(CollectionName.INSOMNIA)
        self.assertEqual((data["_type"], data["__export_format"]), ("export", 4))
        held = {one["_id"]: one for one in data["resources"]}
        self.assertEqual(len(held), len(data["resources"]), "two things with one id")
        self.assertTrue(all(one["parentId"] is None or one["parentId"] in held for one in held.values()))
        kinds = [one["_type"] for one in held.values()]
        self.assertEqual((kinds.count("workspace"), kinds.count("environment"), kinds.count("request")), (1, 3, len(self.asks)))
        for one in (one for one in held.values() if one["_type"] == "request"):
            self.assertTrue(one["url"].startswith("{{ _.base }}/api/"), one["url"])
            self.assertIsNone(LEFT.search(one["url"]), one["url"])
            self.assertEqual(self.variables([one["url"], one["parameters"]]) - KNOWN, set())

    def test_bruno_opens_as_a_folder(self) -> None:
        for lang in Lang:
            with zipfile.ZipFile(io.BytesIO(self.body(CollectionName.BRUNO, lang))) as box:
                self.assertIsNone(box.testzip())
                files = {name.partition("/")[2]: box.read(name).decode() for name in box.namelist()}
            about = json.loads(files.pop("bruno.json"))
            self.assertEqual((about["version"], about["type"]), ("1", "collection"))
            blocks = {name: dict(BLOCK.findall(text)) for name, text in files.items()}
            self.assertEqual([name for name, found in blocks.items() if not found], [], "a file no block was found in")
            asked = [found for found in blocks.values() if "type: http" in found.get("meta", "")]
            self.assertEqual(len(asked), len(self.asks))
            for found in asked:
                sent = found.get("get") or found["post"]
                self.assertRegex(sent, r"^  url: \{\{base\}\}/api/")
                self.assertIsNone(LEFT.search(sent.splitlines()[0]), sent)
                self.assertEqual(re.findall(r"/:(\w+)", sent), re.findall(r"^  (\w+):", found.get("params:path", ""), re.MULTILINE))
                if "body:json" in found:
                    json.loads(found["body:json"])
            self.assertEqual(len([name for name in blocks if name.startswith("environments/")]), 2)

    def test_the_plain_file_declares_what_it_uses(self) -> None:
        text = self.body(CollectionName.HTTP).decode()
        self.assertEqual(set(re.findall(r"^@(\w+) = ", text, re.MULTILINE)), KNOWN)
        sent = [tuple(line.split(" ", 1)) for line in text.splitlines() if re.match(r"(GET|POST) ", line)]
        self.assertEqual(len(sent), len(self.asks))
        self.assertTrue(all(url.startswith("{{base}}/api/") and not LEFT.search(url) for _, url in sent))
        self.assertEqual(self.variables(text) - KNOWN, set())


if __name__ == "__main__":
    unittest.main()
