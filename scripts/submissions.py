"""Reads the modules (modules/<key>/module.yml), their learners (submissions.yml) and the stack catalogue.

Settings for one learner, later wins: config/settings.conf < repo Variables < module.yml env < the learner's env.
A learner's id is <module>--<name>, so the same person can appear in several modules."""

from __future__ import annotations

import hashlib
import os
import re
from dataclasses import dataclass, field, replace
from datetime import datetime
from pathlib import Path
from typing import Any

import yaml

from config import ROOT, Settings, load

MODULES = ROOT / "modules"
CHECKS = ("aidlc", "lint", "architecture", "test", "security", "docker", "quality", "sonar")
REPO = re.compile(r"^(?:https?://github\.com/)?([\w.-]+)/([\w.-]+?)(?:\.git)?/?$")
ZONE = r"Z|[+-]\d\d:\d\d"
LOCK = re.compile(rf"(\d{{4}}-\d\d-\d\d)(?:[T ](\d\d:\d\d(?::\d\d)?) ?({ZONE})?)?")


@dataclass
class Module:
    key: str
    title: str
    week: str
    active: bool
    projects: dict[str, str]
    env: dict[str, Any]
    path: Path
    levels: dict[str, str] = field(default_factory=dict)
    scoring: dict[str, Any] = field(default_factory=dict)
    lock: str = ""
    problem: str = ""

    def level_of(self, project: str) -> str:
        return self.levels.get(project, "")


@dataclass
class Entry:
    id: str
    module: Module
    name: str
    project: str
    track: str
    repo: str
    ref: str
    checks: list[str]
    parts: list[dict[str, str]]
    settings: Settings
    raw: dict[str, Any]
    errors: list[str] = field(default_factory=list)
    sources: list[dict[str, str]] = field(default_factory=list)
    recheck: list[str] = field(default_factory=list)
    lock: str = ""
    folder: str = ""
    docs: str = ""

    @property
    def project_title(self) -> str:
        return self.module.projects.get(self.project, self.project or "-")


class _Yaml(yaml.SafeLoader):
    """Leaves a date as it was written, so one that does not exist is a mistake to report and not a crash."""


_Yaml.yaml_implicit_resolvers = {
    first: [(tag, pattern) for tag, pattern in found if tag != "tag:yaml.org,2002:timestamp"]
    for first, found in yaml.SafeLoader.yaml_implicit_resolvers.items()
}


def _yaml(path: Path) -> dict[str, Any]:
    text = path.read_text(encoding="utf-8") if path.is_file() else ""
    data = yaml.load(text, Loader=_Yaml)  # nosec B506 - a SafeLoader
    return data if isinstance(data, dict) else {}


def lock_of(given: Any, zone: str) -> tuple[str, str]:
    """The last moment that counts, as a time with its zone, and what is wrong with a `lock:` that is no date."""
    text = "" if given is None else str(given).strip()
    if not text:
        return "", ""
    found = LOCK.fullmatch(text)
    day, clock, own = found.groups() if found else ("", "", "")
    if found and not own and not re.fullmatch(ZONE, zone):
        return "", f"LOCK_ZONE '{zone}' is not a zone like +06:00"
    try:
        last = datetime.fromisoformat(f"{day}T{clock or '23:59:59'}{own or zone}".replace("Z", "+00:00"))
    except ValueError:
        return "", f"lock '{text}' is not a day like 2026-12-22 or a time like 2026-12-22T17:00:00+06:00"
    return last.isoformat(), ""


def stacks() -> dict[str, dict[str, Any]]:
    return {str(key): value for key, value in _yaml(ROOT / "config" / "stacks.yml").items()}


def aliases(catalogue: dict[str, dict[str, Any]]) -> dict[str, str]:
    found = {key: key for key in catalogue}
    for key, value in catalogue.items():
        found.update({str(alias).lower(): key for alias in value.get("aliases") or []})
    return found


def slug(text: str) -> str:
    """ASCII id for file and job names; a name with other letters (Bangla) adds a short stable hash of itself."""
    plain = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    if text.isascii():
        return plain or "entry"
    digest = hashlib.sha256(text.strip().encode("utf-8")).hexdigest()[:8]
    return f"{plain}-{digest}" if plain else f"learner-{digest}"


def _projects(raw: Any) -> tuple[dict[str, str], dict[str, str]]:
    """A project is a title, or {title, level}; a title like "Level 1: Leave Management" gives the level Level 1."""
    titles: dict[str, str] = {}
    levels: dict[str, str] = {}
    for key, value in (raw or {}).items():
        given = value if isinstance(value, dict) else {"title": value}
        title = str(given.get("title") or key)
        titles[str(key)] = title
        level = str(given.get("level") or (title.split(":", 1)[0] if ":" in title else "")).strip()
        if level:
            levels[str(key)] = level
    return titles, levels


