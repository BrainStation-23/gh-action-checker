// Data tables: every table marked data-table gets column sorting (click a heading), a search over its rows and
// pages of rows. Rows another filter hides (the hidden attribute) stay hidden and are not counted; this script
// hides rows only with its own classes, so it never fights the page's filters. A table whose rows are redrawn
// (the results site) is sorted and paged again after each redraw.
(() => {
  const SIZES = [10, 25, 50, 0];
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10l4-4 4 4M8 14l4 4 4-4"/></svg>';

  const valueOf = (cell) => {
    if (!cell) return "";
    const text = (cell.dataset.sort ?? cell.textContent).trim();
    const number = /^[^\d-]*(-?\d+(?:\.\d+)?)/.exec(text.replace(/,/g, ""));
    return number && /^[\s#~≈]*-?\d/.test(text) ? Number(number[1]) : text.toLowerCase();
  };
  const compare = (one, two) => (typeof one === "number" && typeof two === "number" ? one - two : collator.compare(String(one), String(two)));


  // Export: the rows the reader sees now (search and filters applied, every page, in the current order).
  const squash = (text) => text.replace(/\s+/g, " ").trim();
  function cellText(cell) {
    const spoken = cell.querySelector(".sr");
    if (spoken) return squash(spoken.textContent);
    const parts = [];
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.parentElement?.closest("svg, .ava, .dt-sort svg") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) parts.push(node.textContent);
    return squash(parts.join(" "));
  }
  function grid(table) {
    const head = [...table.tHead.rows[table.tHead.rows.length - 1].cells].map(cellText);
    const rows = [...table.tBodies[0].rows]
      .filter((row) => !row.hidden && !row.classList.contains("dt-miss") && !row.classList.contains("bones") && !row.classList.contains("group"))
      .map((row) => [...row.cells].map(cellText));
    return { head, rows };
  }
  const fileName = (label, ext) => `${squash(document.title.split("·")[0]).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "table"}-${label}.${ext}`;
  function save(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const escapeHtml = (text) => text.replace(/[&<>"]/g, (one) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[one]);
  const EXPORTS = {
    text({ head, rows }, label) {
      const widths = head.map((_, index) => Math.min(48, Math.max(...[head, ...rows].map((row) => (row[index] || "").length))));
      const line = (row) => row.map((value, index) => (value || "").slice(0, 48).padEnd(widths[index])).join("  ").trimEnd();
      const text = [line(head), widths.map((width) => "-".repeat(width)).join("  "), ...rows.map(line)].join("\n") + "\n";
      save(new Blob([text], { type: "text/plain;charset=utf-8" }), fileName(label, "txt"));
    },
    excel({ head, rows }, label) {
      if (!window.gac?.xlsx) return;
      const widths = head.map((_, index) => Math.min(60, Math.max(8, ...[head, ...rows].map((row) => (row[index] || "").length + 2))));
      const numeric = rows.map((row) => row.map((value) => (/^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value)));
      save(window.gac.xlsx([{ name: label, header: true, widths, rows: [head, ...numeric] }]), fileName(label, "xlsx"));
    },
    markdown({ head, rows }, label) {
      const cell = (value) => (value || "").replace(/\|/g, "\\|");
      const text = [`# ${squash(document.title)}`, "", `| ${head.map(cell).join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`,
        ...rows.map((row) => `| ${row.map(cell).join(" | ")} |`)].join("\n") + "\n";
      save(new Blob([text], { type: "text/markdown;charset=utf-8" }), fileName(label, "md"));
    },
    pdf({ head, rows }, label) {
      // The browser's own print dialog, on a plain copy of the table: "Save as PDF" there writes the file.
      const frame = Object.assign(document.createElement("iframe"), { title: "Print" });
      frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0";
      document.body.append(frame);
      const html = `<!doctype html><meta charset="utf-8"><title>${escapeHtml(fileName(label, "pdf").replace(/\.pdf$/, ""))}</title>
<style>@page{margin:14mm}body{font:11px/1.45 system-ui,sans-serif;color:#111}h1{font-size:16px;margin:0 0 10px}
table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:5px 7px;border-bottom:1px solid #ddd}
th{font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:#555}tr{break-inside:avoid}</style>
<h1>${escapeHtml(squash(document.title))}</h1><table><thead><tr>${head.map((value) => `<th>${escapeHtml(value)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((row) => `<tr>${row.map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      frame.contentDocument.open();
      frame.contentDocument.write(html);
      frame.contentDocument.close();
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => frame.remove(), 60000);
    },
  };

  function enhance(table) {
    if (table.dataset.tableReady || !table.tHead || !table.tBodies[0]) return;
    table.dataset.tableReady = "1";
    const body = table.tBodies[0];
    const holder = table.closest(".scroll") || table;
    const bar = document.createElement("div");
    const find = document.createElement("input");
    const size = document.createElement("select");
    const count = document.createElement("span");
    const pager = document.createElement("span");
    const label = table.dataset.table || "rows";
    bar.className = "dt-bar";
    find.type = "search";
    find.className = "dt-find";
    find.placeholder = `Search ${label}`;
    find.setAttribute("aria-label", `Search ${label}`);
    find.autocomplete = "off";
    find.spellcheck = false;
    size.className = "dt-size";
    size.setAttribute("aria-label", "Rows per page");
    size.setAttribute("data-combo", "");
    size.dataset.icon = "rows";
    for (const value of SIZES) size.append(new Option(value ? `${value} a page` : "Every row", String(value)));
    size.value = table.dataset.pageSize || "10";
    count.className = "dt-count";
    count.setAttribute("aria-live", "polite");
    pager.className = "dt-pager";
    const searchable = table.dataset.tableSearch !== "off";
    const exporter = document.createElement("select");
    exporter.className = "dt-export";
    exporter.setAttribute("aria-label", `Export the ${label} shown`);
    exporter.setAttribute("data-combo", "");
    exporter.setAttribute("data-action", "");
    exporter.dataset.icon = "export";
    for (const [value, text, icon] of [["", "Export", "export"], ["text", "Text (.txt)", "txt"], ["excel", "Excel (.xlsx)", "sheet"], ["markdown", "Markdown (.md)", "md"], ["pdf", "PDF (print)", "print"]]) {
      const option = new Option(text, value);
      option.dataset.icon = icon;
      exporter.append(option);
    }
    exporter.addEventListener("change", () => {
      const kind = exporter.value;
      if (!kind) return;
      EXPORTS[kind](grid(table), label);
      exporter.value = "";
      exporter.dispatchEvent(new Event("refresh"));
    });
    // A page with an export of its own turns this one off (data-table-export="off").
    const exports = table.dataset.tableExport !== "off";
    bar.append(...(searchable ? [find] : []), size, count, pager, ...(exports ? [exporter] : []));
    // Bar and table share one wrapper, so a grid or flex layout around the table still sees one item.
    const frame = document.createElement("div");
    frame.className = "dt";
    holder.replaceWith(frame);
    frame.append(bar, holder);
    window.combo?.(size);
    if (exports) window.combo?.(exporter);

    let sortColumn = -1;
    let ascending = true;
    let page = 0;
    let busy = false;

    const grouped = () => body.querySelector("tr.group") !== null;
    const rows = () => [...body.rows].filter((row) => !row.classList.contains("bones"));

    function headings() {
      [...(table.tHead.rows[table.tHead.rows.length - 1]?.cells || [])].forEach((cell, index) => {
        if (cell.dataset.sortReady || cell.hasAttribute("data-nosort")) return;
        cell.dataset.sortReady = "1";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "dt-sort";
        // A control of the page's own (data-keep) stays beside the sort button, never inside it.
        button.append(...[...cell.childNodes].filter((node) => !node.dataset || !("keep" in node.dataset)));
        button.insertAdjacentHTML("beforeend", ICON);
        cell.append(button);
        cell.setAttribute("aria-sort", "none");
        button.addEventListener("click", () => {
          ascending = sortColumn === index ? !ascending : typeof valueOf(rows()[0]?.cells[index]) !== "number";
          sortColumn = index;
          page = 0;
          apply();
        });
      });
    }

    function apply() {
      if (busy) return;
      busy = true;
      headings();
      const query = find.value.trim().toLowerCase();
      const all = rows();
      const canOrder = !grouped();
      if (canOrder && sortColumn >= 0) {
        const ordered = [...all].sort((one, two) => compare(valueOf(one.cells[sortColumn]), valueOf(two.cells[sortColumn])) * (ascending ? 1 : -1));
        body.append(...ordered);
      }
      [...table.tHead.rows[table.tHead.rows.length - 1].cells].forEach((cell, index) => {
        cell.setAttribute("aria-sort", index === sortColumn && canOrder ? (ascending ? "ascending" : "descending") : "none");
      });
      const matching = [];
      for (const row of all) {
        const miss = Boolean(query) && !row.textContent.toLowerCase().includes(query);
        row.classList.toggle("dt-miss", miss);
        if (!miss && !row.hidden && !row.classList.contains("group")) matching.push(row);
      }
      const per = Number(size.value) || matching.length || 1;
      const pages = Math.max(1, Math.ceil(matching.length / per));
      page = Math.min(page, pages - 1);
      const first = page * per;
      const onPage = new Set(canOrder ? matching.slice(first, first + per) : matching);
      for (const row of matching) row.classList.toggle("dt-off", !onPage.has(row));
      count.textContent = matching.length ? `${first + 1}–${Math.min(first + per, matching.length)} of ${matching.length}` : `0 ${label}`;
      pager.replaceChildren();
      bar.classList.toggle("dt-small", all.length <= 10 && !query && document.activeElement !== find);
      if (pages > 1 && canOrder) {
        const step = (text, to, name) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = text;
          button.setAttribute("aria-label", name);
          button.disabled = to < 0 || to >= pages;
          button.addEventListener("click", () => { page = to; apply(); });
          return button;
        };
        pager.append(step("‹", page - 1, "Previous page"));
        for (let index = 0; index < pages; index += 1) {
          const button = step(String(index + 1), index, `Page ${index + 1}`);
          if (index === page) button.setAttribute("aria-current", "page");
          pager.append(button);
        }
        pager.append(step("›", page + 1, "Next page"));
      }
      queueMicrotask(() => { busy = false; });
    }

    find.addEventListener("input", () => { page = 0; apply(); });
    // The page's own sort control hands the order back to the page.
    table.addEventListener("sortreset", () => { sortColumn = -1; page = 0; apply(); });
    size.addEventListener("change", () => { page = 0; apply(); });
    // Redraws and outside filters: the page replaces rows or sets hidden on them; the classes set here are ignored.
    new MutationObserver(() => { if (!busy) requestAnimationFrame(apply); })
      .observe(table, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    apply();
  }

  window.datatable = enhance;
  const scan = () => document.querySelectorAll("table[data-table]").forEach(enhance);
  scan();
  // Tables drawn later (a learner card opened, the learner page loaded) are picked up once they appear.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  }).observe(document.body, { childList: true, subtree: true });
})();
