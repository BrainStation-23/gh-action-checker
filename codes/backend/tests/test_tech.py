"""What a repo is built with: read from its files, each technology with the files that show it."""

from __future__ import annotations

import json
import tempfile
import time
import unittest
from pathlib import Path

import yaml
from app.contracts import Json, Share
from app.enums import Lang
from app.modules.activity.git import WHOLE, GitCopy
from app.modules.activity.tech import IMAGE, TechRules, built_with
from app.modules.activity.tools import SIGNATURE
from app.settings import ROOT
from app.support.languages import languages
from app.support.tech import catalogue, looks, tech_file
from tests.test_activity import REPO, Repo

FILES = {
    "api/package.json": json.dumps({"dependencies": {"@nestjs/core": "11", "pg": "8", "left-pad": "1"}, "devDependencies": {"jest": "30"}}),
    "docker-compose.yml": "services:\n  db:\n    image: registry.example.com:5000/library/postgres:18\n  cache:\n    image: redis:8\n",
    "api/Dockerfile": "FROM node:26-alpine\n",
    "tools/setup.sh": "echo সেটআপ\n",
    "Makefile": "up:\n\ttrue\n",
    "package.json": "[not json",
    "node_modules/vue/package.json": json.dumps({"dependencies": {"vue": "3"}}),
    "pnpm-lock.yaml": "lockfileVersion: 9\n",
    "node_modules/x/yarn.lock": "",
}
MANIFESTS = {
    "shop/Gemfile": 'source "https://rubygems.org"\ngem "rails", "~> 8.0"\n  gem \'sidekiq\'\n',
    "go/go.mod": "module acme/shop\n\ngo 1.26\n\nrequire (\n\tgithub.com/gin-gonic/gin v1.11.0\n\tgorm.io/gorm v1.31.0 // indirect\n)\n",
    "rust/Cargo.toml": '[package]\nname = "shop"\n\n[dependencies]\naxum = "0.8"\ntokio = { version = "1", features = ["full"] }\n',
    "app/pubspec.yaml": "name: shop\ndependencies:\n  flutter:\n    sdk: flutter\n  firebase_core: ^4.0.0\n",
    "phoenix/mix.exs": 'defp deps do\n  [\n    {:phoenix, "~> 1.8"},\n    {:ecto_sql, "~> 3.13"}\n  ]\nend\n',
    "py/pyproject.toml": '[project]\ndependencies = ["fastapi[standard]>=0.120", "sqlalchemy"]\n\n[dependency-groups]\ndev = [\n  "pytest>=9",\n]\n',
    "net/Shop.csproj": '<Project><ItemGroup><PackageReference Include="Dapper" Version="2" /><PackageReference Include="xunit" Version="3" /></ItemGroup></Project>',
    "jvm/gradle/libs.versions.toml": '[libraries]\nktor = { group = "io.ktor", name = "ktor-server-core", version = "3" }\n',
    "jvm/pom.xml": "<dependency><groupId>org.mockito</groupId><artifactId>mockito-core</artifactId></dependency>",
    "ios/Package.swift": '.package(url: "https://github.com/vapor/vapor.git", from: "4.0.0"),\n',
    "edge/deno.json": '{ "imports": { "hono": "npm:hono@^4", "z": "jsr:@zod/zod@4" } }',
    "k8s/web.yaml": "spec:\n  containers:\n    - image: ghcr.io/acme/web:1\n    - name: search\n      image: elasticsearch:9\n",
}


class SpeedTest(unittest.TestCase):
    """A repo's own file must not hold the server up: these once took minutes."""

    def test_a_file_of_blank_lines_is_read_at_once(self) -> None:
        rules, blank = TechRules.read(tech_file()), "\n" * 65_536
        start = time.perf_counter()
        for one in rules.manifests:
            self.assertEqual(list(one.packages(blank)) if one.names else [], [])
        self.assertEqual((IMAGE.findall(blank), SIGNATURE.findall(blank)), ([], []))
        self.assertLess(time.perf_counter() - start, 5)


