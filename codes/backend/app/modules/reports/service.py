"""Answers what is asked of a report. The rows are made once for each state of the data and kept."""

from __future__ import annotations

import threading
from collections import Counter
from collections.abc import Sequence
from dataclasses import replace
from datetime import UTC, datetime
from typing import Final

from app.contracts import ActivitySource, Answer, Asked, BadQuestion, File, Json, ModuleSource, NewsSource
from app.enums import DigestName, ExportFormat, Lang, ReportName
from app.modules.reports.columns import Column, Facts, Row, Table
from app.modules.reports.digests import digest
from app.modules.reports.digests.files import DRAWN
from app.modules.reports.digests.model import Digest, plain
from app.modules.reports.files import WRITERS
from app.modules.reports.files.sheet import Sheet
from app.modules.reports.groups import Grouped, group
from app.modules.reports.looks import icons, tones
from app.modules.reports.query import ROWS_TELL, Found, Question, find, tells, totals, values_of
from app.modules.reports.scale import Counted, counted
from app.modules.reports.sets import REPORTS
from app.modules.reports.sets.base import about_labels, about_learners
from app.modules.reports.writer import ZIP
from app.support.answers import Texts, look, named, pack
from app.support.languages import languages
from app.support.say import Say
from app.support.tech import looks, used

LANE: Final = 8


class Reports:
    def __init__(self, texts: Texts, modules: ModuleSource, activity: ActivitySource | None, news: NewsSource | None = None) -> None:
        self._texts = texts
        self._modules = modules
        self._activity = activity
        self._news = news
        self._lock = threading.Lock()
        self._writing = threading.Lock()
        self._version = ""
        self._facts: dict[Lang, Facts] = {}
        self._tables: dict[tuple[ReportName, Lang], Table] = {}

    def page(self, name: ReportName, lang: Lang, asked: Asked) -> Answer:
        table = self._table(name, lang)
        question = Question.read(asked, table, REPORTS[name].sort)
        found = find(table, question)
        held = group(table, found.rows, question) if question.group else Grouped(table, found.rows, totals(table.columns, found.rows))
        first = (question.page - 1) * question.per
        return pack(
            {
                "columns": [_about(held.table, column) for column in table.columns],
                "counts": ROWS_TELL.get(name, ""),
                "grouped": [_about(held.table, column, question.measure) for column in held.table.columns] if question.group else None,
                "when": table.when.key if table.when else None,
                "sort": question.ordered if question.group else question.sort,
                "page": question.page,
                "per": question.per,
                "total": len(held.rows),
                "found": len(found.rows),
                "all": len(table.rows),
                "rows": [] if question.board else held.rows[first : first + question.per],
                "lanes": _lanes(table, question.board, found) if question.board else None,
                "facets": {key: _ordered(table, key, counts) for key, counts in found.facets.items()},
                "scales": _scales(table, found),
                "totals": held.totals,
                "days": sorted(found.days.items()),
            }
        )

    def file(self, name: ReportName, lang: Lang, asked: Asked, form: ExportFormat) -> File:
        return self._written(str(name), [self._sheet(name, lang, asked)], form)

    def bundle(self, names: Sequence[ReportName], lang: Lang, asked: Asked, form: ExportFormat) -> File:
        """Several reports in one file. A filter counts in every report that has its column."""
        sheets = [self._sheet(name, lang, _fitting(self._table(name, lang), asked)) for name in dict.fromkeys(names)]
        if not sheets:
            raise BadQuestion("names")
        return self._written("reports" if len(sheets) > 1 else str(sheets[0].table.name), sheets, form)

    def digest(self, name: DigestName, lang: Lang, key: str) -> Answer | None:
        found = self._digest(name, lang, key)
        return pack(plain(found)) if found else None

    def digest_file(self, name: DigestName, lang: Lang, key: str, form: ExportFormat) -> File | None:
        found = self._digest(name, lang, key)
        if not found:
            return None
        writer = DRAWN[form]
        made = datetime.now(UTC).astimezone()
        with self._writing:
            body = writer.write(found, Say(self._texts(lang), lang), made)
        return File(f"{name}-{found.key}-{made:%Y-%m-%d}.{'zip' if writer.apart else form}", ZIP if writer.apart else writer.media, body)

    def _digest(self, name: DigestName, lang: Lang, key: str) -> Digest | None:
        with self._lock:
            return digest(self._known(lang), Say(self._texts(lang), lang), name, key)

    def _written(self, name: str, sheets: Sequence[Sheet], form: ExportFormat) -> File:
        writer = WRITERS[form]
        with self._writing:
            body = writer.write(sheets)
        apart = len(sheets) > 1 and writer.apart
        return File(f"{name}-{sheets[0].made:%Y-%m-%d}.{'zip' if apart else form}", ZIP if apart else writer.media, body)

    def _sheet(self, name: ReportName, lang: Lang, asked: Asked) -> Sheet:
        table = self._table(name, lang)
        question = Question.read(asked, table, REPORTS[name].sort)
        found = find(table, question)
        table = _named_once(table, question)
        shown = replace(table, columns=question.columns)
        held = group(table, found.rows, question) if question.group else Grouped(shown, found.rows, totals(shown.columns, found.rows))
        return Sheet(
            table=held.table,
            rows=held.rows,
            totals=held.totals,
            counts=_counts(table, found),
            question=question,
            words=self._texts(lang),
            lang=lang,
            made=datetime.now(UTC).astimezone(),
        )

    def _table(self, name: ReportName, lang: Lang) -> Table:
        with self._lock:
            facts = self._known(lang)
            if (name, lang) not in self._tables:
                self._tables[name, lang] = _made(name, facts)
            return self._tables[name, lang]

    def _known(self, lang: Lang) -> Facts:
        """What the reports are made of, read again when the data changed. The lock is held."""
        version, modules = self._modules.current(lang)
        if version != self._version:
            self._facts, self._tables, self._version = {}, {}, version
        if lang not in self._facts:
            self._facts[lang] = self._read(modules, lang)
        return self._facts[lang]

    def _read(self, modules: list[Json], lang: Lang) -> Facts:
        report = named(self._activity.report(), lang) if self._activity else {"learners": {}, "tools": []}
        built = self._activity.tech() if self._activity else {}
        commits = self._activity.commits() if self._activity else {}
        shown = look()
        tools = {tool["key"]: tool for tool in report["tools"]}
        news = self._news.report()["learners"] if self._news else {}
        runs = self._news.runs() if self._news else {}
        return Facts(
            modules=modules,
            repos=report["learners"],
            commits=commits,
            tools=tools,
            built=built,
            techs=looks(used(modules, built), lang),
            languages=languages(lang),
            news=news,
            runs=runs,
            checker=shown["repo"],
            pictures=shown["icons"],
            words=self._texts(lang),
            lang=lang,
            makers=report.get("makers", {}),
            instructions=tuple(shown.get("instructions", ())),
        )


