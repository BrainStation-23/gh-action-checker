"""Writes app/enums.py as TypeScript: `make enums`. With --check it only says whether the file is current."""

from __future__ import annotations

import re
import sys

from app.enums import SHARED
from app.settings import ROOT

TARGET = ROOT / "codes" / "frontend" / "src" / "lib" / "enums.generated.ts"
HEAD = "// Written by `make enums` from codes/backend/app/enums.py. Do not edit.\n"
WIDTH = 140
"""the longest line the formatter of the pages leaves alone"""


def _listed(name: str, values: list[str]) -> str:
    line = f"export const {name} = [{', '.join(values)}] as const"
    if len(line) <= WIDTH:
        return line
    return "\n".join([f"export const {name} = [", *(f"  {value}," for value in values), "] as const"])


def text() -> str:
    parts = [HEAD]
    for one in SHARED:
        name = re.sub(r"(?<!^)(?=[A-Z])", "_", one.__name__).upper()
        values = _listed(name, [f"'{member.value}'" for member in one])
        parts.append(f"/** {one.__doc__} */\n{values}\nexport type {one.__name__} = (typeof {name})[number]\n")
    return "\n".join(parts)


def main() -> int:
    wanted = text()
    if "--check" not in sys.argv:
        TARGET.write_text(wanted, encoding="utf-8")
        return 0
    if TARGET.is_file() and TARGET.read_text(encoding="utf-8") == wanted:
        return 0
    print("enums.generated.ts is old: run `make enums`", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
