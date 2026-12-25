"""Which commit last wrote each line the check named. A line can be older than its commit: a rewrite takes it over."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterator, Sequence
from typing import Final

from app.contracts import Json, NamedPlace, RepoRef
from app.modules.activity.browse import CHANGED, OWNER, records
from app.modules.activity.git import GitCopy

MOST_FILES: Final = 80
MOST_BLAME: Final = 2_000_000

type Lines = dict[int, str]
"""The commit of each line."""


def _owners(copy: GitCopy, commit: str, path: str, lines: Sequence[int]) -> Lines:
    """Through white space and lines moved inside the file. Empty when the version has no such file or line."""
    asked = [word for line in lines for word in ("-L", f"{line},{line}")]
    found = copy.first(MOST_BLAME, "blame", "--porcelain", "-w", "-M", *asked, commit, "--", path)
    heads = (OWNER.fullmatch(line) for line in found.split("\n"))
    return {int(head[2]): head[1] for head in heads if head}


def _blamed(copy: GitCopy, ref: RepoRef, places: Sequence[NamedPlace]) -> Iterator[tuple[NamedPlace, str]]:
    files: defaultdict[str, list[NamedPlace]] = defaultdict(list)
    for place in places:
        files[place.path].append(place)
    for path, named in list(files.items())[:MOST_FILES]:
        lines = sorted({place.line for place in named})
        owners = _owners(copy, ref.commit, path, lines)
        if not owners and ref.share.folder:
            owners = _owners(copy, ref.commit, f"{ref.share.folder}/{path}", lines)
        yield from ((place, owners[place.line]) for place in named if place.line in owners)


def _named(copy: GitCopy, places: Sequence[NamedPlace]) -> Iterator[tuple[NamedPlace, str]]:
    """The check itself said the commit: that of a secret, which may be in no file any more."""
    for place in places:
        full = copy.answer("rev-parse", "--verify", "--quiet", "--end-of-options", f"{place.commit}^{{commit}}").strip()
        if full:
            yield place, full


def _about(copy: GitCopy, shas: Sequence[str]) -> dict[str, Json]:
    if not shas:
        return {}
    told = copy.run("log", "--no-walk=unsorted", f"--format={CHANGED}", *shas)
    return {sha: {"sha": sha, "name": name, "at": written, "title": title} for sha, name, written, title in records(told, 4)}


def origins(copy: GitCopy, ref: RepoRef) -> Json:
    """The commits behind the places the check named, the one with the most first. `lost` could not be followed."""
    here = [place for place in ref.named if not place.commit]
    then = [place for place in ref.named if place.commit]
    owned: defaultdict[str, list[Json]] = defaultdict(list)
    for place, sha in (*_blamed(copy, ref, here), *_named(copy, then)):
        owned[sha].append({"path": place.path, "line": place.line, "rule": place.rule, "past": bool(place.commit)})
    about = _about(copy, list(owned))
    rows = [{**about[sha], "places": places} for sha, places in owned.items() if sha in about]
    rows.sort(key=lambda row: (len(row["places"]), row["at"]), reverse=True)
    return {"commits": rows, "named": len(ref.named), "lost": len(ref.named) - sum(len(row["places"]) for row in rows)}
