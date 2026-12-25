"""Everything the pages show, read from the repo's own files when it is asked for.

The functions of scripts/ do the reading, so the app and the check run can never disagree. An answer is kept until one
of its files changes, and one that cannot be made anew stays as it was. A text in resources/lang/<lang>.text.json replaces
the same English text; a text that is new or was edited has no match there and shows in English until its translation is
added. What a check found is a sentence with numbers and files in it: support/said.py turns those.
"""

from __future__ import annotations

import hashlib
import re
import threading
import time
from collections.abc import Callable, Iterable, Mapping
from contextlib import suppress
from typing import Final

import scoring
import site_data

from app.contracts import ActivitySource, Answer, Json, NewsSource, PastSource, RepoRef
from app.enums import Lang, PageName
from app.modules.site.how import layers, rooms, stops_with_parts
from app.modules.site.people import person_words
from app.modules.site.places import places_of
from app.modules.site.saved import GUIDE, Saved
from app.modules.site.shares import head_count, shares
from app.settings import DIST, ROOT, Settings
from app.support.answers import Texts, look, named, pack, translate, words
from app.support.glossary import glossary
from app.support.journal import MASK, Journal
from app.support.languages import languages
from app.support.locales import numerals
from app.support.locks import Locks
from app.support.parts import Parts
from app.support.reading import READER, files_changed
from app.support.said import said, told
from app.support.schedule import schedule
from app.support.tech import catalogue, looks, used

log = Journal("site")
WATCHED: Final = (
    "codes/backend/resources/**/*",
    "config/**/*",
    "modules/*/*.json",
    "modules/*/*.yml",
    "modules/*/projects/*/brief.md",
    "modules/*/reports/*.md",
    "starter/*.md",
    "*.md",
    ".github/workflows/check-all.yml",
)
REPORT: Final = re.compile(r"report/([\w-]+)/([\w-]+)")
MINUTES: Final = re.compile(r"(\d+) minutes")
PICTURE: Final = re.compile(r"\]\(codes/frontend/public/([\w-]+\.svg)")
SIZE: Final = re.compile(r'<svg [^>]*width="(\d+)" height="(\d+)"')
AS_WRITTEN: Final = frozenset({PageName.LANG, PageName.ACTIVITY, PageName.HOST, PageName.TECH, PageName.GROWTH, PageName.PAST})
LOOK_SECONDS: Final = 1.0
"""Between two looks at the files, however many answers are asked for meanwhile."""
MOST_FAULTS: Final = 20


def _files_version() -> str:
    """A file may go between being listed and being looked at."""
    seen = hashlib.sha1(usedforsecurity=False)
    for pattern in WATCHED:
        for path in sorted(ROOT.glob(pattern)):
            with suppress(OSError):
                stat = path.stat()
                seen.update(f"{path}:{stat.st_mtime_ns}:{stat.st_size}\n".encode())
    return seen.hexdigest()[:16]


def _sized(picture: re.Match[str]) -> str:
    size = SIZE.match(READER.text(DIST / picture[1]) or "")
    return f'{picture[0]} "{size[1]}x{size[2]}"' if size else picture[0]


def _names(rows: Iterable[Json]) -> set[str]:
    """Every way a line of the log could name a learner."""
    repos = {row["repo"] for row in rows}
    people = {part.strip() for row in rows for part in (row["name"], *re.split(r"[()]", row["name"]))}
    return {row["id"] for row in rows} | people | {repo.replace("/", between) for repo in repos for between in ("/", "__", "%2F")}


