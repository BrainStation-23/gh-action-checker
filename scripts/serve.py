"""Serve the checker's pages on this machine, with a Sync button that rebuilds every page from the saved results.

    uv run --no-project --with pyyaml python3 scripts/serve.py [port]

Sync pulls the latest saved results (git pull --ff-only; skipped with a note when it cannot fast-forward), then
rebuilds the scoreboards, the trainer pages and the results site's data. It never checks out or runs learner code:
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


def steps(empty: str) -> list[tuple[str, list[str], dict[str, str]]]:
    python = sys.executable
    rebuild = {"FRESH": "[]", "PLAN_STATE": "{}"}
    return [
        ("Pull saved results", ["git", "pull", "--ff-only", "--quiet"], {}),
        ("Scoreboards", [python, "scripts/scoreboard.py", empty, "."], rebuild),
        ("Trainer pages", [python, "scripts/summary.py"], {}),
        ("Results site data", [python, "scripts/site_data.py", "."], {}),
    ]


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
                    result = subprocess.run(command, cwd=ROOT, env={**os.environ, **extra}, capture_output=True, text=True, timeout=STEP_SECONDS, check=False)
                    ok, tail = result.returncode == 0, (result.stderr or result.stdout).strip().splitlines()[-3:]
                except (OSError, subprocess.TimeoutExpired) as error:
                    ok, tail = False, [type(error).__name__]
                done.append({"name": name, "ok": ok, "seconds": round(time.time() - begun, 1), "tail": tail})
                if not ok and name != "Pull saved results":
                    break
        rebuilt = all(step["ok"] for step in done if step["name"] != "Pull saved results") and len(done) == 4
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

    def do_GET(self) -> None:  # noqa: N802 (http.server's name)
        if not self._loopback():
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        path = urlsplit(self.path).path
        if path == "/api/sync":
            self._json(HTTPStatus.OK, SYNC.state())
            return
        if any(part.startswith(".") for part in path.split("/") if part):
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        super().do_GET()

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
