"""Finds the app object of a FastAPI, Starlette or Flask project and the command that serves it. The files are only read,
never run: which file holds the app differs from project to project (main.py, app/main.py, src/shop/main.py, a factory)."""

from __future__ import annotations

import ast
import os
import shlex
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

ASGI, FLASK = "uvicorn", "flask"
SERVERS = {"FastAPI": ASGI, "Starlette": ASGI, "Litestar": ASGI, "Quart": ASGI, "Flask": FLASK}
FIRST = ("main", "app", "asgi", "wsgi", "server", "application", "api", "run", "__init__")
USUAL = frozenset({"app", "application", "api", "create_app"})
ASIDE = frozenset({"test", "tests", "docs", "examples", "migrations", "alembic", "node_modules", "venv", "site-packages", "build", "dist"})
MOST = 500_000  # bytes: a longer file is generated


@dataclass(frozen=True)
class App:
    server: str
    module: str
    name: str
    factory: bool
    home: str  # the folder the module is imported from, as seen from the part's folder


@dataclass
class Source:
    path: Path
    tree: ast.Module
    apps: dict[str, str]  # name: server
    factories: dict[str, str]


def _maker(node: ast.AST | None) -> str:
    """The name called in FastAPI(...), fastapi.FastAPI(...) or create_app()."""
    if not isinstance(node, ast.Call):
        return ""
    if isinstance(node.func, ast.Attribute):
        return node.func.attr
    return node.func.id if isinstance(node.func, ast.Name) else ""


def _top(body: list[ast.stmt]) -> Iterator[ast.stmt]:
    for node in body:
        yield node
        if isinstance(node, ast.Try):
            yield from _top(node.body)


def _named(node: ast.stmt) -> tuple[str, str]:
    """(app, FastAPI) for `app = FastAPI()` and `app: FastAPI = FastAPI()`."""
    if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name):
        return node.targets[0].id, _maker(node.value)
    if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
        return node.target.id, _maker(node.value)
    return "", ""


def _made_by(node: ast.FunctionDef) -> str:
    """The server of the app a function gives back. One that must be given something is no factory a server can call."""
    needed = len(node.args.posonlyargs) + len(node.args.args) - len(node.args.defaults)
    if needed or None in node.args.kw_defaults or not any(isinstance(one, ast.Return) and one.value for one in ast.walk(node)):
        return ""
    return next((SERVERS[_maker(one)] for one in ast.walk(node) if _maker(one) in SERVERS), "")


def _read(path: Path) -> Source | None:
    try:
        if path.stat().st_size > MOST:
            return None
        tree = ast.parse(path.read_text(encoding="utf-8-sig", errors="replace"))
    except (OSError, SyntaxError, ValueError, RecursionError, MemoryError):
        return None
    nodes = list(_top(tree.body))
    named = (_named(node) for node in nodes)
    apps = {name: SERVERS[maker] for name, maker in named if maker in SERVERS}
    factories = {node.name: made for node in nodes if isinstance(node, ast.FunctionDef) and (made := _made_by(node))}
    return Source(path, tree, apps, factories)


def _sources(folder: Path) -> list[Source]:
    found = []
    for place, children, files in os.walk(folder):
        children[:] = sorted(child for child in children if child not in ASIDE and not child.startswith((".", "_")))
        paths = (Path(place) / name for name in sorted(files) if name.endswith(".py") and not name.startswith(("test_", "conftest")))
        found += [source for path in paths if (source := _read(path))]
    known = {name: server for source in found for name, server in source.factories.items()}
    for source in found:
        called = (_named(node) for node in _top(source.tree.body))
        source.apps.update({name: known[maker] for name, maker in called if maker in known})
    return found


def _wanted(tree: ast.Module) -> tuple[set[str], bool]:
    """The first word of each import, and whether one is relative (from .routes import router)."""
    words, relative = set(), False
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            words |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom) and node.level:
            relative = True
        elif isinstance(node, ast.ImportFrom) and node.module:
            words.add(node.module.split(".")[0])
    return words, relative


def _home(source: Source, folder: Path) -> Path:
    """The folder Python must start from: where the file's own imports are found, else the one above its package."""
    words, relative = _wanted(source.tree)
    near = source.path.parent
    places = [place for place in (*reversed(near.parents), near) if place.is_relative_to(folder)]
    for place in places:
        if any((place / f"{word}.py").is_file() or ((place / word).is_dir() and any((place / word).rglob("*.py"))) for word in words):
            return place
    if relative and near != folder and not (near / "__init__.py").is_file():
        return near.parent
    while near != folder and (near / "__init__.py").is_file():
        near = near.parent
    return near


def _app_of(source: Source, name: str, server: str, folder: Path) -> App | None:
    home = _home(source, folder)
    words = [word for word in source.path.relative_to(home).with_suffix("").parts if word != "__init__"]
    if not words or not all(word.isidentifier() for word in words):
        return None
    return App(server, ".".join(words), name, name not in source.apps, str(home.relative_to(folder)))


def find(folder: Path) -> App | None:
    """An app object before a factory, `app` before another name, main.py before the rest, the top before deeper files."""
    ranked = []
    for source in _sources(folder):
        stem = source.path.stem
        place = (FIRST.index(stem) if stem in FIRST else len(FIRST), len(source.path.parts), str(source.path))
        ranked += [((name not in source.apps, name not in USUAL, *place), name, server, source)
                   for name, server in {**source.factories, **source.apps}.items()]
    found = (_app_of(source, name, server, folder) for _, name, server, source in sorted(ranked, key=lambda one: one[0]))
    return next((app for app in found if app), None)


def serve(folder: Path) -> str:
    """The command that starts the project on $PORT."""
    django = [path for depth in ("manage.py", "*/manage.py") for path in sorted(folder.glob(depth))
              if "django" in path.read_text(encoding="utf-8", errors="replace").lower()]
    if django:
        return f'python {shlex.quote(str(django[0].relative_to(folder)))} runserver "127.0.0.1:$PORT" --noreload'
    app = find(folder)
    if app is None and any("flask" in _wanted(source.tree)[0] for source in _sources(folder)):
        return 'python -m flask run --port "$PORT"'  # Flask's own search, and FLASK_APP
    if app is None:
        return "echo 'no FastAPI, Flask or Django app was found in this folder'; exit 1"
    if app.server == FLASK:
        path = "" if app.home == "." else f"PYTHONPATH={shlex.quote(app.home)} "
        return f'{path}python -m flask --app {app.module}:{app.name} run --port "$PORT"'
    options = ("" if app.home == "." else f" --app-dir {shlex.quote(app.home)}") + (" --factory" if app.factory else "")
    return f'python -m uvicorn {app.module}:{app.name}{options} --host 127.0.0.1 --port "$PORT"'