class TechTest(unittest.TestCase):
    def setUp(self) -> None:
        self.found = self.built(FILES)

    def built(self, files: dict[str, str]) -> dict[str, list[str]]:
        return {one["key"]: one["files"] for one in self.read(files)}

    def read(self, files: dict[str, str], share: Share = WHOLE) -> list[Json]:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        repo = Repo(Path(box.name))
        repo.commit("feat: start", files, "2026-03-02T09:30:00+06:00")
        copy = GitCopy(Path(box.name), REPO, 30, share=share)

        def own(path: str) -> bool:
            return not path.startswith("node_modules/") and "lock" not in path

        found: list[Json] = built_with(copy, "HEAD", own, TechRules.read(tech_file()))["tech"]
        return found

    def test_a_database_shows_by_its_driver_and_its_image(self) -> None:
        self.assertEqual(self.found["postgresql"], ["api/package.json", "docker-compose.yml"])
        self.assertEqual(self.found["redis"], ["docker-compose.yml"])

    def test_containers_scripts_and_make_are_seen(self) -> None:
        self.assertEqual(set(self.found["docker"]), {"api/Dockerfile", "docker-compose.yml"})
        self.assertEqual((self.found["bash"], self.found["make"]), (["tools/setup.sh"], ["Makefile"]))

    def test_installed_code_and_broken_files_say_nothing(self) -> None:
        self.assertNotIn("vue", self.found)

    def test_a_lock_file_shows_its_package_manager(self) -> None:
        self.assertEqual(self.found["pnpm"], ["pnpm-lock.yaml"])
        self.assertNotIn("yarn", self.found, "it came with a package")

    def test_reads_the_packages_of_every_language(self) -> None:
        found = self.built(MANIFESTS)
        shown = {
            "rails": "shop/Gemfile", "sidekiq": "shop/Gemfile", "gin": "go/go.mod", "gorm": "go/go.mod", "axum": "rust/Cargo.toml",
            "tokio": "rust/Cargo.toml", "flutter": "app/pubspec.yaml", "firebase": "app/pubspec.yaml", "phoenix": "phoenix/mix.exs",
            "fastapi": "py/pyproject.toml", "sqlalchemy": "py/pyproject.toml", "pytest": "py/pyproject.toml", "dapper": "net/Shop.csproj",
            "xunit": "net/Shop.csproj", "ktor": "jvm/gradle/libs.versions.toml", "mockito": "jvm/pom.xml", "vapor": "ios/Package.swift",
            "hono": "edge/deno.json", "zod": "edge/deno.json", "elasticsearch": "k8s/web.yaml",
        }  # fmt: skip
        for key, path in shown.items():
            with self.subTest(key):
                self.assertIn(path, found.get(key, []))

    def test_a_database_of_the_tests_is_marked(self) -> None:
        pack = json.dumps({"dependencies": {"pg": "8"}, "devDependencies": {"@electric-sql/pglite": "0.6"}})
        lite = '<Project><ItemGroup><PackageReference Include="Microsoft.EntityFrameworkCore.Sqlite" Version="10" /></ItemGroup></Project>'
        shop = '<Project><ItemGroup><PackageReference Include="Microsoft.EntityFrameworkCore" Version="10" /></ItemGroup></Project>'
        found = self.read({"api/package.json": pack, "src/Shop.csproj": shop, "src/tests/Shop.Tests/Shop.Tests.csproj": lite})
        marked = {one["key"] for one in found if one.get("tests")}
        self.assertEqual(marked, {"pglite", "sqlite"})

    def test_a_database_the_app_opens_is_not_marked(self) -> None:
        pack = json.dumps({"dependencies": {"@electric-sql/pglite": "0.6"}, "devDependencies": {"better-sqlite3": "12", "vitest": "4"}})
        found = self.read({"api/package.json": pack, ".env.example": "DATABASE_URL=sqlite:///shop.db\n"})
        self.assertEqual([one["key"] for one in found if one.get("tests")], [])

    def test_a_large_solution_is_read_to_its_end(self) -> None:
        plain = {f"src/Part{number:02}/Part.csproj": "<Project />" for number in range(60)}
        tests = '<Project><ItemGroup><PackageReference Include="xunit" Version="3" /></ItemGroup></Project>'
        self.assertIn("xunit", self.built({**plain, "tests/Shop.Tests/Shop.Tests.csproj": tests}))

    def test_a_workflow_at_the_top_counts_for_the_folder_it_names(self) -> None:
        files = {
            "crm/package.json": "{}",
            ".github/workflows/crm.yml": "on: { push: { paths: ['crm/**'] } }\n",
            ".github/workflows/hr.yml": "on: { push: { paths: ['hr/**'] } }\n",
        }
        found = {one["key"]: one["files"] for one in self.read(files, Share(folder="crm"))}
        self.assertEqual(found["github-actions"], [".github/workflows/crm.yml"])

    def test_what_stands_on_another_names_one_that_is_known(self) -> None:
        known = catalogue(Lang.EN)
        self.assertLessEqual({one["over"] for one in known.values() if "over" in one}, set(known))
        self.assertTrue(known["npm"]["late"])

    def test_every_technology_and_language_has_a_name_and_a_logo(self) -> None:
        public = Path(__file__).parents[2] / "frontend" / "public"
        sprite = (Path(__file__).parents[2] / "frontend" / "src" / "sprite.svg").read_text(encoding="utf-8")
        for key, one in [*catalogue(Lang.BN).items(), *languages(Lang.BN).items()]:
            icon = one["icon"]
            there = (public / icon.lstrip("/")).is_file() if icon.startswith("/") else f'<symbol id="{icon}"' in sprite
            with self.subTest(key):
                self.assertTrue(there, icon)
                self.assertRegex(one["name"], "[ঀ-৿]")

    def test_no_two_technologies_wear_the_same_picture(self) -> None:
        public = Path(__file__).parents[2] / "frontend" / "public"
        seen: dict[str | bytes, str] = {}
        for key, one in catalogue(Lang.EN).items():
            icon = one["icon"]
            picture = (public / icon.lstrip("/")).read_bytes() if icon.startswith("/") else icon
            with self.subTest(key):
                self.assertNotIn(picture, seen, f"{key} looks like {seen.get(picture)}")
            seen[picture] = key

    def test_every_stack_that_can_be_checked_is_known(self) -> None:
        stacks = yaml.safe_load((ROOT / "config" / "stacks.yml").read_text(encoding="utf-8"))
        checked = set(stacks.get("stacks", stacks))
        self.assertLessEqual(checked, set(catalogue(Lang.EN)))

    def test_one_that_is_not_listed_keeps_its_own_name(self) -> None:
        self.assertEqual(looks({"cobol", "go"}, Lang.EN)["cobol"], {"name": "Cobol", "also": "cobol", "kind": "framework", "icon": "cube"})


if __name__ == "__main__":
    unittest.main()