class Source:
    """The current state of the files, with one ready answer per page and language."""

    def __init__(self, settings: Settings, activity: ActivitySource | None, news: NewsSource | None, look_seconds: float = LOOK_SECONDS, past: PastSource | None = None) -> None:
        self._settings = settings
        self._look_seconds = look_seconds
        self._looked = float("-inf")
        self._saved = Saved()
        self._texts = Texts(settings)
        self._history = activity
        self._news = news
        self._past = past
        self._lock = threading.Lock()
        self._files = ""
        self._version = ""
        self._answers: dict[tuple[str, Lang], Answer] = {}
        self._told: dict[Lang, list[Json]] = {}
        """The modules in each language, for the reports."""
        self._last: dict[tuple[str, Lang], Answer] = {}
        """The last good answer of each page."""
        self._guide: Json = GUIDE
        self._modules: list[Json] = []
        self._locks = Locks()
        self._pages: Mapping[str, Callable[[Lang], Json | None]] = {
            PageName.SITE: self._site,
            PageName.RESULTS: self._results,
            PageName.HOW: self._how,
            PageName.GUIDE: lambda _: {key: value for key, value in self._guide.items() if key != "docs"},
            PageName.LANG: self._texts,
            PageName.ACTIVITY: lambda lang: named(self._activity.listed(self._counts()), lang) if self._activity else None,
            PageName.TECH: lambda lang: named(self._activity.uses(), lang) if self._activity else {"learners": {}, "tools": [], "models": {}, "proofs": {}, "uses": {}},
            PageName.HOST: lambda _: self._news.report() if self._news else None,
            PageName.GROWTH: lambda _: self._activity.growth() if self._activity else None,
            PageName.PAST: lambda _: self._past.report() if self._past else None,
        }

    @property
    def _activity(self) -> ActivitySource | None:
        """The git history, while its rules can be read."""
        return self._history if self._history and self._history.ready else None

    def answer(self, name: str, lang: Lang) -> Answer | None:
        with self._lock:
            self._refresh()
            key = (name, lang)
            found = self._answers.get(key) or self._built_or_last(name, lang)
            if found:
                self._answers[key] = found
            return found

    def version(self) -> str:
        with self._lock:
            self._refresh()
            return self._version

    def current(self, lang: Lang) -> tuple[str, list[Json]]:
        with self._lock:
            self._refresh()
            if lang not in self._told:
                self._told[lang] = translate(told(self._modules, lang), words(f"{lang}.text"))
            return self._version, self._told[lang]

    def deadlines(self) -> dict[str, str]:
        with self._lock:
            self._refresh()
            return dict(self._locks.modules)

    def learners(self) -> frozenset[str]:
        with self._lock:
            self._refresh()
            return frozenset({entry.id for entry in self._locks.entries} | {row["id"] for module in self._modules for row in module["learners"]})

    def library(self, lang: Lang) -> tuple[str, Json]:
        with self._lock:
            self._refresh()
            built = self._techs()
            data = {
                "modules": self._modules,
                "guide": self._guide,
                "stops": self._how(lang)["stops"],
                "terms": [*self._terms(lang), *glossary(lang)],
                "icons": look()["icons"],
                "techs": {**catalogue(lang), **looks(used(self._modules, built), lang)},
                "built": built,
            }
            return self._version, translate(data, words(f"{lang}.text"))

    def warm(self) -> None:
        """Reads the files once, so the repos are followed before anyone asks."""
        with self._lock:
            self._refresh()

    def ready(self) -> bool:
        """Whether the pages can be framed, and the saved results can be read and hold a module."""
        return all(self.answer(page, Lang.EN) for page in (PageName.SITE, PageName.RESULTS)) and bool(self._modules)

    def _refresh(self) -> None:
        if time.monotonic() - self._looked >= self._look_seconds:
            self._look_at_files()
            self._looked = time.monotonic()
        followed = [source for source in (self._history, self._news, self._past) if source]
        version = "-".join(filter(None, [self._files, str(READER.revision), *(str(source.revision) for source in followed), self._locks.mark]))
        if version == self._version:
            return
        self._answers, self._told = {}, {}
        self._version = version

    def _look_at_files(self) -> None:
        """Files that nobody can make sense of leave everything as it was, until one of them changes again."""
        files = _files_version()
        if files == self._files:
            return
        self._files = files
        files_changed()
        try:
            self._load()
        except Exception as error:
            log.fault("the files were not read, the last ones stay", error)

    def _load(self) -> None:
        self._modules, self._guide = self._saved.read()
        rows = [row for module in self._modules for row in module["learners"]]
        MASK.hide("learners", _names(rows))
        self._locks = self._locks.again()
        waiting = self._locks.unchecked({row["id"] for row in rows})
        parts, until = shares([*self._modules, *waiting]), self._locks.learners
        module_of = {row["id"]: module["key"] for module in self._modules for row in module["learners"]}
        repos = [RepoRef(row["id"], row["repo"], row["commit"], until.get(row["id"], ""), parts[row["id"]], module_of[row["id"]], places_of(row)) for row in rows]
        for source in (self._history, self._news):
            if source:
                source.follow(repos)
        if self._past:
            self._past.follow(self._modules)
        for lang in Lang:
            self._read_words(lang)

    def _read_words(self, lang: Lang) -> None:
        """All of a language at once, so a broken file is named before a page needs it."""
        self._texts(lang)
        words(f"{lang}.text")
        said(lang)
        languages(lang)
        glossary(lang)

    def _built_or_last(self, name: str, lang: Lang) -> Answer | None:
        """A page that breaks costs what is new on it, not the page. One that never was made raises."""
        key = (name, lang)
        try:
            answer = self._build(name, lang)
        except Exception as error:
            if key not in self._last:
                raise
            log.fault("a page could not be made anew, the last one is given", error, page=name)
            return self._last[key]
        if answer and name in self._pages:
            self._last[key] = answer
        return answer

    def _build(self, name: str, lang: Lang) -> Answer | None:
        build = self._pages.get(name)
        data = build(lang) if build else self._doc(name)
        if data is None:
            return None
        return pack(data if name in AS_WRITTEN else translate(data, words(f"{lang}.text")))

    def _results(self, lang: Lang) -> Json:
        """The checked modules, and those that people handed in for and no run has checked yet."""
        checked = {module["key"] for module in self._modules}
        waiting = [
            {"key": one["key"], "title": one["title"], "week": one["week"], "people": people}
            for one in self._guide["modules"]
            if one["key"] not in checked and (people := self._locks.listed.get(one["key"]))
        ]
        made = self._activity.made() if self._activity else {}
        modules = [{**module, "learners": [{**row, "made": made.get(row["id"], "")} for row in module["learners"]]} for module in self._modules]
        return {"modules": told(self._locks.dated(modules, self._counts()["learners"]), lang), "waiting": waiting}

    def _site(self, lang: Lang) -> Json:
        latest = max(self._modules, key=lambda module: str(module.get("updated", "")), default={})
        shown = look()
        for inside in ("name", "facts"):
            shown.pop(inside)
        shown["icons"].pop("languages")
        docs = self._guide["docs"]
        parts = Parts(log, PageName.SITE)
        techs = parts.fields(("tech",), lambda: looks(used(self._modules, self._techs()), lang))
        return {
            "version": self._version,
            "updated": latest.get("updated", ""),
            "run": latest.get("run", ""),
            "schedule": schedule(),
            "learners": head_count(self._modules),
            "activity": self._activity is not None,
            "news": self._news is not None,
            "past": self._past is not None,
            "refresh": self._activity is not None or self._news is not None,
            "host": self._settings.code_host.look(lang),
            "api": self._settings.api_docs,
            "asking": {
                "auto": self._settings.auto_sync,
                "checkSeconds": self._settings.page_check_seconds,
                "choices": self._settings.page_check_choices,
                "seconds": self._settings.page_seconds,
                "retries": self._settings.page_retries,
                "waitMs": self._settings.page_wait_ms,
            },
            "tech": techs,
            "languages": parts.fields(("languages",), lambda: dict(languages(lang))),
            "terms": parts.rows("terms", lambda: [*self._terms(lang), *glossary(lang, techs)]),
            "footer": [key for key in shown.pop("footer") if key in docs],
            **shown,
            "faults": parts.rows("faults", lambda: self._faults(lang)),
            "people": self._people(shown["repo"]),
            "hidden": self._settings.hidden,
            "trainer": self._settings.trainer_door,
        }

    def _people(self, own: str) -> list[str]:
        rows = [row for module in self._modules for row in module["learners"]]
        entries = self._locks.entries
        counted = self._activity.report()["learners"].values() if self._activity else ()
        names = [*(row["name"] for row in rows), *(entry.name for entry in entries), *(one["name"] for repo in counted for one in repo.get("people", ()))]
        repos = [*(row["repo"] for row in rows), *(entry.repo for entry in entries), *(source["repo"] for entry in entries for source in entry.sources)]
        return person_words(names, repos, own, self._texts(Lang.EN))

    def _faults(self, lang: Lang) -> list[Json]:
        """The files that are broken now, and in the words of the page what is wrong with each."""
        faults = READER.faults()[:MOST_FAULTS]
        if not faults:
            return []
        texts = self._texts(lang)
        whys = [f"{texts.get(f'fault.{fault.kind}', '')} {texts.get(f'fault.{fault.instead}', '')}".strip().replace("{n}", numerals(lang, str(fault.position))) for fault in faults]
        return [{"path": fault.place, "why": why} for fault, why in zip(faults, whys, strict=True)]

    def _counts(self) -> Json:
        """What git says of each learner's repo, with the lock date it was counted up to."""
        report = self._activity.report() if self._activity else {"learners": {}}
        return {**report, "learners": {key: {**one, **self._locks.of(key, one)} for key, one in report["learners"].items()}}

    def _techs(self) -> dict[str, list[Json]]:
        return self._activity.tech() if self._activity else {}

    def _terms(self, lang: Lang) -> list[Json]:
        """The terms the old site shares. Each is found by its English names and by those of the language."""
        path, texts = ROOT / "config" / "site" / "glossary.json", words(f"{lang}.text")

        def named_twice(term: Json) -> Json:
            names = [term["term"], *term.get("aliases", [])]
            return {**term, "aliases": list(dict.fromkeys([*names, *(texts[name] for name in names if name in texts)]))}

        return READER.each(path, READER.json(path).get("terms"), named_twice)

    def _how(self, lang: Lang) -> Json:
        stops = READER.json(ROOT / "config" / "site" / "how-it-works.json").get("stops", {})
        icons = look()["facts"]
        for stop in stops.values():
            limits = [MINUTES.fullmatch(value) for _, value in stop["facts"] if isinstance(value, str)]
            stop["minutes"] = next((int(found.group(1)) for found in limits if found), None)
            stop["facts"] = [[label, value, icons.get(label, "tag")] for label, value in stop["facts"]]
        rules = site_data._rules(scoring.rules())
        host = self._settings.code_host
        names = {**self._texts.names(lang), "ci-icon": host.runs_icon, "host-icon": host.icon}
        return {"stops": stops_with_parts(stops, rules, words(f"{lang}.text"), names), "scoring": rules, "layers": layers(), **rooms()}

    def _doc(self, name: str) -> Json | None:
        if name in self._guide["docs"]:
            return self._with_links(self._guide["docs"][name])
        found = REPORT.fullmatch(name)
        if not found:
            return None
        module, learner = found.groups()
        known = any(one["key"] == module and any(row["id"] == learner for row in one["learners"]) for one in self._modules)
        path = f"modules/{module}/reports/{learner}.md"
        text = READER.text(ROOT / path) if known else None
        return None if text is None else self._with_links({"path": path, "text": text})

    def _with_links(self, doc: Json) -> Json:
        """The other documents it names, and the size of each picture as its title, so a page keeps the room for it."""
        return {
            **doc,
            "text": PICTURE.sub(_sized, doc["text"]),
            "docs": {item["path"]: key for key, item in self._guide["docs"].items()},
        }
