"""Shared page parts for the trainer pages, from the one source the results site also loads: searchable dropdowns
(docs/assets/js/combo.js, css/combo.css) and data tables (js/datatable.js, css/datatable.css), inlined here so a
report page works on its own."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "docs" / "assets"
CSS = "".join((ROOT / "css" / name).read_text(encoding="utf-8") for name in ("combo.css", "datatable.css", "tiles.css"))
JS = "".join((ROOT / "js" / name).read_text(encoding="utf-8") for name in ("paper/xlsx.js", "combo.js", "datatable.js", "sync.js"))
