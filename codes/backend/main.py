"""Starts the results site: `make api`, or the container's own command.

It listens on 127.0.0.1. In a container HOST is 0.0.0.0 and Docker publishes the port on 127.0.0.1.
"""

from __future__ import annotations

import logging
import sys
from dataclasses import replace
from pathlib import Path

import uvicorn

BACKEND = Path(__file__).resolve().parent
sys.path[:0] = [str(BACKEND), str(BACKEND.parent.parent / "scripts")]

from app.modules.activity.service import Activity, RepoReader
from app.modules.site.source import Source
from app.settings import Settings
from app.web import create_app


def main() -> None:
    settings = Settings.read()
    if len(sys.argv) > 1:
        settings = replace(settings, port=int(sys.argv[1]))
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    activity = Activity(settings, RepoReader.from_files()) if settings.activity else None
    source = Source(activity)
    source.warm()
    if activity:
        activity.start()
    uvicorn.run(create_app(settings, source), host=settings.host, port=settings.port, log_level="warning", server_header=False)


if __name__ == "__main__":
    main()
