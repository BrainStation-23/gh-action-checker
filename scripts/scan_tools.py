"""Lint (MegaLinter) and security (Gitleaks, Trivy, Semgrep) for one submission, with one item per linter or tool
so the report shows which passed and which failed. LINT_FLAVOR=auto picks the smallest MegaLinter image that
covers the submission's stacks, which pulls far faster than the full image.
"""

from __future__ import annotations

import json
import shlex
from collections.abc import Callable
from pathlib import Path
from typing import Any

from submissions import Entry, stacks

Item = dict[str, Any]
Shell = Callable[..., int]
REPORT_DIR = "megalinter-reports"
MIXED_FLAVORS = {frozenset({"dotnet", "javascript"}): "dotnetweb"}


def lint_flavor(entry: Entry) -> str:
    chosen = entry.settings.get("LINT_FLAVOR", "auto").strip() or "auto"
    if chosen != "auto":
        return chosen
    catalogue = stacks()
    flavors = {str(catalogue[part["stack"]].get("lint_flavor") or "all") for part in entry.parts}
    if len(flavors) == 1:
        return flavors.pop()
    return MIXED_FLAVORS.get(frozenset(flavors), entry.settings.get("LINT_FLAVOR_MIXED", "cupcake"))


def lint_image(entry: Entry) -> str:
    flavor = lint_flavor(entry)
    suffix = "" if flavor in {"", "all"} else f"-{flavor}"
    return f"oxsecurity/megalinter{suffix}:{entry.settings['MEGALINTER_VERSION']}"


def images(entry: Entry) -> list[str]:
    """Every container image this submission's scan will use, for pulling ahead of time."""
    found = []
    if "lint" in entry.checks:
        found.append(lint_image(entry))
    tools = {"gitleaks": "GITLEAKS_IMAGE", "trivy": "TRIVY_IMAGE", "semgrep": "SEMGREP_IMAGE"}
    if "security" in entry.checks:
        found += [entry.settings[tools[tool]] for tool in entry.settings.items_of("SECURITY_TOOLS") if tool in tools]
    return found


def _linter_item(linter: dict[str, Any]) -> Item:
    name = linter.get("name") or "_".join(
        str(part) for part in (linter.get("descriptor_id"), linter.get("linter_name")) if part
    )
    errors = int(linter.get("total_number_errors") or linter.get("number_errors") or 0)
    state = str(linter.get("status") or "").lower()
    status = "fail" if state == "error" or (state not in {"success", "warning"} and errors) else "pass"
    files = linter.get("files_number") or len(linter.get("files") or [])
    return {"name": str(name), "status": status, "errors": errors,
            "detail": f"{errors} error(s)" + (f" in {files} file(s)" if files else "")}


def lint_items(work: Path) -> list[Item]:
    for path in sorted((work / REPORT_DIR).glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        linters = data.get("linters") if isinstance(data, dict) else None
        if isinstance(linters, list):
            return [_linter_item(linter) for linter in linters if isinstance(linter, dict)]
    return []


def check_lint(entry: Entry, work: Path, shell: Shell) -> tuple[str, str, list[Item]]:
    settings = entry.settings
    options = {
        "DEFAULT_WORKSPACE": "/tmp/lint",  # nosec B108 - a path inside the MegaLinter container
        "VALIDATE_ALL_CODEBASE": "true",
        "APPLY_FIXES": "none",
        "JSON_REPORTER": "true",
        "FLAVOR_SUGGESTIONS": "false",
        "DISABLE": settings["LINT_DISABLE"],
        "DISABLE_LINTERS": settings["LINT_DISABLE_LINTERS"],
        "FILTER_REGEX_EXCLUDE": settings["LINT_EXCLUDE"],
    }
    flags = " ".join(f"-e {key}={shlex.quote(value)}" for key, value in options.items() if value)
    image = lint_image(entry)
    name = f"lint-{entry.id}"[:60]
    limit = entry.settings.number("LINT_TIMEOUT_MINUTES") * 60 or None
    run = f"docker run --rm --name {shlex.quote(name)} -v {shlex.quote(str(work))}:/tmp/lint {flags} {image}"
    code = shell(run, cwd=Path.cwd(), timeout=limit)
    if code == 124:
        shell(f"docker rm -f {shlex.quote(name)}", cwd=Path.cwd())
        return "fail", f"MegaLinter timed out after {limit / 60:.0f} minutes", lint_items(work)
    items = lint_items(work)
    failing = [item for item in items if item["status"] == "fail"]
    flavor = f"flavor {lint_flavor(entry)}"
    if not items:
        status = "pass" if code == 0 else "fail"
        return status, f"MegaLinter ({flavor}) {'found no errors' if code == 0 else 'found errors'}", items
    summary = f"{len(items) - len(failing)}/{len(items)} linter(s) clean ({flavor})"
    if not failing and code == 0:
        return "pass", summary, items
    names = ", ".join(f"{item['name']} ({item['errors']})" for item in failing[:6])
    status = "partial" if len(failing) < len(items) else "fail"
    return status, f"{summary}; errors in {names or 'MegaLinter run'}", items


def _security_commands(entry: Entry, work: Path) -> dict[str, tuple[str, str]]:
    settings = entry.settings
    run = f"docker run --rm -v {shlex.quote(str(work))}"
    return {
        "gitleaks": (f"{run}:/repo {settings['GITLEAKS_IMAGE']} detect --source /repo --redact --no-banner",
                     "secrets in the whole git history"),
        "trivy": ((f"{run}:/repo {settings['TRIVY_IMAGE']} fs --scanners vuln,misconfig "
                  f"--severity {settings['TRIVY_SEVERITY']} --ignore-unfixed --exit-code 1 --no-progress /repo"),
                  f"fixable {settings['TRIVY_SEVERITY']} dependency and config issues"),
        "semgrep": ((f"{run}:/src {settings['SEMGREP_IMAGE']} semgrep scan "
                    f"--config {shlex.quote(settings['SEMGREP_CONFIG'])} --metrics=off --error "
                    f"--exclude {shlex.quote(settings['AIDLC_DOCS_DIR'])} --exclude .aidlc "
                    "--exclude _bmad --exclude .bmad-core /src"),
                    "risky code patterns"),
    }


def check_security(entry: Entry, work: Path, shell: Shell) -> tuple[str, str, list[Item]]:
    commands = _security_commands(entry, work)
    tools = [tool for tool in entry.settings.items_of("SECURITY_TOOLS") if tool in commands]
    items = []
    for tool in tools:
        command, looks_for = commands[tool]
        found = shell(command, cwd=Path.cwd()) != 0
        items.append({"name": tool, "status": "fail" if found else "pass",
                      "detail": f"{'found' if found else 'no'} {looks_for}"})
    failed = [item["name"] for item in items if item["status"] == "fail"]
    if not failed:
        return "pass", f"clean: {', '.join(tools)}", items
    status = "partial" if len(failed) < len(items) else "fail"
    return status, f"found by {', '.join(failed)}; clean: {', '.join(tool for tool in tools if tool not in failed) or 'none'}", items
