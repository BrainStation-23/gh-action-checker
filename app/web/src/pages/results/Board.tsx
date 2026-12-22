// The learner table: search, filters, one row per learner with every scored item, and the learners picked in it.
import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { reportPaper } from "../../files/report";
import { average, bandTone, categoryOf, levelsOf, markOf, nameParts, projectShort, stackName, statusWord, toneOf } from "../../lib/results";
import { go, Link } from "../../lib/router";
import type { Item, Learner, Module } from "../../lib/types";
import { useWords } from "../../lib/words";
import { Avatar, Button, Empty, Icon, Meter, Segments } from "../../ui/base";
import { ExportMenu } from "../../ui/export";
import { Mark, Select } from "../../ui/select";
import { CLEAR, FACETS, chartFilter, facetOptions, matches, type View } from "./state";

const FACET_ICONS = { level: "layers", stack: "cube", project: "folder", band: "medal", needs: "s-partial" } as const;
const SUGGEST = 6;
const PAGES = ["10", "25", "50", "all"];
const pageOf = (learner: Learner) => `/learner/${learner.id}`;

function Marked({ text, find }: { text: string; find: string }) {
  const words = find.split(/\s+/).filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return text;
  return text.split(new RegExp(`(${words.join("|")})`, "ig")).map((part, at) => (at % 2 ? <mark key={at}>{part}</mark> : part));
}

/* As the trainer types: the table narrows, and the first matches show under the field with their marks. */
function Find({ module, view, onOpen }: { module: Module; view: View; onOpen: (id: string) => void }) {
  const { t, num } = useWords();
  const [text, setText] = useState(view.find);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  useEffect(() => { setText((now) => (view.find === now.trim() ? now : view.find)); }, [view.find]);
  const found = text.trim() ? module.learners.filter((learner) => matches(learner, text)).slice(0, SUGGEST) : [];
  const pick = (learner: Learner | undefined) => { if (learner) { setOpen(false); onOpen(learner.id); } };
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length) { event.preventDefault(); setOpen(true); setActive((active + step + found.length) % found.length); return; }
    if (event.key === "Enter" && active >= 0) { event.preventDefault(); pick(found[active]); return; }
    if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); }
  };
  const shown = open && found.length > 0;
  return <div className="find" onBlur={() => { setOpen(false); }}>
    <label className="field"><Icon name="search" /><input type="search" data-find data-testid="results-search" autoComplete="off" spellCheck={false} role="combobox" aria-expanded={shown} aria-controls={id} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
      aria-label={t("find")} placeholder={t("find")} value={text} onFocus={() => { setOpen(true); }} onKeyDown={keys}
      onChange={(event) => { setText(event.target.value); setOpen(true); setActive(-1); view.set({ q: event.target.value.trim() }); }} /><kbd aria-hidden="true">/</kbd></label>
    {shown && <ul className="menu-box suggest" role="listbox" id={id} aria-label={t("find.matches")}>
      {found.map((learner, at) => <li key={learner.id} id={`${id}-${at}`} role="option" aria-selected={at === active} data-active={at === active || undefined} data-testid={`results-suggest-${learner.id}`}
        onPointerMove={() => { if (active !== at) setActive(at); }} onPointerDown={(event) => { event.preventDefault(); }} onClick={() => { pick(learner); }}>
        <Avatar name={learner.name} repo={learner.repo} size="sm" /><span><b><Marked text={learner.name} find={text} /></b><small>{learner.repo}</small></span><em>{num(learner.percent)}%</em></li>)}
    </ul>}
  </div>;
}

