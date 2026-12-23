"""One file for each tool. A new tool is a function here and a line in CollectionName."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Final

from app.contracts import File
from app.enums import CollectionName
from app.modules.apidoc.book import Book
from app.modules.apidoc.makers.bruno import bruno
from app.modules.apidoc.makers.insomnia import insomnia
from app.modules.apidoc.makers.plain import http
from app.modules.apidoc.makers.postman import environment, postman

type Maker = Callable[[Book], File]

MAKERS: Final[Mapping[CollectionName, Maker]] = {
    CollectionName.POSTMAN: postman,
    CollectionName.POSTMAN_HERE: lambda book: environment(book, book.here, "here"),
    CollectionName.POSTMAN_SERVER: lambda book: environment(book, book.server, "server"),
    CollectionName.INSOMNIA: insomnia,
    CollectionName.BRUNO: bruno,
    CollectionName.HTTP: http,
}
"""The OpenAPI files are the document itself, so they have no maker."""
