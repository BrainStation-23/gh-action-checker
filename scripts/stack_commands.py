"""The {words} in the commands of config/stacks.yml. One stack covers projects that are tested and started in different
ways, so a word is filled in with what the files of the part ask for. The files are only read, and the report shows the
finished command."""

from __future__ import annotations

import json
import os
import re
import shlex
from collections.abc import Callable
from functools import partial
from pathlib import Path
from typing import Any

import python_app

ANGULAR_BUILDER = re.compile(r'"test"\s*:\s*\{[^{}]*?"builder"\s*:\s*"([^"]+)"')
A_SOLUTION = {".sln", ".slnx"}
A_PROJECT = re.compile(r'"([^"]+\.(?:cs|fs|vb)proj)"')
REFERENCE = re.compile(r'<ProjectReference[^>]*Include="([^"]+)"')
TEST_PROJECT = re.compile(r"Microsoft\.NET\.Test\.Sdk|<IsTestProject>\s*true|MSTest\.Sdk|xunit\.v3|TUnit", re.IGNORECASE)
TEST_NAME = re.compile(r"Tests?$|(?:^|[._-])tests?$")
NEW_RUNNER = re.compile(r'"runner"\s*:\s*"Microsoft\.Testing\.Platform"')
NOT_WORK = {"bin", "obj", "node_modules"}
REQUIREMENTS = ("requirements.txt", "requirements-dev.txt", "requirements_dev.txt", "requirements-test.txt", "dev-requirements.txt",
                "requirements/dev.txt", "requirements/test.txt")


def _text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8-sig", errors="replace")
    except OSError:
        return ""


def _package(folder: Path) -> dict[str, Any]:
    try:
        data = json.loads(_text(folder / "package.json") or "{}")
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def _npm_script(folder: Path) -> str:
    scripts = _package(folder).get("scripts")
    return str(scripts.get("test") or "") if isinstance(scripts, dict) else ""


def _has_package(folder: Path, name: str) -> bool:
    package = _package(folder)
    return any(str(one).startswith(name) for key in ("dependencies", "devDependencies") for one in package.get(key) or {})


def npm_coverage(folder: Path, _work: Path) -> str:
    """Only a script that takes --coverage gets it: Vitest stops at a second one, and without its coverage package; Mocha
    and Node's own runner do not know it."""
    script = _npm_script(folder)
    last = re.split(r"&&|\|\||;", script)[-1]
    jest = re.search(r"\bjest\b|\b(?:react-scripts|craco|react-app-rewired) test\b", last)
    vitest = re.search(r"\bvitest\b", last) and _has_package(folder, "@vitest/coverage-")
    return "-- --coverage" if (jest or vitest) and "coverage" not in script else ""


def angular_test(folder: Path, work: Path) -> str:
    """Karma's builder and the newer unit-test builder (Vitest) name their options differently. Another builder is started
    by the project's own script."""
    config = _text(folder / "angular.json")
    builders = {name.rpartition(":")[2] for name in ANGULAR_BUILDER.findall(config)}
    new_karma = builders == {"unit-test"} and re.search(r'"runner"\s*:\s*"karma"', config)
    if new_karma or builders == {"karma"}:
        flag = " --coverage" if new_karma else " --code-coverage"
        return f"npx ng test --watch=false --browsers=ChromeHeadless{flag if _has_package(folder, 'karma-coverage') else ''}"
    if builders == {"unit-test"}:
        return "npx ng test --watch=false" + (" --coverage" if _has_package(folder, "@vitest/coverage-") else "")
    if re.search(r"\bng test\b", _npm_script(folder)):
        return "npm test -- --watch=false"
    return f"npm test {npm_coverage(folder, work)}".strip()


def _projects(folder: Path) -> list[Path]:
    """The .NET projects in a folder, the nearest first."""
    found = [path for path in folder.rglob("*.*proj") if path.suffix in {".csproj", ".fsproj", ".vbproj"}]
    return sorted((path for path in found if not NOT_WORK & set(path.relative_to(folder).parts)), key=lambda path: (len(path.parts), path))


def _tests(project: Path) -> bool:
    return bool(TEST_NAME.search(project.stem) or TEST_PROJECT.search(_text(project)))


def _named_in(path: Path, pattern: re.Pattern[str]) -> list[Path]:
    """The projects a solution holds or a project refers to."""
    return [(path.parent / name.replace("\\", "/")).resolve() for name in pattern.findall(_text(path))]


def _solutions(folder: Path) -> list[Path]:
    found = sorted(path for path in folder.glob("*") if path.suffix in A_SOLUTION)
    return [path for path in found if any(one.is_file() and _tests(one) for one in _named_in(path, A_PROJECT))]