function Tools({ module, view, list, onOpen }: { module: Module; view: View; list: Learner[]; onOpen: (id: string) => void }) {
  const words = useWords();
  const { t, digits } = words;
  const chart = chartFilter(module, view, words);
  const filtered = Boolean(chart || view.find || view.show !== "all" || FACETS.some((facet) => view.facets[facet].length));
  return <div className="board-tools">
    <Find module={module} view={view} onOpen={onOpen} />
    <Segments label={t("show")} testid="results-show" value={view.show} onPick={(show) => { view.set({ show: show === "all" ? null : show }); }}
      options={[{ value: "all", label: t("show.all") }, { value: "yes", label: t("passed") }, { value: "no", label: t("notyet") }]} />
    <div className="right"><ExportMenu label={t("export.shown")} testid="results-export-shown" paper={() => (list.length ? reportPaper(module, list, words) : null)} /></div>
    <div className="filters">
      {FACETS.map((facet) => { const options = facetOptions(module, facet, words); return options.length > 0 && <Select key={facet} multiple label={t(`facet.${facet}`)} icon={FACET_ICONS[facet]} options={options} value={view.facets[facet]} testid={`results-${facet}`} onPick={(value) => { view.set({ [facet]: value.join(",") }); }} />; })}
      {levelsOf(module).length > 0 && <Button icon="group" aria-pressed={view.group} data-testid="results-group-level" onClick={() => { view.set({ group: view.group ? null : "1" }); }}>{t("group.level")}</Button>}
      <Select label={t("sort")} icon="sort" value={[view.sort]} testid="results-sort" onPick={([sort]) => { view.set({ sort: sort === "result" ? null : sort ?? null }); }}
        options={[{ value: "result", label: t("sort.result"), icon: "passed" }, { value: "score", label: t("sort.score"), icon: "trend" }, { value: "name", label: t("sort.name"), icon: "az" }, ...module.scoring.items.map((item) => ({ value: item.key, label: item.title, icon: words.site.icons.items[item.key] ?? "file" }))]} />
      <span className="count" role="status">{t("count.of", { a: list.length, b: module.learners.length })}</span>
      {chart && <Button look="quiet" icon="s-clear" className="set" data-testid="results-clear-filter" onClick={() => { view.set({ mark: null, bucket: null }); }}>{chart}</Button>}
      {filtered && <Button look="quiet" icon="undo" data-testid="results-clear-all" onClick={() => { view.set(CLEAR); }}>{t("clear")}</Button>}
    </div>
    <span className="sr">{digits(list.length)}</span>
  </div>;
}

function Tile({ module, learner, item }: { module: Module; learner: Learner; item: Item }) {
  const { t, num } = useWords();
  const mark = markOf(module, learner, item.key);
  const says = `${item.title}: ${statusWord(module, mark.status)}, ${t("of", { a: mark.earned, b: mark.marks })}`;
  return <span className={`tile ${mark.status}`} data-tip={says}><Icon name={`s-${mark.status}`} />{mark.status === "partial" && <b aria-hidden="true">{num(mark.earned)}</b>}<small aria-hidden="true">{item.short ?? item.title}</small><span className="sr">{says}</span></span>;
}

function Stacks({ learner }: { learner: Learner }) {
  const { site } = useWords();
  const folders = Map.groupBy(learner.stacks, (part) => part.stack);
  return <span className="stacks">{[...folders].map(([stack, parts]) => <span key={stack} role="img" aria-label={stackName(site, stack)} data-tip={[stackName(site, stack), parts.map((part) => part.path).filter((path) => path && path !== ".").join(", ")].filter(Boolean).join(" · ")}><Mark option={{ value: stack, label: stack, image: `/stacks/${stack}.svg` }} /></span>)}</span>;
}

interface RowProps { module: Module; learner: Learner; open: boolean; picked: boolean; onOpen: (id: string) => void; onPick: (ids: string[], on: boolean) => void }
function Row({ module, learner, open, picked, onOpen, onPick }: RowProps) {
  const { t, num } = useWords();
  const { name, code } = nameParts(learner.name);
  const visit = (event: MouseEvent) => {
    if (event.target instanceof Element && event.target.closest("a, button, label, input") || String(getSelection())) return;
    if (event.metaKey || event.ctrlKey) window.open(pageOf(learner), "_blank", "noopener"); else go(pageOf(learner));
  };
  return <tr aria-current={open || undefined} className={picked ? "picked" : ""} onClick={visit} data-testid={`results-row-${learner.id}`}>
    <td className="tick"><label><input type="checkbox" checked={picked} aria-label={t("pick.one", { name })} data-testid={`results-pick-${learner.id}`} onChange={(event) => { onPick([learner.id], event.target.checked); }} /></label></td>
    <td><div className="who"><Avatar name={learner.name} repo={learner.repo} /><div><Link href={pageOf(learner)} data-row-link data-testid={`results-open-${learner.id}`}>{name}</Link>
      <small>{[code, learner.level, projectShort(module, learner.project)].filter(Boolean).join(" · ")}</small></div><Stacks learner={learner} /></div></td>
    <td className="res"><span className={`chip ${learner.passed ? "pass" : "fail"}`}><Icon name={learner.passed ? "s-pass" : "s-fail"} />{t(learner.passed ? "passed" : "notyet")}</span>
      {learner.passed ? <small>{learner.band}</small> : <small data-tip={t("needs", { list: learner.needs.join(", ") })}>{t("needs.n", { n: learner.needs.length })}<span className="sr">{learner.needs.join(", ")}</span></small>}</td>
    {module.scoring.items.map((item) => <td key={item.key} className="chk"><Tile module={module} learner={learner} item={item} /></td>)}
    <td className={`score ${bandTone(module, learner.band)}`}><b>{num(learner.percent)}<small>%</small></b><Meter share={learner.percent / 100} tone="" /></td>
    <td className="acts"><Button look="quiet" icon="results" aria-label={t("report.of", { name })} data-tip={t("report")} data-testid={`results-report-${learner.id}`} onClick={() => { onOpen(learner.id); }} />
      <Link className="btn quiet square" href={`https://github.com/${learner.repo}`} aria-label={t("repo.of", { name })} data-tip={learner.repo} data-testid={`results-repo-${learner.id}`}><Icon name="fork" /></Link></td>
  </tr>;
}

