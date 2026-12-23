"""Lint (MegaLinter) and security (Gitleaks, Trivy, Semgrep) for one submission, with one item per linter or tool
so the report shows which passed and which failed. LINT_FLAVOR=auto picks the smallest MegaLinter image that
covers the submission's stacks, which pulls far faster than the full image.
"""

from __future__ import annotations

import json
import shlex
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import findings
import rules
from submissions import Entry, stacks

from config import ROOT

Item = dict[str, Any]
Shell = Callable[..., int]
REPORT_DIR = "megalinter-reports"


def lint_flavor(entry: Entry) -> str:
    chosen = entry.settings.get("LINT_FLAVOR", "auto").strip() or "auto"
    if chosen != "auto":
        return chosen
    catalogue = stacks()
    flavors = {str(catalogue[part["stack"]].get("lint_flavor") or "all") for part in entry.parts}
    if len(flavors) == 1:
        return flavors.pop()
    return rules.mixed_flavor(flavors) or entry.settings.get("LINT_FLAVOR_MIXED", "cupcake")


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


def _linter_item(linter: dict[str, Any], reports: Path) -> Item:
    name = linter.get("name") or "_".join(
        str(part) for part in (linter.get("descriptor_id"), linter.get("linter_name")) if part
    )
    errors = int(linter.get("total_number_errors") or linter.get("number_errors") or 0)
    state = str(linter.get("status") or "").lower()
    status = "fail" if state == "error" or (state not in {"success", "warning"} and errors) else "pass"
    files = linter.get("files_number") or len(linter.get("files") or [])
    # MegaLinter reports a non-blocking linter's findings as a warning; it passes, so do not call them errors.
    found = f"{errors} warning(s), not blocking" if state == "warning" and errors else f"{errors} error(s)"
    line = findings.lint_line(reports, str(name)) if status == "fail" else ""
    return {"name": str(name), "status": status, "errors": errors if status == "fail" else 0,
            "detail": found + (f" in {files} file(s)" if files else "") + (f"; {line}" if line else "")}


def lint_items(work: Path) -> list[Item]:
    for path in sorted((work / REPORT_DIR).glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        linters = data.get("linters") if isinstance(data, dict) else None
        if isinstance(linters, list):
            return [_linter_item(linter, work / REPORT_DIR) for linter in linters if isinstance(linter, dict)]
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
        # The run stopped, so it says nothing about the code: no result, to be re-run, never a fail.
        return "missing", f"MegaLinter timed out after {limit / 60:.0f} minutes; re-run it", lint_items(work)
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


GITLEAKS_CONFIG = ROOT / "config" / "gitleaks.toml"


def _security_commands(entry: Entry, work: Path, out: Path) -> dict[str, tuple[str, str]]:
    settings = entry.settings
    # Each tool also writes what it found to /out, so the result can name it.
    run = f"docker run --rm -v {shlex.quote(str(out))}:/out -v {shlex.quote(str(work))}"
    rules = f"-v {shlex.quote(str(GITLEAKS_CONFIG))}:/cfg/gitleaks.toml:ro"
    # The whole history of the branch that is checked; another branch may hold another module's work.
    before = f" --before={entry.lock}" if entry.lock else ""
    span = f" --log-opts='--full-history HEAD --diff-filter=tuxdb{before}'"
    return {
        "gitleaks": ((f"{run}:/repo {rules} {settings['GITLEAKS_IMAGE']} detect --source /repo "
                      f"--config /cfg/gitleaks.toml --exit-code 3 --redact --no-banner "
                      f"--report-format json --report-path /out/gitleaks.json{span}"),
                     "secrets in the history of the checked branch"),
        "trivy": ((f"{run}:/repo {settings['TRIVY_IMAGE']} fs --scanners vuln,misconfig "
                  f"--severity {settings['TRIVY_SEVERITY']} --ignore-unfixed --exit-code 3 --no-progress "
                  "--format json --output /out/trivy.json /repo"),
                  f"fixable {settings['TRIVY_SEVERITY']} dependency and config issues"),
        "semgrep": ((f"{run}:/src {settings['SEMGREP_IMAGE']} semgrep scan "
                    f"--config {shlex.quote(settings['SEMGREP_CONFIG'])} --metrics=off --error "
                    "--json-output=/out/semgrep.json "
                    f"--exclude {shlex.quote(settings['AIDLC_DOCS_DIR'])} --exclude .aidlc "
                    "--exclude _bmad --exclude .bmad-core /src"),
                    "risky code patterns"),
    }


def _security_item(tool: str, code: int, looks_for: str, said: str) -> Item:
    if code == 0:
        return {"name": tool, "status": "pass", "detail": f"no {looks_for}"}
    if code == rules.found_code(tool):
        return {"name": tool, "status": "fail", "detail": f"found {looks_for}" + (f"; {said}" if said else "")}
    return {"name": tool, "status": "missing", "detail": f"{tool} did not finish (exit {code}); re-run it"}


def _scanned(entry: Entry, work: Path, shell: Shell, out: Path) -> list[Item]:
    commands = _security_commands(entry, work, out)
    tools = [tool for tool in entry.settings.items_of("SECURITY_TOOLS") if tool in commands]
    runs = [(tool, *commands[tool]) for tool in tools]
    if "gitleaks" in tools:
        # Each extra repo or branch (sources:) has its own git history, read on its own.
        gitleaks, looks_for = commands["gitleaks"]
        runs += [(f"gitleaks ({source['folder']})", gitleaks.replace("--source /repo ", f"--source /repo/{shlex.quote(source['folder'])} "),
                  looks_for) for source in entry.sources]
    items = []
    for name, command, looks_for in runs:
        tool = name.split(" ")[0]
        report = out / f"{tool}.json"
        report.unlink(missing_ok=True)
        code = shell(command, cwd=Path.cwd())
        said = findings.told(tool, report)
        if said:
            print(f"{name}: {said}", flush=True)
        items.append(_security_item(tool, code, looks_for, said) | {"name": name})
    return items


def check_security(entry: Entry, work: Path, shell: Shell) -> tuple[str, str, list[Item]]:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as box:
        out = Path(box)
        out.chmod(0o777)  # nosec B103 - a tool may run as a user of its own; the folder goes away with this check
        items = _scanned(entry, work, shell, out)
    names = [item["name"] for item in items]
    failed = [item["name"] for item in items if item["status"] == "fail"]
    broken = [item["name"] for item in items if item["status"] == "missing"]
    if broken and len(broken) == len(items):
        return "missing", f"did not run: {', '.join(broken)}; re-run it", items
    if not failed:
        clean = [tool for tool in names if tool not in broken]
        return ("partial" if broken else "pass"), f"clean: {', '.join(clean)}" + (
            f"; did not run: {', '.join(broken)}" if broken else ""), items
    status = "partial" if len(failed) < len(items) - len(broken) else "fail"
    clean = [tool for tool in names if tool not in failed and tool not in broken]
    note = f"; did not run: {', '.join(broken)}" if broken else ""
    return status, f"found by {', '.join(failed)}; clean: {', '.join(clean) or 'none'}{note}", items
