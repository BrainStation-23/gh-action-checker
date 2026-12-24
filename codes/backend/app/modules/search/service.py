"""The index as it was kept: read when it is of the data the site has now, made and kept again when it is not."""

from __future__ import annotations

import hashlib
import json
import threading
from pathlib import Path
from typing import Final

from app.contracts import Answer, Json, LibrarySource
from app.enums import Lang
from app.modules.search.lines import Say, lines_of
from app.settings import Settings
from app.support.answers import Texts, pack
from app.support.endpoints import SHOWN
from app.support.examples import ANYWHERE, examples
from app.support.journal import Journal
from app.support.locales import numerals
from app.support.stores import Store

log = Journal("search")
MADE_BY: Final = Path(__file__).parent / "lines.py"
GROUP: Final = "search"


def _say(words: dict[str, str], lang: Lang) -> Say:
    def say(key: str, n: float | None = None, name: str = "") -> str:
        one, _, many = words.get(key, key).partition("|")
        text = one if n == 1 or not many else many
        return (text if n is None else text.replace("{n}", numerals(lang, f"{n:g}"))).replace("{name}", name)

    return say


class Index:
    def __init__(self, store: Store, source: LibrarySource, texts: Texts, settings: Settings) -> None:
        self._store = store
        self._source = source
        self._texts = texts
        self._api = _api(settings)
        self._lock = threading.Lock()
        self._ready: dict[Lang, tuple[str, Answer]] = {}

    def answer(self, lang: Lang) -> Answer:
        with self._lock:
            kept = self._ready.get(lang)
            if kept and kept[0] == self._source.version():
                return kept[1]
            try:
                version, data = self._source.library(lang)
            except Exception as error:
                if not kept:
                    raise
                log.fault("the index could not be made again, the last one is given", error)
                return kept[1]
            answer = pack({"lines": self._lines(lang, {**data, "api": self._api})})
            self._ready[lang] = (version, answer)
            return answer

    def _lines(self, lang: Lang, data: Json) -> list[Json]:
        words = self._texts(lang)
        mark = _mark(data, words)
        kept = self._store.get(GROUP, lang.value)
        lines: list[Json] = kept.get("lines") or []
        if lines and kept.get("mark") == mark:
            return lines
        made = lines_of(data, _say(words, lang))
        self._store.put(GROUP, lang.value, {"mark": mark, "lines": made})
        return made


def _api(settings: Settings) -> Json:
    """The addresses this server answers, each as an example asks it, and its settings. Nothing where their page is off."""
    if not settings.api_docs:
        return {"addresses": [], "settings": []}
    absent = {ANYWHERE, *(("sync_off",) if settings.sync else ("sync_state", "sync_start"))}
    asked = {key: cases[0]["asked"] for key, cases in examples().items() if key not in absent}
    return {
        "addresses": [{"key": key, "method": one["method"], "path": one["path"]} for key, one in asked.items()],
        "settings": [name for name, _ in SHOWN],
    }


def _mark(data: Json, words: dict[str, str]) -> str:
    """Of the content, not of file times: the same data has the same mark on every machine."""
    said = json.dumps([data, words], ensure_ascii=False, sort_keys=True).encode(errors="replace")
    return hashlib.sha1(said + MADE_BY.read_bytes(), usedforsecurity=False).hexdigest()
