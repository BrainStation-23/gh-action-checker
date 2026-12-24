"""The older local server (scripts/serve.py): what it must never give out."""

import tempfile
import threading
import unittest
from functools import partial
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path

import serve


class Quiet(serve.Handler):
    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        pass


class LocalServer(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        root = Path(folder.name)
        for name in ("page.html", "docker/.env", "docker/open.txt", ".git/config"):
            (root / name).parent.mkdir(exist_ok=True)
            (root / name).write_text("text")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root)))
        self.port = server.server_port
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

    def ask(self, method: str, address: str, host: str = "127.0.0.1") -> int:
        line = HTTPConnection("127.0.0.1", self.port, timeout=5)
        self.addCleanup(line.close)
        line.request(method, address, headers={"Host": host})
        return line.getresponse().status

    def test_a_hidden_file_is_never_given_however_its_address_is_written(self) -> None:
        hidden = ("/docker/.env", "/docker/%2eenv", "/docker/%2Eenv?a=1", "/%2egit/config", "//.git/config", "/docker/%2e%2e/.git/config", "/docker%2f.env")
        for method in ("GET", "HEAD"):
            for address in hidden:
                self.assertEqual(self.ask(method, address), 404, f"{method} {address}")

    def test_other_files_are_given(self) -> None:
        for method in ("GET", "HEAD"):
            for address in ("/", "/page.html", "/page.html?a=.b", "/docker/open.txt"):
                self.assertEqual(self.ask(method, address), 200, f"{method} {address}")
        self.assertEqual(self.ask("GET", "/api/sync"), 200)

    def test_only_this_machine_is_answered(self) -> None:
        for method in ("GET", "HEAD", "POST"):
            self.assertEqual(self.ask(method, "/page.html", "elsewhere.example"), 403, method)
