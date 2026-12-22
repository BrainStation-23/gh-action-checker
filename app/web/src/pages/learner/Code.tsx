// The Code tab: branches, folders, files with highlighting, README and "Go to file", all from one list of paths.
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { pageUrl, rawUrl, type Tree } from "../../lib/github";
import { kindOf, paintText } from "../../lib/highlight";
import { Markdown, pathFrom } from "../../lib/markdown";
import { go as goTo, Link } from "../../lib/router";
import { useWords } from "../../lib/words";
import { CopyButton, Empty, Icon, Segments } from "../../ui/base";
import { Ago, Allowance, bytesOf, FileIcon, Loaded, RefMenu, short, useAsked, useChoices, Wait, type TabProps } from "./kit";

interface Entry { path: string; name: string; size: number; dir: boolean }
type Dirs = Map<string, Entry[]>;
type ToPath = (path: string) => string;
const CHUNK = 200;

/* Folder path to its entries, folders first. */
function dirsOf(files: Tree["files"]): Dirs {
  const dirs: Dirs = new Map([["", []]]);
  for (const [path, size] of files) {
    const cut = path.lastIndexOf("/");
    const parent = path.slice(0, Math.max(cut, 0));
    const list = dirs.get(parent) ?? [];
    list.push({ path, name: path.slice(cut + 1), size, dir: size === -1 });
    dirs.set(parent, list);
    if (size === -1 && !dirs.has(path)) dirs.set(path, []);
  }
  for (const list of dirs.values()) list.sort((one, two) => Number(two.dir) - Number(one.dir) || one.name.localeCompare(two.name));
  return dirs;
}
/* Evidence names files loosely ("requirements/srs.md"): the exact path, else the one file that ends with it. */
function locate(files: Tree["files"], wanted: string): string | null {
  if (!wanted || files.some(([path]) => path === wanted)) return wanted;
  return files.map(([path]) => path).filter((path) => path.endsWith(`/${wanted}`)).sort((one, two) => one.length - two.length)[0] ?? null;
}
/* Letters in order, best when they sit together in the file's name. */
function rankOf(path: string, query: string): number {
  const text = path.toLowerCase();
  const at = text.lastIndexOf(query);
  if (at >= 0) return 1000 - (text.length - at - query.length) - text.length / 100;
  let from = 0;
  for (const char of query) { from = text.indexOf(char, from) + 1; if (!from) return -1; }
  return 100 - text.length / 10;
}

const DirIcon = () => <span className="file-ico dir"><Icon name="dir" /></span>;
function Folder({ dirs, parent, current, to }: { dirs: Dirs; parent: string; current: string; to: ToPath }) {
  return <ul>{dirs.get(parent)?.map((entry) => <li key={entry.path}>{entry.dir ? <Fold dirs={dirs} entry={entry} current={current} to={to} /> : <Link href={to(entry.path)} aria-current={entry.path === current ? "true" : undefined}><FileIcon path={entry.path} /><span>{entry.name}</span></Link>}</li>)}</ul>;
}
function Fold({ dirs, entry, current, to }: { dirs: Dirs; entry: Entry; current: string; to: ToPath }) {
  const inside = current === entry.path || current.startsWith(`${entry.path}/`);
  const [open, setOpen] = useState(inside);
  useEffect(() => { if (inside) setOpen(true); }, [inside]);
  return <details open={open} onToggle={(event) => { event.stopPropagation(); setOpen(event.currentTarget.open); }}><summary><Icon name="chevron" /><DirIcon /><span>{entry.name}</span></summary>{open && <Folder dirs={dirs} parent={entry.path} current={current} to={to} />}</details>;
}
function Side({ files, dirs, current, to }: { files: Tree["files"]; dirs: Dirs; current: string; to: ToPath }) {
  const { t, site } = useWords();
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim().toLowerCase().replace(/\s+/g, ""));
  const found = useMemo(() => (query ? files.filter(([, size]) => size >= 0).map(([path]) => ({ path, rank: rankOf(path, query) })).filter(({ rank }) => rank >= 0).sort((one, two) => two.rank - one.rank).slice(0, site.learner.maxFound) : []), [files, query, site]);
  return <aside><label className="field"><Icon name="search" /><input type="search" data-find data-testid="learner-find-file" placeholder={t("code.find")} aria-label={t("code.find")} autoComplete="off" spellCheck={false} value={text} onChange={(event) => { setText(event.target.value); }}
    onKeyDown={(event) => { if (event.key === "Enter" && found[0]) goTo(to(found[0].path)); if (event.key === "Escape") setText(""); }} /><kbd aria-hidden="true">/</kbd></label>
    <div className="tree">{query ? (found.length ? <ul className="found">{found.map(({ path }) => <li key={path}><Link href={to(path)}><FileIcon path={path} /><span>{path}</span></Link></li>)}</ul> : <p className="note">{t("code.none")}</p>) : <Folder dirs={dirs} parent="" current={current} to={to} />}</div></aside>;
}