function GroupRow({ level, list, span }: { level: string; list: Learner[]; span: number }) {
  const { t } = useWords();
  return <tr className="group"><th scope="rowgroup" colSpan={span}><b>{level || t("level.none")}</b>{t("group.line", { n: list.length, passed: list.filter((learner) => learner.passed).length, mean: average(list, (learner) => learner.percent) })}</th></tr>;
}

interface BoardProps { module: Module; view: View; list: Learner[]; picks: ReadonlySet<string>; onOpen: (id: string) => void; onPick: (ids: string[], on: boolean) => void }
export function Board({ module, view, list, picks, onOpen, onPick }: BoardProps) {
  const { t, num, digits } = useWords();
  const [size, setSize] = useState("25");
  const [page, setPage] = useState(0);
  const body = useRef<HTMLTableSectionElement>(null);
  const each = size === "all" ? Math.max(1, list.length) : Number(size);
  const pages = Math.ceil(list.length / each);
  const at = Math.min(page, Math.max(0, pages - 1));
  const rows = list.slice(at * each, (at + 1) * each);
  const all = list.length > 0 && list.every((learner) => picks.has(learner.id));
  const { items } = module.scoring;
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const links = [...body.current?.querySelectorAll<HTMLElement>("[data-row-link]") ?? []];
    const next = step && links[links.indexOf(document.activeElement as HTMLElement) + step];
    if (!next || !document.activeElement?.matches("[data-row-link]")) return;
    event.preventDefault();
    next.focus();
  };
  return <section className="board" id="learners" aria-label={t("learners")}>
    <Tools module={module} view={view} list={list} onOpen={onOpen} />
    {list.length === 0 ? <Empty icon="search" title={t(module.learners.length ? "empty.filter" : "empty.module")} />
      : <div className="board-scroll"><table>
        <thead><tr><th className="tick"><label><input type="checkbox" checked={all} ref={(box) => { if (box) box.indeterminate = !all && list.some((learner) => picks.has(learner.id)); }} aria-label={t("pick.all")} data-testid="results-pick-all" onChange={(event) => { onPick(list.map((learner) => learner.id), event.target.checked); }} /></label></th>
          <th scope="col">{t("learner")}</th><th scope="col">{t("result")}</th>
          {items.map((item) => { const kind = categoryOf(module, item.category); return <th key={item.key} scope="col" className="chk" aria-sort={view.sort === item.key ? "descending" : undefined}>
            <button type="button" className={toneOf(kind.tone)} data-tip={`${item.title}: ${kind.title}, ${t("marks.n", { n: item.marks })}`} data-testid={`results-sort-${item.key}`} onClick={() => { view.set({ sort: view.sort === item.key ? null : item.key }); }}>{item.short ?? item.title}<small>{num(item.marks)}</small></button></th>; })}
          <th scope="col" className="score">{t("marks")}</th><th className="acts"><span className="sr">{t("report")}</span></th></tr></thead>
        <tbody ref={body} onKeyDown={keys}>{rows.map((learner, index) => <Fragment key={learner.id}>
          {view.group && learner.level !== rows[index - 1]?.level && <GroupRow level={learner.level} list={list.filter((one) => one.level === learner.level)} span={items.length + 5} />}
          <Row module={module} learner={learner} open={view.open === learner.id} picked={picks.has(learner.id)} onOpen={onOpen} onPick={onPick} />
        </Fragment>)}</tbody>
      </table></div>}
    {list.length > Number(PAGES[0]) && <footer className="pager">
      <Segments label={t("page.size")} testid="results-size" value={size} onPick={(next) => { setSize(next); setPage(0); }} options={PAGES.map((value) => ({ value, label: value === "all" ? t("show.all") : digits(value) }))} />
      {pages > 1 && <><Button icon="prev" aria-label={t("previous")} disabled={at === 0} data-testid="results-page-previous" onClick={() => { setPage(at - 1); }} /><span>{t("page.of", { page: at + 1, of: pages })}</span><Button icon="next" aria-label={t("next")} disabled={at === pages - 1} data-testid="results-page-next" onClick={() => { setPage(at + 1); }} /></>}
    </footer>}
  </section>;
}
