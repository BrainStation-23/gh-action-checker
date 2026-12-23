"""The .env a project needs to start. It is rightly not committed, so it is made here from the example the repo ships, as
its README asks of a person. Where the example leaves a secret open (CHANGE_ME), one made-up value goes in every such
place, so an address that holds the database's password still fits the database. It lives and dies with the job."""

from __future__ import annotations

import base64
import re
import secrets
import shutil
from pathlib import Path

EXAMPLES = (".env.example", ".env.sample", ".env.dist", ".env.template")
OPEN = re.compile(
    r"<[^<>\n]+>|[\w-]*(?:change[-_]?(?:me|this)|replace[-_]?(?:me|this|with)|your[-_](?:\w+[-_])*(?:secret|key|password|token))[\w-]*",
    re.IGNORECASE,
)
SETTING = re.compile(r"^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*?)\s*$")
A_PLACE = re.compile(r"(?:path|dir|directory|folder|file|host|port|url|uri|email|address)$", re.IGNORECASE)
A_SECRET = re.compile(r"(?:secret|password|passwd|pwd|token|key|pass)$", re.IGNORECASE)
NEEDED = re.compile(r"\$\{([A-Za-z_]\w*):?\?")  # ${NAME:?why} in a compose file: it will not start without it
KEEPS = frozenset({"NODE_ENV", "PATH", "HOME", "PORT", "HOST", "CI"})  # the job's own, or the command's to choose


def prepare(folder: Path) -> bool:
    """Copies the example the repo ships to .env, when there is none. True when there is a .env now."""
    example = next((folder / name for name in EXAMPLES if (folder / name).is_file()), None)
    if example and not (folder / ".env").exists():
        shutil.copyfile(example, folder / ".env")
        print(f"copied {example.name} to .env in {folder.name}/")
    return (folder / ".env").is_file()


def made_up() -> str:
    """32 random bytes in base64: long enough for a signing key, with the capitals, small letters and digits a database
    server asks of a password, and nothing that means something else in an address."""
    while True:
        value = base64.b64encode(secrets.token_bytes(32)).decode()
        if not re.search(r"[+/]", value) and all(re.search(kind, value) for kind in ("[A-Z]", "[a-z]", "[0-9]")):
            return value


def _needed(folder: Path) -> set[str]:
    texts = (path.read_text(encoding="utf-8", errors="replace") for path in folder.glob("*compose*.y*ml"))
    return {name for text in texts for name in NEEDED.findall(text)}


def _blank(name: str, needed: set[str], value: str) -> str:
    """For a setting the example leaves empty: a secret gets the made-up value, any other the compose file needs a word."""
    if A_PLACE.search(name):
        return ""
    if A_SECRET.search(name):
        return value
    return "app" if name in needed else ""


def fill(folder: Path) -> list[str]:
    """Puts the made-up value where the .env still says CHANGE_ME or <password>, or leaves a secret empty. Gives the
    names of the settings filled."""
    path = folder / ".env"
    if not path.is_file():
        return []
    value, needed = made_up(), _needed(folder)
    filled: list[str] = []
    lines: list[str] = []
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        found = SETTING.match(line)
        name, given = (found.group(1), found.group(2)) if found else ("", "")
        if name and OPEN.search(given) and not (A_PLACE.search(name) and OPEN.fullmatch(given)):
            lines.append(f"{name}={OPEN.sub(lambda _: value, given)}")
            filled.append(name)
        elif name and not given.strip("'\"") and (word := _blank(name, needed, value)):
            lines.append(f"{name}={word}")
            filled.append(name)
        else:
            lines.append(line)
    if filled:
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"filled in for this run: {', '.join(filled)}")
    return filled


def values(folder: Path) -> dict[str, str]:
    """What the .env sets, for a command that reads its settings from the environment."""
    path = folder / ".env"
    if not path.is_file():
        return {}
    found = [SETTING.match(line) for line in path.read_text(encoding="utf-8", errors="replace").splitlines()]
    pairs = [(match.group(1), re.sub(r"^(['\"])(.*)\1$", r"\2", match.group(2))) for match in found if match]
    return {name: value for name, value in pairs if name not in KEEPS}
