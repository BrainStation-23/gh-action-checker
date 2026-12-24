"""Lint (MegaLinter) and security (Gitleaks, Trivy, Semgrep) for one submission, with one item per linter or tool
so the report shows which passed and which failed. LINT_FLAVOR=auto picks the smallest MegaLinter image that
covers the submission's stacks, which pulls far faster than the full image.
"""

from __future__ import annotations

import json
import shlex
import shutil
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import findings
import rules
from findings import Finding
from submissions import Entry, stacks

from config import ROOT

Item = dict[str, Any]
Shell = Callable[..., int]
REPORT_DIR = "megalinter-reports"
LEAST_LINTERS = 5  # done before a run was stopped, for its result to count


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


def finished_items(work: Path) -> list[Item]:
    """The linters that ended before the run was stopped: each writes its own log when it is done."""
    reports = work / REPORT_DIR
    found = []
    for path in sorted((reports / findings.LOGS).glob("*-*.log")):
        state, _, name = path.stem.partition("-")
        failed = state == "ERROR"
        line = findings.lint_line(reports, name) if failed else ""
        found.append({"name": name, "status": "fail" if failed else "pass", "errors": int(failed),
                      "detail": f"found errors{line and f'; {line}'}" if failed else "0 error(s)"})
    return found


def _stopped(entry: Entry, work: Path, minutes: float) -> tuple[str, str, list[Item]]:
    """One linter can hang while the others are done. Those count until the next run, which checks lint again.
    With hardly any done there is no result: to be re-run, never a fail."""
    items = finished_items(work)
    if len(items) < LEAST_LINTERS:
        return "missing", f"MegaLinter timed out after {minutes:.0f} minutes; re-run it", items
    names = [item["name"] for item in items if item["status"] == "fail"]
    late = f"not done after {minutes:.0f} minutes; re-run it"
    detail = f"{len(items) - len(names)}/{len(items)} linter(s) clean (flavor {lint_flavor(entry)}); the others were {late}"
    # The part without a result keeps this from being final, and from being full marks.
    items = [*items, {"name": "OTHER_LINTERS", "status": "missing", "errors": 0, "detail": late}]
    if not names:
        return "partial", detail, items
    return "partial" if len(names) < len(items) - 1 else "fail", f"{detail}; errors in {', '.join(names[:6])}", items


def _clear_reports(work: Path) -> None:
    """A repo can bring a report folder of its own, which is no result of this run."""
    folder = work / REPORT_DIR
    if folder.is_symlink() or folder.is_file():
        folder.unlink()
    elif folder.is_dir():
        shutil.rmtree(folder)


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
        **rules.lint_options(),
    }
    flags = " ".join(f"-e {key}={shlex.quote(value)}" for key, value in options.items() if value)
    image = lint_image(entry)
    name = f"lint-{entry.id}"[:60]
    limit = entry.settings.number("LINT_TIMEOUT_MINUTES") * 60 or None
    run = f"docker run --rm --name {shlex.quote(name)} -v {shlex.quote(str(work))}:/tmp/lint {flags} {image}"
    _clear_reports(work)
    code = shell(run, cwd=Path.cwd(), timeout=limit)
    if code == 124 and limit:
        shell(f"docker rm -f {shlex.quote(name)}", cwd=Path.cwd())
        return _stopped(entry, work, limit / 60)
    items = lint_items(work)
    failing = [item for item in items if item["status"] == "fail"]
    flavor = f"flavor {lint_flavor(entry)}"
    if not items and code:
        # No report: the image did not load or the tool broke, which says nothing about the code.
        return "missing", f"MegaLinter did not finish (exit {code}); re-run it", items
    if not items:
        return "pass", f"MegaLinter ({flavor}) found no errors", items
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


def _security_item(tool: str, code: int, looks_for: str, found: list[Finding], counted: list[Finding]) -> Item:
    """`found` is empty as well when the report cannot be read: then the exit code decides alone."""
    said = findings.told(counted)
    if code == 0 or (code == rules.found_code(tool) and found and not counted):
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
    roots = findings.RootImages(work)
    for name, command, looks_for in runs:
        tool = name.split(" ")[0]
        report = out / f"{tool}.json"
        report.unlink(missing_ok=True)
        code = shell(command, cwd=Path.cwd())
        found = findings.read(tool, report)
        counted = [one for one in found if roots.counts(tool, one)]
        left_out = [one for one in found if one not in counted]
        for title, some in ((name, counted), (f"{name}, not counted", left_out)):
            if some:
                print(f"{title}: {findings.told(some)}", flush=True)
        items.append(_security_item(tool, code, looks_for, found, counted) | {"name": name})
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