def _made(name: ReportName, facts: Facts) -> Table:
    """The rows of a report, each with what is known of its learner. Once there are two modules every row says which."""
    report, about = REPORTS[name], about_learners(facts)
    rows: list[Row] = [{**about.get(str(row.get("learner")), {}), **row} for row in report.rows(facts)]
    several = len(facts.modules) > 1
    columns = tuple(replace(column, shown=True) if several and column.key == "module" else column for column in report.columns)
    return Table(name, columns, rows, {**about_labels(facts), **report.labels(facts)}, icons(facts), tones(facts))


def _fitting(table: Table, asked: Asked) -> list[tuple[str, str]]:
    """The part of a question that this report can answer."""
    kept: list[tuple[str, str]] = []
    for name, value in asked:
        part, _, key = name.partition(".")
        if part in {"q", "lang", "unseen"} or (part in {"is", "not"} and table.column(key)) or (part in {"from", "to"} and table.when):
            kept.append((name, value))
    return kept


def _named_once(table: Table, question: Question) -> Table:
    """In a file with a column for the module, the name beside it does without."""
    if question.group or not {"learner", "module"} <= {column.key for column in question.columns}:
        return table
    names = table.labels["learner"]
    for title in table.labels["module"].values():
        names = {key: name.removesuffix(f" · {title}") for key, name in names.items()}
    return replace(table, labels={**table.labels, "learner": names})


def _counts(table: Table, found: Found) -> dict[str, list[tuple[str, int]]]:
    """How the rows of a file split over each choice, by its text; a choice with one value says nothing."""
    split = {key: Counter(value for row in found.rows for value in values_of(row.get(key))) for key in found.facets}
    return {key: [(table.label(key, value), count) for value, count in _ordered(table, key, one)] for key, one in split.items() if len(one) > 1}


def _about(table: Table, column: Column, measure: str = "") -> Json:
    key = column.key
    return {
        "key": key,
        "kind": column.kind.value,
        "title": column.title,
        "total": column.total.value,
        "tells": tells(table, key, measure),
        "shown": column.shown,
        "labels": table.labels.get(key, {}),
        "icons": table.icons.get(key, {}),
        "tones": table.tones.get(key, {}),
        "repos": table.repos if key == "learner" else {},
    }


def _ordered(table: Table, key: str, counts: dict[str, int]) -> list[tuple[str, int]]:
    """In the list's own order when it has one, else the most frequent first."""
    order = list(table.labels.get(key, {}))
    if not order:
        return sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
    return sorted(((value, count) for value, count in counts.items() if count), key=lambda pair: order.index(pair[0]) if pair[0] in order else len(order))


def _scales(table: Table, found: Found) -> dict[str, list[Counted]]:
    """The steps each number can be picked by. One that is the same in every row has none."""
    kinds = {column.key: column.kind for column in table.columns}
    every = {key: [value for row in table.rows if isinstance(value := row.get(key), int | float)] for key in found.numbers}
    return {key: steps for key, left in found.numbers.items() if (steps := counted(kinds[key], every[key], left))}


def _lanes(table: Table, key: str, found: Found) -> list[Json]:
    lanes: dict[str, list[Row]] = {value: [] for value, _ in _ordered(table, key, found.facets[key])}
    for row in found.rows:
        for value in values_of(row.get(key)):
            lanes[value].append(row)
    return [
        {"value": value, "total": len(rows), "totals": totals(table.columns, rows), "rows": rows[:LANE]} for value, rows in lanes.items() if rows
    ]
