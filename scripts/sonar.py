"""Optional SonarCloud analysis of one submission: creates the project if needed (public, <prefix>_<id>), runs the
scanner with the coverage reports the test job left, waits for the quality gate and reads the main measures.

The token never reaches learner code: the plain scanner runs in its own container without building anything.
Only with SONAR_BUILD_DOTNET=true are .NET parts built, and then the build commands get an environment without
the token (the token is only passed to the scanner's begin and end steps)."""

from __future__ import annotations

import json
import os
import shlex
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable
from pathlib import Path

from coverage import reports
from submissions import Entry, sonar_builds_dotnet

METRICS = (
    "bugs,vulnerabilities,code_smells,coverage,duplicated_lines_density,"
    "reliability_rating,security_rating,sqale_rating"
)
RATINGS = {"1.0": "A", "2.0": "B", "3.0": "C", "4.0": "D", "5.0": "E"}
TIMEOUT = 30
Outcome = tuple[str, str]
Shell = Callable[..., int]
Steps = Callable[[Entry], list[tuple[Path, str]]]


def _call(host: str, token: str, path: str, form: dict[str, str] | None = None) -> dict[str, object]:
    if not host.startswith("https://"):
        raise ValueError("SONAR_HOST_URL must start with https:// (the token must never travel in clear text)")
    data = urllib.parse.urlencode(form).encode() if form is not None else None
    request = urllib.request.Request(f"{host}{path}", data=data, headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(request, timeout=TIMEOUT) as answer:  # nosec B310 - https checked above
        body = answer.read()
    return json.loads(body) if body else {}


def ensure_project(host: str, token: str, organization: str, key: str, name: str) -> None:
    form = {"organization": organization, "project": key, "name": name, "visibility": "public"}
    try:
        _call(host, token, "/api/projects/create", form)
    except urllib.error.HTTPError as error:
        text = error.read().decode("utf-8", "replace")
        if error.code == 400 and "already exist" in text.lower():
            return
        raise RuntimeError(f"could not create SonarCloud project {key}: HTTP {error.code} {text[:200]}") from error


def measures(host: str, token: str, key: str) -> str:
    query = urllib.parse.urlencode({"component": key, "metricKeys": METRICS})
    try:
        data = _call(host, token, f"/api/measures/component?{query}")
    except (urllib.error.URLError, ValueError):
        return "measures unavailable"
    values = {item["metric"]: item.get("value", "") for item in data.get("component", {}).get("measures", [])}
    rating = "/".join(
        RATINGS.get(values.get(metric, ""), "?") for metric in ("reliability_rating", "security_rating", "sqale_rating")
    )
    return (
        f"bugs {values.get('bugs', '?')}, vulnerabilities {values.get('vulnerabilities', '?')}, "
        f"code smells {values.get('code_smells', '?')}, coverage {values.get('coverage', '?')}%, "
        f"duplication {values.get('duplicated_lines_density', '?')}%, ratings (reliability/security/maintainability) "
        f"{rating}"
    )


def coverage_properties(work: Path) -> dict[str, str]:
    """Exact report paths, so no scanner has to guess with wildcards."""
    groups: dict[str, list[str]] = {}
    for path in reports(work):
        relative = str(path.relative_to(work))
        name = path.name.lower()
        if name == "lcov.info":
            keys = ["sonar.javascript.lcov.reportPaths", "sonar.dart.lcov.reportPaths"]
        elif name == "coverage.out":
            keys = ["sonar.go.coverage.reportPaths"]
        elif name.startswith("jacoco"):
            keys = ["sonar.coverage.jacoco.xmlReportPaths"]
        elif name == "clover.xml":
            keys = ["sonar.php.coverage.reportPaths"]
        elif "opencover" in name:
            keys = ["sonar.cs.opencover.reportsPaths"]
        else:
            keys = ["sonar.python.coverage.reportPaths"]
        for key in keys:
            groups.setdefault(key, []).append(relative)
    return {key: ",".join(paths) for key, paths in groups.items()}


def _properties(entry: Entry, work: Path, key: str) -> dict[str, str]:
    settings = entry.settings
    excluded = [*settings.items_of("QUALITY_EXCLUDE"), f"{settings['AIDLC_DOCS_DIR']}/**", "design/**", "docs/**"]
    found = {
        "sonar.projectKey": key,
        "sonar.organization": settings["SONAR_ORGANIZATION"],
        "sonar.host.url": settings["SONAR_HOST_URL"],
        "sonar.exclusions": ",".join(excluded),
        "sonar.qualitygate.wait": "true",
        "sonar.qualitygate.timeout": "600",
        **coverage_properties(work),
    }
    if any(work.rglob("*.java")):
        empty = work / ".sonar-no-binaries"
        empty.mkdir(exist_ok=True)
        found["sonar.java.binaries"] = empty.name
    return found


def _plain_scan(entry: Entry, work: Path, props: dict[str, str], shell: Shell) -> int:
    flags = " ".join(shlex.quote(f"-D{name}={value}") for name, value in props.items())
    image = entry.settings["SONAR_SCANNER_IMAGE"]
    command = f"docker run --rm -e SONAR_TOKEN -v {shlex.quote(str(work))}:/usr/src {image} {flags}"
    return int(shell(command, cwd=Path.cwd(), env=dict(os.environ)))


def _dotnet_scan(entry: Entry, work: Path, props: dict[str, str], shell: Shell, steps: Steps) -> int:
    tools = 'export PATH="$PATH:$HOME/.dotnet/tools"'
    begin_args = " ".join(
        shlex.quote(f"/d:{name}={value}")
        for name, value in props.items()
        if name not in {"sonar.projectKey", "sonar.organization"}
    )
    with_token = dict(os.environ)
    merged = {**os.environ, **entry.settings, "CI": "true"}
    without_token = {name: value for name, value in merged.items() if name != "SONAR_TOKEN"}
    if shell("dotnet tool install --global dotnet-sonarscanner", cwd=work, env=with_token) not in {0, 1}:
        return 1
    begin = (
        f"{tools} && dotnet sonarscanner begin /k:{shlex.quote(props['sonar.projectKey'])} "
        f"/o:{shlex.quote(props['sonar.organization'])} /d:sonar.token=\"$SONAR_TOKEN\" {begin_args}"
    )
    if shell(begin, cwd=work, env=with_token) != 0:
        return 1
    for folder, command in steps(entry):
        if shell(command, cwd=folder, env=without_token) != 0:
            print("the build failed; SonarCloud gets what was built so far")
            break
    return int(shell(f'{tools} && dotnet sonarscanner end /d:sonar.token="$SONAR_TOKEN"', cwd=work, env=with_token))


def check_sonar(entry: Entry, work: Path, shell: Shell, steps: Steps) -> Outcome:
    settings = entry.settings
    token = os.environ.get("SONAR_TOKEN", "")
    if not token:
        return "na", "SonarCloud off (no SONAR_TOKEN secret)"
    if not settings.get("SONAR_ORGANIZATION"):
        return "missing", "set SONAR_ORGANIZATION (your SonarCloud organisation key) in config or Variables"
    only_dotnet = bool(entry.parts) and all(part["stack"] == "dotnet" for part in entry.parts)
    builds = sonar_builds_dotnet(entry)
    if only_dotnet and not builds:
        return "na", "C# needs a build; SONAR_BUILD_DOTNET is false (CodeQL still covers C#)"
    host = settings["SONAR_HOST_URL"].rstrip("/")
    if not host.startswith("https://"):
        return "missing", "SONAR_HOST_URL must start with https:// (the token must never travel in clear text)"
    key = f"{settings['SONAR_PROJECT_PREFIX']}_{entry.id}"
    try:
        ensure_project(host, token, settings["SONAR_ORGANIZATION"], key, f"{entry.name} ({entry.project or 'checker'})")
    except (RuntimeError, urllib.error.URLError) as error:
        return "missing", f"{error}; re-run it"
    props = _properties(entry, work, key)
    code = _dotnet_scan(entry, work, props, shell, steps) if builds else _plain_scan(entry, work, props, shell)
    link = f"{host}/project/overview?id={key}"
    gate = "quality gate passed" if code == 0 else "quality gate failed or scan error"
    return ("pass" if code == 0 else "fail"), f"{gate}; {measures(host, token, key)}; {link}"
