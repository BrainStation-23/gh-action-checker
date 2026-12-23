"""The reports there are. A new one is its rows, its columns and one entry here."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import replace
from typing import Final

from app.enums import ReportName
from app.modules.reports.columns import Report
from app.modules.reports.sets import ai, host, learners, work
from app.modules.reports.sets.base import ABOUT


def _with_about(report: Report) -> Report:
    """The same report with what is known of the learner behind each row, to narrow it by."""
    own = {column.key for column in report.columns}
    return replace(report, columns=(*report.columns, *(column for column in ABOUT if column.key not in own)))


REPORTS: Final[Mapping[ReportName, Report]] = {
    name: _with_about(report)
    for name, report in {
        ReportName.LEARNERS: learners.LEARNERS,
        ReportName.CHECKS: learners.CHECKS,
        ReportName.PARTS: learners.PARTS,
        ReportName.COMMITS: work.COMMITS,
        ReportName.DAYS: work.DAYS,
        ReportName.LANGUAGES: work.LANGUAGES,
        ReportName.TECH: work.TECH,
        ReportName.AI: ai.AI,
        ReportName.TOOLS: ai.TOOLS,
        ReportName.MODELS: ai.MODELS,
        ReportName.CLAIMS: ai.CLAIMS,
        ReportName.REPOS: host.REPOS,
        ReportName.RUNS: host.RUNS,
    }.items()
}