const Lines = memo(function Lines({ text, grammar, line, onLine }: { text: string; grammar: string; line: number; onLine: (line: number) => void }) {
  const { t } = useWords();
  const box = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => paintText(text.replace(/\r\n?/g, "\n").replace(/\n$/, ""), grammar), [text, grammar]);
  const [shown, setShown] = useState(() => Math.max(CHUNK * 2, line + CHUNK));
  useEffect(() => {
    if (shown >= lines.length) return;
    const timer = window.setTimeout(() => { setShown(shown + CHUNK * 3); }, 40);
    return () => { window.clearTimeout(timer); };
  }, [shown, lines]);
  // Only the line the address came with is scrolled to, not one picked by a click.
  useEffect(() => { box.current?.querySelector(".here")?.scrollIntoView({ block: "center" }); }, []);
  const pick = (event: MouseEvent<HTMLDivElement>) => {
    const row = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-n]") : null;
    if (row && event.clientX - event.currentTarget.getBoundingClientRect().left < 56) onLine(Number(row.dataset.n));
  };
  const chunks = Array.from({ length: Math.ceil(Math.min(shown, lines.length) / CHUNK) }, (_, at) => at * CHUNK);
  return <div className="code" ref={box} tabIndex={0} role="region" aria-label={t("tab.code")} onClick={pick}>{chunks.map((from) => <div key={from} className="chunk" style={{ "--rows": Math.min(CHUNK, lines.length - from) }}>
    {lines.slice(from, from + CHUNK).map((pieces, at) => <div key={at} data-n={from + at + 1} className={from + at + 1 === line ? "ln here" : "ln"}>{pieces.length ? pieces.map(([kind, part], index) => (kind ? <span key={index} className={`x-${kind}`}>{part}</span> : part)) : "\n"}</div>)}</div>)}</div>;
});

interface FileProps extends TabProps { reference: string; path: string; size: number; to: ToPath }
function File({ learner, github, reference, path, size, to, at, href, go }: FileProps) {
  const { t, num, site } = useWords();
  const kind = kindOf(path);
  const line = Number(at("line")) || 0;
  const [view, setView] = useState(line ? "code" : "page");
  const large = size > site.learner.maxFileKb * 1024;
  const asked = useAsked(`${reference}:${path}`, () => (kind.image || large ? Promise.resolve("") : github.text(reference, path)));
  const page = pageUrl(learner.repo, "blob", reference, path);
  const plain = (text: string) => <p className="none">{text} <Link href={page}>{t("gh.open")}</Link></p>;
  const isPage = kind.title === "Markdown";
  const body = (text: string | null) => {
    if (kind.image) return <img className="picture" src={rawUrl(learner.repo, reference, path)} alt={path} referrerPolicy="no-referrer" />;
    if (large) return plain(t("code.large", { size: bytesOf(size, num) }));
    if (text === null) return plain(t("code.binary"));
    if (!text) return plain(t("code.empty"));
    if (isPage && view === "page") return <Markdown text={text} resolve={linksOf(path, to)} />;
    return <Lines text={text} grammar={kind.grammar} line={line} onLine={(next) => { go({ tab: "code", ref: at("ref"), path, line: String(next) }, true); }} />;
  };
  return <article className="file"><header><FileIcon path={path} /><div><b>{path.split("/").pop()}</b><small>{kind.title}{asked.data ? `, ${t("lines.n", { n: asked.data.split("\n").length })}` : ""}, {bytesOf(size, num)}</small></div>
    <div className="right">{isPage && <Segments label={t("code.as")} testid="learner-md" value={view} onPick={setView} options={[{ value: "page", label: t("code.page") }, { value: "code", label: t("tab.code") }]} />}
      {asked.data && <CopyButton text={asked.data} label={t("code.copy")} />}
      <Link className="btn quiet square" href={href({ tab: "commits", path })} aria-label={t("code.history")} data-tip={t("code.history")}><Icon name="clock" /></Link>
      <Link className="btn quiet square" href={page} aria-label={t("gh.open")} data-tip={t("gh.open")}><Icon name="out" /></Link></div></header>
    <Loaded asked={asked} repo={learner.repo} wait={<Wait lines rows={14} />}>{body}</Loaded></article>;
}
function linksOf(base: string, to: ToPath) {
  return (url: string): string | null => {
    if (url.startsWith("#") || /^https?:/i.test(url)) return url;
    return /^[a-z][\w+.-]*:/i.test(url) ? null : to(pathFrom(base, url));
  };
}

