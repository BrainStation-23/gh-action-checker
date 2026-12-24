"""Serve the checker's pages on this machine, with a Sync button that rebuilds every page from the saved results.

    uv run --no-project --with pyyaml python3 scripts/serve.py [port]

Sync puts back the pages an earlier Sync rebuilt (they are tracked, so git would refuse the pull), pulls the latest
version (git pull --ff-only; a pull that cannot fast-forward is reported, nothing else is touched), then rebuilds the scoreboards, the trainer pages and the results site's data. It never checks out or runs learner code:
it only reads modules/*/results. The server listens on 127.0.0.1 only, answers only to a loopback Host (so another
site cannot reach it through DNS), serves no dot-file or dot-folder (.git, .env), and starts a sync only on a POST
that carries the page's own header, so a link or a form on another site cannot start one.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import threading
import time
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
STEP_SECONDS = 300
HEADER = "X-Checker-Sync"
PULL = "Pull saved results"
# Written by the rebuild steps only, never by hand: safe to put back to the committed version before a pull.
GENERATED = ("SCOREBOARD.md", "index.html", "docs/data/site.js", "modules/*/SCOREBOARD.md", "modules/*/scoreboard.csv",
             "modules/*/site.json", "modules/*/reports/*.md", "modules/*/problem-statements.md", "trainer-reports/*")


def steps(empty: str) -> list[tuple[str, list[str], dict[str, str]]]:
    python = sys.executable
    rebuild = {"FRESH": "[]", "PLAN_STATE": "{}"}
    return [
        (PULL, ["git", "-c", "advice.diverging=false", "pull", "--ff-only", "--quiet"], {}),
        ("Scoreboards", [python, "scripts/scoreboard.py", empty, "."], rebuild),
        ("Trainer pages", [python, "scripts/summary.py"], {}),
        ("Results site data", [python, "scripts/site_data.py", "."], {}),
    ]


def restore_generated() -> None:
    """Put the rebuilt pages back to the committed version; every other local change stays as it is."""
    listed = subprocess.run(["git", "ls-files", "--modified", "-z", "--", *GENERATED], cwd=ROOT, capture_output=True, text=True, timeout=STEP_SECONDS, check=False)
    changed = [path for path in listed.stdout.split("\0") if path]
    if changed:
        subprocess.run(["git", "checkout", "--quiet", "--", *changed], cwd=ROOT, capture_output=True, timeout=STEP_SECONDS, check=False)


class Sync:
    """One sync at a time; the last result is kept for the page to read."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.running = False
        self.last: dict[str, object] | None = None

    def state(self) -> dict[str, object]:
        return {"running": self.running, "last": self.last}

    def start(self) -> bool:
        with self.lock:
            if self.running:
                return False
            self.running = True
        threading.Thread(target=self._run, daemon=True).start()
        return True

    def _run(self) -> None:
        done: list[dict[str, object]] = []
        started = time.time()
        with tempfile.TemporaryDirectory() as empty:
            for name, command, extra in steps(empty):
                begun = time.time()
                try:
                    if name == PULL:
                        restore_generated()
                    result = subprocess.run(command, cwd=ROOT, env={**os.environ, **extra}, capture_output=True, text=True, timeout=STEP_SECONDS, check=False)
                    ok, tail = result.returncode == 0, (result.stderr or result.stdout).strip().splitlines()[-3:]
                except (OSError, subprocess.TimeoutExpired) as error:
                    ok, tail = False, [type(error).__name__]
                done.append({"name": name, "ok": ok, "seconds": round(time.time() - begun, 1), "tail": tail})
                if not ok and name != PULL:
                    break
        rebuilt = all(step["ok"] for step in done if step["name"] != PULL) and len(done) == 4
        self.last = {"ok": rebuilt, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "seconds": round(time.time() - started, 1), "steps": done}
        self.running = False


SYNC = Sync()


class Handler(SimpleHTTPRequestHandler):
    def _loopback(self) -> bool:
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]")
        return host in {"127.0.0.1", "localhost", "::1"}

    def _json(self, status: HTTPStatus, body: dict[str, object]) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _hidden(self) -> bool:
        """Whether the file that would be sent is, or lies in, a dot-file or dot-folder. It is asked of the path the
        server itself opens, so no other way to write the address (%2eenv) gets past it."""
        inside = os.path.relpath(self.translate_path(self.path), self.directory)
        return inside != os.curdir and any(part.startswith(".") for part in Path(inside).parts)

    def _refused(self) -> bool:
        if not self._loopback():
            self.send_error(HTTPStatus.FORBIDDEN)
            return True
        if self._hidden():
            self.send_error(HTTPStatus.NOT_FOUND)
            return True
        return False

    def do_GET(self) -> None:  # noqa: N802 (http.server's name)
        if self._refused():
            return
        if urlsplit(self.path).path == "/api/sync":
            self._json(HTTPStatus.OK, SYNC.state())
            return
        super().do_GET()

    def do_HEAD(self) -> None:  # noqa: N802
        if not self._refused():
            super().do_HEAD()

    def do_POST(self) -> None:  # noqa: N802
        if not self._loopback() or urlsplit(self.path).path != "/api/sync" or self.headers.get(HEADER) != "1":
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).hostname not in {"127.0.0.1", "localhost", "::1"}:
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        started = SYNC.start()
        self._json(HTTPStatus.ACCEPTED if started else HTTPStatus.CONFLICT, SYNC.state())

    def end_headers(self) -> None:
        if not urlsplit(self.path).path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        if urlsplit(self.path).path != "/api/sync":
            super().log_message(format, *args)


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    print(f"Serving {ROOT.name} on http://127.0.0.1:{port}/ (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    main()
