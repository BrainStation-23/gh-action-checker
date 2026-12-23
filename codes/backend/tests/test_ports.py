"""The two checks that ask a started project for an answer: a port that speaks something else than HTTP is not one."""

from __future__ import annotations

import socket
import threading
import unittest
from unittest import mock

import architecture_check
import docker_check


class PortTest(unittest.TestCase):
    """A little server that says one thing to everyone and hangs up."""

    def port(self, says: bytes) -> int:
        server = socket.create_server(("127.0.0.1", 0))
        self.addCleanup(server.close)

        def answer() -> None:
            while True:
                try:
                    caller, _ = server.accept()
                except OSError:
                    return
                with caller:
                    caller.recv(1024)
                    caller.sendall(says)

        threading.Thread(target=answer, daemon=True).start()
        return int(server.getsockname()[1])

    def answers(self, says: bytes) -> tuple[str, bool]:
        port = self.port(says)
        with mock.patch("time.sleep"):
            return architecture_check._answers(port, ["/"], 0.2), docker_check._answers(f"http://127.0.0.1:{port}/", 0.2)

    def test_a_mail_port_is_no_answer_and_no_crash(self) -> None:
        self.assertEqual(self.answers(b"220 mail.test ESMTP ready\r\n"), ("", False))

    def test_a_page_is_an_answer(self) -> None:
        self.assertEqual(self.answers(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok"), ("/", True))


if __name__ == "__main__":
    unittest.main()
