"""`make index`: makes the search index before anyone asks for it."""

from __future__ import annotations

import json

from app.enums import Lang
from app.modules.activity.reader import RepoReader
from app.modules.activity.service import Activity
from app.modules.search.service import Index
from app.modules.site.source import Source
from app.settings import Settings
from app.support.answers import Texts
from app.support.stores import open_store


def main() -> int:
    settings = Settings.read()
    activity = Activity(settings, RepoReader.from_files()) if settings.activity else None
    source = Source(settings, activity, None)
    source.warm()
    if activity:
        activity.read_kept()
    index = Index(open_store(settings), source, Texts(settings), settings)
    for lang in Lang:
        lines = json.loads(index.answer(lang).body)["lines"]
        print(f"{lang.value}: {len(lines)} lines")
    print(f"kept in: {settings.cache_store.value}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