def _tests_of(folder: Path, work: Path) -> list[Path]:
    """The solution or the projects that hold the part's tests; empty when `dotnet test` finds them by itself."""
    if any(_tests(path) for path in _projects(folder) if path.parent == folder):
        return []
    if solutions := _solutions(folder):
        alone = sum(path.suffix in A_SOLUTION or path.suffix.endswith("proj") for path in folder.glob("*")) == 1
        return [] if alone else solutions[:1]
    inside = sorted({path.parent for path in folder.rglob("*.sln*") if not NOT_WORK & set(path.parts)})
    above = [place for place in folder.parents if place.is_relative_to(work)]
    for place in (*inside, *above):
        if solutions := _solutions(place):
            return solutions[:1]
    own = set(_projects(folder))
    tests = [path for path in _projects(work) if _tests(path)]
    return [path for path in tests if path in own or own & set(_named_in(path, REFERENCE))]


def dotnet_test(folder: Path, work: Path) -> str:
    """Tests often lie beside the API's folder, in projects of their own that the solution above joins to it."""
    above = [place for place in (folder, *folder.parents) if place.is_relative_to(work)]
    settings = next((text for place in above if (text := _text(place / "global.json"))), "")
    new = bool(NEW_RUNNER.search(settings))
    options = "" if new else ' --collect:"XPlat Code Coverage"'
    found = _tests_of(folder, work)
    if not found:
        return f"dotnet test{options}"
    # The reports go in the part's own folder, where its coverage is read.
    options = options and f" --results-directory TestResults{options}"
    kinds = {path: "" if not new else "--solution " if path.suffix in A_SOLUTION else "--project " for path in found}
    return " && ".join(f"dotnet test {kinds[path]}{shlex.quote(os.path.relpath(path, folder))}{options}" for path in found)


def dotnet_project(folder: Path, _work: Path) -> str:
    """`dotnet run` looks for a project in the folder itself; a part with src/Shop.Api/ must say which one serves."""
    projects = [path for path in _projects(folder) if not _tests(path)]
    if any(path.parent == folder for path in projects):
        return ""
    web = [path for path in projects if "Microsoft.NET.Sdk.Web" in _text(path)]
    return f"--project {shlex.quote(str(web[0].relative_to(folder)))}" if web else ""


def go_main(folder: Path, _work: Path) -> str:
    """The folder of the program: the part's own, else the likeliest under cmd/."""
    def runs(place: Path) -> bool:
        return any(re.search(r"^package main\b", _text(path), re.MULTILINE) for path in place.glob("*.go"))

    places = [folder, *sorted(folder.glob("cmd/*"), key=lambda place: (place.name not in {"api", "server", "web", "app"}, place.name)), folder / "cmd"]
    found = next((place for place in places if place.is_dir() and runs(place)), folder)
    return "." if found == folder else shlex.quote(f"./{found.relative_to(folder)}")


def jacoco_report(folder: Path, _work: Path) -> str:
    """Gradle stops at a task that no plugin of the project brings."""
    return "jacocoTestReport" if any("jacoco" in _text(path) for path in folder.rglob("build.gradle*")) else ""


def python_install(folder: Path, _work: Path) -> str:
    """Tests need more than the app does, and that is listed in a file of its own."""
    found = [f"pip install -r {name}" for name in REQUIREMENTS if (folder / name).is_file()]
    if not found and re.search(r"^\[(?:project|tool\.poetry)\]", _text(folder / "pyproject.toml"), re.MULTILINE):
        found = ["pip install -e '.[dev,test]'"]  # pip only warns where there is no such extra
    return " && ".join(["pip install pytest pytest-cov", *found])


def python_run(folder: Path, _work: Path) -> str:
    return python_app.serve(folder)


WORDS: dict[str, Callable[[Path, Path], str]] = {
    "npm_coverage": npm_coverage, "angular_test": angular_test, "dotnet_test": dotnet_test, "dotnet_project": dotnet_project,
    "go_main": go_main, "jacoco_report": jacoco_report, "python_install": python_install, "python_run": python_run,
}


def _filled(folder: Path, work: Path, found: re.Match[str]) -> str:
    fill = WORDS.get(found.group(2))
    if fill is None:
        return found.group(0)
    text = fill(folder, work)
    return f"{found.group(1)}{text}" if text else ""


def fitted(command: str, folder: Path, work: Path) -> str:
    """The command for this part. A word that comes out empty takes the space before it along."""
    return re.sub(r"( ?)\{(\w+)\}", partial(_filled, folder.resolve(), work.resolve()), command)
