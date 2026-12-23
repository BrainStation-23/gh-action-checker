"""The name of a public repo, checked before it becomes an address or a folder."""

from __future__ import annotations

import re
from typing import Final

REPO: Final = re.compile(r"[A-Za-z0-9][\w.-]{0,38}(/(?!\.)[\w.-]{1,100}){1,4}")


def is_repo(repo: str) -> bool:
    """A host may put groups between the owner and the name."""
    return REPO.fullmatch(repo) is not None


def folder_name(repo: str) -> str:
    """Raises ValueError for anything that is not owner/name."""
    if not is_repo(repo):
        raise ValueError("not a repo name")
    return repo.replace("/", "__")