def read_modules() -> list[Module]:
    found = []
    for folder in sorted(MODULES.iterdir()) if MODULES.is_dir() else []:
        if folder.name.startswith("_") or not (folder / "module.yml").is_file():
            continue
        data = _yaml(folder / "module.yml")
        titles, levels = _projects(data.get("projects"))
        lock, problem = lock_of(data.get("lock"), load(data.get("env"))[0]["LOCK_ZONE"])
        found.append(
            Module(
                key=folder.name,
                title=str(data.get("title") or folder.name),
                week=str(data.get("week") or ""),
                active=bool(data.get("active", True)),
                projects=titles,
                env=dict(data.get("env") or {}),
                path=folder,
                levels=levels,
                scoring=dict(data.get("scoring") or {}),
                lock=lock,
                problem=problem,
            )
        )
    return found


def _words(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return [item.strip() for item in str(value or "").split(",") if item.strip()]


def _parts(raw: dict[str, Any], known: dict[str, str], errors: list[str]) -> list[dict[str, str]]:
    given = raw.get("parts") or [{"path": ".", "stack": stack} for stack in _words(raw.get("stack"))]
    parts = []
    for part in given:
        word = str(part.get("stack", "")).strip().lower()
        stack = known.get(word) or known.get(word.replace(" ", "-"))
        if stack is None:
            errors.append(f"unknown stack '{word}' (see config/stacks.yml)")
            continue
        parts.append({"path": str(part.get("path") or "."), "stack": stack})
    return parts


def _inside(folder: str) -> bool:
    return bool(folder) and folder != "." and not folder.startswith("/") and ".." not in folder.split("/")


def _folder(raw: dict[str, Any], errors: list[str]) -> str:
    """The folder of the repo this project lives in, when the repo holds other work too; empty: the whole repo."""
    folder = str(raw.get("folder") or "").strip().rstrip("/").removeprefix("./")
    if folder in {"", "."}:
        return ""
    if _inside(folder):
        return folder
    errors.append(f"folder '{folder}' must be a folder inside the repo, e.g. week-2-crm")
    return ""


def docs_folders(settings: Settings) -> list[str]:
    """Where a project may keep its documents, in the order they are looked through."""
    named = [settings.get("AIDLC_DOCS_DIR", ""), settings.get("AIDLC_OWN_DIR", ""), *settings.items_of("DOCS_DIRS")]
    return list(dict.fromkeys(name for name in named if name))


def _docs(raw: dict[str, Any], settings: Settings, errors: list[str]) -> str:
    """With folder: the docs folder at the top of the repo that holds this project's documents, whatever their age."""
    docs = str(raw.get("docs") or "").strip().rstrip("/").removeprefix("./")
    known = docs_folders(settings)
    if docs and not (_inside(docs) and docs.split("/")[0] in known):
        errors.append(f"docs '{docs}' must be {' or '.join(known)}, or a folder in one of them")
        return ""
    if docs and not raw.get("folder"):
        errors.append("docs: only goes with folder:, the whole repo is read without it")
        return ""
    return docs


def _sources(raw: dict[str, Any], repo: str, errors: list[str]) -> list[dict[str, str]]:
    """Other repos or branches of the same project, each cloned into its own folder of the checked tree."""
    found: list[dict[str, str]] = []
    for given in raw.get("sources") or []:
        folder = str((given or {}).get("folder") or "").strip().strip("/")
        match = REPO.match(str(given.get("repo") or repo).strip()) if isinstance(given, dict) else None
        if not _inside(folder):
            errors.append(f"sources: folder '{folder}' must be a folder inside the repo, e.g. web")
        elif match is None:
            errors.append(f"sources: repo of '{folder}' must be owner/name or a github.com link")
        elif folder in {source["folder"] for source in found}:
            errors.append(f"sources: folder '{folder}' is used twice")
        else:
            found.append({"folder": folder, "repo": f"{match.group(1)}/{match.group(2)}", "ref": str(given.get("ref") or "")})
    return found


def _recheck(raw: dict[str, Any], checks: list[str], errors: list[str]) -> list[str]:
    """recheck: true (every check), a list [lint, test], or a map {lint: true, test: false}; false or empty: off."""
    given = raw.get("recheck")
    if given is True:
        return list(checks)
    if isinstance(given, dict):
        given = [str(name) for name, on in given.items() if on is True or str(on).lower() in {"true", "yes", "on"}]
    wanted = [word.lower() for word in _words(given if given not in (False, None) else [])]
    errors += [f"recheck: '{word}' is not one of {', '.join(checks)}" for word in wanted if word not in checks]
    return [word for word in wanted if word in checks]


def _unique(base: str, seen: set[str]) -> str:
    identifier, counter = base, 2
    while identifier in seen:
        identifier = f"{base}-{counter}"
        counter += 1
    seen.add(identifier)
    return identifier


def entry_of(raw: dict[str, Any], module: Module, known: dict[str, str], seen: set[str]) -> Entry:
    errors: list[str] = []
    name = str(raw.get("name") or "").strip()
    settings, unknown = load({**module.env, **(raw.get("env") or {})})
    errors += [f"env {key} is not a setting in config/settings.conf" for key in unknown]
    match = REPO.match(str(raw.get("repo") or "").strip())
    if not name:
        errors.append("name is missing")
    if match is None:
        errors.append("repo must be owner/name or a github.com link")
    project = str(raw.get("project") or "")
    if module.projects and project not in module.projects:
        errors.append(f"project '{project}' is not one of {', '.join(module.projects)} (module.yml)")
    track = str(raw.get("track") or "code").strip().lower()
    track_key = "TRACK_" + track.upper().replace("-", "_")
    if track_key not in settings:
        errors.append(f"track '{track}' is unknown (no {track_key} in config/settings.conf)")
    checks = [check for check in settings.items_of(track_key) if check in CHECKS]
    parts = _parts(raw, known, errors)
    if "test" in checks and not parts and not raw.get("test"):
        errors.append("a code track needs stack:, parts: or test:")
    repo = f"{match.group(1)}/{match.group(2)}" if match else ""
    sources = _sources(raw, repo, errors)
    recheck = _recheck(raw, checks, errors)
    lock, problem = lock_of(raw.get("lock"), settings["LOCK_ZONE"])
    errors += [problem] if problem else []
    return Entry(
        id=_unique(f"{module.key}--{slug(name)}", seen),
        module=module,
        name=name,
        project=project,
        track=track,
        repo=repo,
        ref=str(raw.get("ref") or ""),
        checks=checks,
        parts=parts,
        settings=settings,
        raw=raw,
        errors=errors,
        sources=sources,
        recheck=recheck,
        lock=lock or module.lock,
        folder=_folder(raw, errors),
        docs=_docs(raw, settings, errors),
    )


def _listed(given: Any, module: Module, known: dict[str, str], seen: set[str]) -> Entry:
    """entry_of, and an entry that cannot be read at all is a mistake of that entry only."""
    try:
        return entry_of(given, module, known, seen)
    except (AttributeError, TypeError, ValueError) as error:
        name = given.get("name") if isinstance(given, dict) else given
        wrong = f"this entry is not written as the top of the file shows ({type(error).__name__}: {error})"
        return replace(entry_of({"name": name}, module, known, seen), errors=[wrong])


def read_entries(module: str = "", only: str = "", active_only: bool = False) -> list[Entry]:
    """Learners of the named module (or every module; with active_only, only active ones), optionally one."""
    known = aliases(stacks())
    seen: set[str] = set()
    wanted = only.strip().lower()
    entries = []
    for found in read_modules():
        if (module and found.key != module) or (not module and active_only and not found.active):
            continue
        listed = _yaml(found.path / "submissions.yml").get("submissions") or []
        entries += [_listed(raw, found, known, seen) for raw in listed if not (isinstance(raw, dict) and raw.get("skip"))]
    return [entry for entry in entries if not wanted or wanted in {entry.id, entry.name.lower()}]


def find_entry(identifier: str) -> Entry | None:
    module = identifier.split("--", 1)[0]
    return next((entry for entry in read_entries(module=module) if entry.id == identifier), None)


def languages_of(entry: Entry, catalogue: dict[str, dict[str, Any]]) -> dict[str, str]:
    """CodeQL language → build mode. autobuild wins when two parts share a language."""
    found: dict[str, str] = {}
    for part in entry.parts:
        stack = catalogue[part["stack"]]
        language = str(stack.get("codeql") or "none")
        if language == "none":
            continue
        mode = str(stack.get("codeql_build") or "none")
        found[language] = "autobuild" if "autobuild" in {mode, found.get(language)} else mode
    return found


def sonar_on(entry: Entry | None = None) -> bool:
    """SonarCloud runs when the workflow has a SONAR_TOKEN secret and the setting does not switch it off."""
    has_token = os.environ.get("HAS_SONAR_TOKEN", "").lower() == "true"
    settings = entry.settings if entry else load()[0]
    return has_token and settings.get("SONAR_ENABLED", "true").lower() != "false"


def sonar_builds_dotnet(entry: Entry) -> bool:
    return entry.settings.switch("SONAR_BUILD_DOTNET") and any(part["stack"] == "dotnet" for part in entry.parts)