function Listing({ dirs, path, to }: { dirs: Dirs; path: string; to: ToPath }) {
  const { t, num } = useWords();
  return <div className="listing">{path && <Link href={to(path.split("/").slice(0, -1).join("/"))}><span className="file-ico"><Icon name="undo" /></span><span>{t("code.up")}</span></Link>}
    {dirs.get(path)?.map((entry) => <Link key={entry.path} href={to(entry.path)}>{entry.dir ? <DirIcon /> : <FileIcon path={entry.path} />}<span>{entry.name}</span><small>{entry.dir ? t("entries.n", { n: dirs.get(entry.path)?.length ?? 0 }) : entry.size === -2 ? "submodule" : bytesOf(entry.size, num)}</small></Link>)}</div>;
}
function Readme({ learner, github, reference, path, to }: { learner: TabProps["learner"]; github: TabProps["github"]; reference: string; path: string; to: ToPath }) {
  const asked = useAsked(`${reference}:${path}`, () => github.text(reference, path));
  if (asked.error) return null;
  return <article className="file"><header><FileIcon path={path} /><div><b>{path.split("/").pop()}</b></div></header><Loaded asked={asked} repo={learner.repo} wait={<Wait lines rows={6} />}>{(text) => <Markdown text={text ?? ""} resolve={linksOf(path, to)} />}</Loaded></article>;
}

function About({ github }: { github: TabProps["github"] }) {
  const { t, num } = useWords();
  const asked = useAsked("about", () => Promise.all([github.repo(), github.languages()]));
  if (!asked.data) return null;
  const [repo, languages] = asked.data;
  const total = languages.reduce((sum, [, size]) => sum + size, 0);
  const top = languages.slice(0, 5).map(([name, size]) => ({ name, share: size / total }));
  const rest = 1 - top.reduce((sum, one) => sum + one.share, 0);
  const list = rest > 0.001 && total ? [...top, { name: t("code.other"), share: rest }] : top;
  return <div className="about">{repo.about && <p>{repo.about}</p>}
    {total > 0 && <><div className="langs" aria-hidden="true">{list.map((one, at) => <i key={one.name} style={{ flexGrow: one.share, "--hue": 266 + at * 58 }} />)}</div>
      <ul>{list.map((one, at) => <li key={one.name} style={{ "--hue": 266 + at * 58 }}><i />{one.name} <small>{num(one.share * 100)}%</small></li>)}</ul></>}
    <p className="facts"><span>{t("code.pushed")} <Ago at={repo.pushed} /></span><span>{t("stars.n", { n: repo.stars })}</span><span>{t("forks.n", { n: repo.forks })}</span>{repo.license && <span>{repo.license}</span>}</p></div>;
}

export default function Code(props: TabProps) {
  const { learner, github, at, href, go } = props;
  const { t } = useWords();
  const { all } = useChoices();
  const known = at("ref") || (all.ref === "checked" ? learner.commit : "");
  const asked = useAsked(`${learner.repo}@${known}`, async () => {
    const reference = known || (await github.repo()).main;
    const [branches, tree] = await Promise.all([github.branches(), github.tree(reference)]);
    return { reference, branches, tree, dirs: dirsOf(tree.files) };
  });
  return <Loaded asked={asked} repo={learner.repo}>{({ reference, branches, tree, dirs }) => {
    const to: ToPath = (path) => href({ tab: "code", ref: at("ref"), path });
    const path = locate(tree.files, at("path").replace(/\/$/, ""));
    const parts = path ? path.split("/") : [];
    const readme = path === null ? undefined : dirs.get(path)?.find((entry) => /^readme(\.md)?$/i.test(entry.name));
    return <div className="code-view">
      <div className="gh-bar"><RefMenu learner={learner} branches={branches} value={reference} onPick={(ref) => { go({ tab: "code", ref, path: path ?? "" }); }} />
        <nav className="crumbs" aria-label={t("code.folder")}><Link href={to("")}>{learner.repo.split("/")[1]}</Link>{parts.map((part, index) => <span key={index}>/ {index === parts.length - 1 ? <b>{part}</b> : <Link href={to(parts.slice(0, index + 1).join("/"))}>{part}</Link>}</span>)}</nav>
        <Link className="btn plain" href={pageUrl(learner.repo, "tree", reference)}><span>GitHub</span><Icon name="out" /></Link></div>
      {reference !== learner.commit && <p className="notice"><Icon name="clock" />{t("code.reading", { ref: short(reference) })} <Link href={href({ tab: "code", ref: learner.commit, path: path ?? "" })}>{t("code.marked")}</Link></p>}
      {path === "" && <About github={github} />}
      <div className="code-grid"><Side files={tree.files} dirs={dirs} current={path ?? ""} to={to} />
        <div className="code-main">{path === null ? <Empty icon="s-missing" title={t("code.absent", { path: at("path") })}><p>{t("code.absent.text")}</p></Empty>
          : dirs.has(path) ? <><Listing dirs={dirs} path={path} to={to} />{readme && <Readme key={readme.path} learner={learner} github={github} reference={reference} path={readme.path} to={to} />}</>
            : <File key={`${reference}:${path}`} {...props} reference={reference} path={path} size={tree.files.find(([one]) => one === path)?.[1] ?? 0} to={to} />}</div></div>
      {tree.cut && <p className="note">{t("code.cut")}</p>}<Allowance /></div>;
  }}</Loaded>;
}
