#!/usr/bin/env python3
"""Creates a new module from modules/_template: module.yml, an empty submissions.yml, the guide stories and three
project briefs.

Usage: python3 scripts/new_module.py <key> "<Title>" [--week "Week 2"] [--projects 3] [--deactivate-others]
  key: short folder name, e.g. sales, inventory
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys

from submissions import MODULES

KEY = re.compile(r"^[a-z][a-z0-9-]{1,30}$")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("key")
    parser.add_argument("title")
    parser.add_argument("--week", default="")
    parser.add_argument("--projects", type=int, default=3)
    parser.add_argument("--deactivate-others", action="store_true", help="set active: false on every other module")
    args = parser.parse_args()
    if not KEY.match(args.key):
        print("key: lowercase letters, digits and dashes, starting with a letter (e.g. sales)", file=sys.stderr)
        return 2
    target = MODULES / args.key
    if target.exists():
        print(f"modules/{args.key} already exists", file=sys.stderr)
        return 1
    template = MODULES / "_template"
    target.mkdir(parents=True)
    projects = {f"project-{number}": f"{args.title} project set {number}" for number in range(1, args.projects + 1)}
    # json.dumps gives a quoted string YAML reads as-is, whatever the title contains.
    levels = ["Junior", "Mid", "Senior"]
    listing = "\n".join(
        f"  {key}: {{ title: {json.dumps(title, ensure_ascii=False)}, "
        f"level: {levels[number] if number < len(levels) else f'Level {number + 1}'} }}"
        for number, (key, title) in enumerate(projects.items()))
    module = (template / "module.yml").read_text(encoding="utf-8")
    module = re.sub(r"projects:\n(?:  .*\n)+", lambda _: f"projects:\n{listing}\n", module)
    for field, value in (("title", args.title), ("week", args.week or "-")):
        line = f"{field}: {json.dumps(value, ensure_ascii=False)}"
        module = re.sub(rf"^{field}:.*$", lambda _, line=line: line, module, flags=re.MULTILINE)
    (target / "module.yml").write_text(module, encoding="utf-8")
    shutil.copyfile(template / "submissions.yml", target / "submissions.yml")
    for name in ("problem-statements.md", "guide.yml"):
        text = (template / name).read_text(encoding="utf-8")
        (target / name).write_text(text.replace("MODULE_TITLE", args.title), encoding="utf-8")
    brief = (template / "projects" / "project-1" / "brief.md").read_text(encoding="utf-8")
    for number, key in enumerate(projects, start=1):
        (target / "projects" / key).mkdir(parents=True)
        text = brief.replace("MODULE_TITLE", args.title).replace("Project 1", f"Project {number}")
        (target / "projects" / key / "brief.md").write_text(text, encoding="utf-8")
    (target / "SCOREBOARD.md").write_text(f"# {args.title} scoreboard\n\nFilled in after the first run.\n")
    if args.deactivate_others:
        for other in MODULES.iterdir():
            path = other / "module.yml"
            if other == target or other.name.startswith("_") or not path.is_file():
                continue
            path.write_text(re.sub(r"^active:.*$", "active: false", path.read_text(), flags=re.MULTILINE), encoding="utf-8")
    print(f"Created modules/{args.key}. Next: write the briefs in modules/{args.key}/projects/*/brief.md "
          f"and the stories in modules/{args.key}/guide.yml, "
          f"list the learners in modules/{args.key}/submissions.yml, then commit and push.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
