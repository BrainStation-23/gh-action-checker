// Charts of the whole module, drawn from its scoring rules. A part of a chart is a button that filters the table.
import { memo, type CSSProperties, type ReactNode } from "react";
import { average, bandsOf, bucketOf, categoryOf, itemIcon, levelsOf, markOf, stackName, statusWord, toneOf } from "../../lib/results";
import type { Learner, Module, Status } from "../../lib/types";
import { useWidth } from "../../lib/width";
import { useWords } from "../../lib/words";
import { Avatar, Icon } from "../../ui/base";
import { Mark } from "../../ui/select";
import { spreadLabel } from "./state";

type Changes = Record<string, string | null>;
interface ChartProps { module: Module; open: string; onOpen: (id: string) => void; onFilter: (changes: Changes) => void }

function Panel({ id, title, note, wide = false, children }: { id?: string; title: string; note: string; wide?: boolean; children: ReactNode }) {
  return <section id={id} className={`panel ${wide ? "wide" : ""}`}><header><h2>{title}</h2><p>{note}</p></header>{children}</section>;
}
interface PartProps { tip: string; count: number; onPick: () => void; className?: string; style?: CSSProperties; children?: ReactNode; testid: string }
function Part({ tip, count, onPick, className = "", style, children, testid }: PartProps) {
  return <button type="button" className={className} style={style} disabled={!count} data-tip={tip} aria-label={tip} data-testid={testid} onClick={onPick}>{children}</button>;
}

const DOT = 36;
/* Each dot takes the lowest row where it does not touch a dot already placed. */
function rowsOf(learners: Learner[], width: number): Map<string, number> {
  const taken: number[][] = [];
  const rows = new Map<string, number>();
  for (const learner of [...learners].sort((one, two) => one.percent - two.percent)) {
    const x = (learner.percent / 100) * width;
    let row = 0;
    while (taken[row]?.some((other) => Math.abs(other - x) < DOT + 4)) row += 1;
    (taken[row] ??= []).push(x);
    rows.set(learner.id, row);
  }
  return rows;
}
function Strip({ module, open, onOpen }: ChartProps) {
  const { t, num, digits } = useWords();
  const [field, width] = useWidth<HTMLDivElement>();
  const { learners } = module;
  const rows = rowsOf(learners, Math.max(200, width));
  const bands = bandsOf(module).reverse();
  const mean = average(learners, (learner) => learner.percent);
  return <Panel id="standing" wide title={t("chart.strip")} note={t("chart.strip.text")}>
    <div className="strip" ref={field} style={{ "--rows": Math.max(0, ...rows.values()) + 1 }}>
      {bands.map((band, at) => <span key={band.title} className={`zone ${toneOf(band.tone)}`} style={{ left: `${band.min}%`, width: `${(bands[at + 1]?.min ?? 100) - band.min}%` }}><small>{band.title}</small></span>)}
      {learners.length > 0 && <span className="mean" style={{ left: `${mean}%` }}><small>{t("average.n", { n: mean })}</small></span>}
      {learners.map((learner) => { const says = `${learner.name}: ${num(learner.percent)}%, ${learner.band}`; return <button key={learner.id} type="button" className={learner.passed ? "yes" : ""} aria-current={open === learner.id || undefined} data-tip={says} aria-label={says} data-testid="results-strip-dot" style={{ left: `${learner.percent}%`, "--row": rows.get(learner.id) }} onClick={() => { onOpen(learner.id); }}><Avatar name={learner.name} repo={learner.repo} /></button>; })}
    </div>
    <p className="axis" aria-hidden="true">{[0, 25, 50, 75, 100].map((value) => <span key={value}>{digits(value)}%</span>)}</p>
  </Panel>;
}

function Items({ module, onFilter }: ChartProps) {
  const { t, num, digits, site } = useWords();
  const order = Object.keys(module.scoring.statuses) as Status[];
  const { learners } = module;
  return <Panel id="scored" wide title={t("chart.items")} note={t("chart.items.text")}>
    <ul className="bars">{module.scoring.items.map((item) => {
      const kind = categoryOf(module, item.category);
      const marks = learners.map((learner) => markOf(module, learner, item.key));
      const counted = marks.filter((mark) => mark.status !== "na");
      return <li key={item.key}><p><Icon name={itemIcon(site, item.key)} /><b>{item.title}</b><small className={toneOf(kind.tone)}>{kind.title}</small></p>
        <div className="bar">{order.map((status) => { const count = marks.filter((mark) => mark.status === status).length; return count > 0 && <Part key={status} className={status} count={count} testid={`chart-${item.key}-${status}`} style={{ flexGrow: count }} tip={`${item.title}, ${statusWord(module, status)}: ${t("learners.n", { n: count })}`} onPick={() => { onFilter({ mark: `${item.key}:${status}` }); }}>{digits(count)}</Part>; })}</div>
        <p className="end"><b>{counted.length ? num(average(counted, (mark) => mark.earned)) : "-"}</b><small>/ {num(item.marks)}</small></p></li>;
    })}</ul>
    <p className="legend">{order.map((status) => <span key={status}><i className={status} />{statusWord(module, status)}</span>)}</p>
  </Panel>;
}

function Spread({ module, onFilter }: ChartProps) {
  const words = useWords();
  const { t, digits, site } = words;
  const groups = site.spread.map((_, at) => module.learners.filter((learner) => bucketOf(site, learner) === at));
  const tallest = Math.max(1, ...groups.map((group) => group.length));
  return <Panel id="spread" title={t("chart.spread")} note={t("chart.spread.text")}>
    <div className="columns">{groups.map((group, at) => {
      const yes = group.filter((learner) => learner.passed).length;
      const label = spreadLabel(words, at);
      return <Part key={at} count={group.length} testid={`chart-spread-${at}`} tip={`${label}: ${t("learners.n", { n: group.length })}, ${t("passed.n", { n: yes })}`} onPick={() => { onFilter({ bucket: String(at) }); }}>
        <span className="col"><b>{digits(group.length)}</b><i className="fail" style={{ height: `${((group.length - yes) / tallest) * 80}%` }} /><i className="pass" style={{ height: `${(yes / tallest) * 80}%` }} /></span><small>{label}</small></Part>;
    })}</div>
    <p className="legend"><span><i className="pass" />{t("passed")}</span><span><i className="fail" />{t("notyet")}</span></p>
  </Panel>;
}

function Bands({ module, onFilter }: ChartProps) {
  const { t, digits } = useWords();
  const list = bandsOf(module).map((band, at) => ({ ...band, at, count: module.learners.filter((learner) => learner.band === band.title).length }));
  const all = module.learners.length || 1;
  let from = 0;
  return <Panel title={t("chart.bands")} note={t("chart.bands.text")}>
    <div className="bands-chart"><div className="dial"><svg viewBox="0 0 120 120" aria-hidden="true">{list.filter((band) => band.count).map((band) => {
      const share = band.count / all;
      const arc = <circle key={band.title} className={toneOf(band.tone)} cx="60" cy="60" r="50" pathLength="1" strokeDasharray={`${Math.max(0.002, share - (share < 1 ? 0.012 : 0))} 1`} strokeDashoffset={-from} />;
      from += share;
      return arc;
    })}</svg><p><b>{digits(module.learners.length)}</b><small>{t("learners")}</small></p></div>
      <ul>{list.map((band) => <li key={band.title}><Part className={toneOf(band.tone)} count={band.count} testid={`chart-band-${band.at}`} tip={`${band.title}: ${t("learners.n", { n: band.count })}`} onPick={() => { onFilter({ band: String(band.at) }); }}><i /><span>{band.title}</span><small>{digits(band.min)}%+</small><b>{digits(band.count)}</b></Part></li>)}</ul></div>
  </Panel>;
}

function Levels({ module, onFilter }: ChartProps) {
  const { t, num } = useWords();
  const levels = levelsOf(module);
  if (!levels.length) return null;
  return <Panel title={t("chart.levels")} note={t("chart.levels.text")}><ul className="bars slim">{levels.map((level, at) => {
    const inside = module.learners.filter((learner) => learner.level === level);
    const mean = average(inside, (learner) => learner.percent);
    const passed = t("place.passed", { a: inside.filter((learner) => learner.passed).length, b: inside.length });
    return <li key={level}><p><Icon name={`level-${Math.min(3, at + 1)}`} /><b>{level}</b><small>{passed}</small></p>
      <div className="bar"><Part className="tone-blue" count={inside.length} testid={`chart-level-${at}`} style={{ flexBasis: `${mean}%` }} tip={`${level}: ${t("average.n", { n: mean })}, ${passed}`} onPick={() => { onFilter({ level: String(at) }); }} /></div><p className="end"><b>{inside.length ? `${num(mean)}%` : "-"}</b></p></li>;
  })}</ul></Panel>;
}

const RADIUS = 104;
function point(at: number, count: number, value: number): [number, number] {
  const angle = (Math.PI * 2 * at) / count - Math.PI / 2;
  return [Math.cos(angle) * RADIUS * value, Math.sin(angle) * RADIUS * value];
}
const shapeOf = (values: number[]) => values.map((value, at) => point(at, values.length, value).map((part) => part.toFixed(1)).join(",")).join(" ");
function Shape({ module, open }: ChartProps) {
  const { t, num } = useWords();
  const { items } = module.scoring;
  if (items.length < 3) return null;
  const learner = module.learners.find((one) => one.id === open);
  const group = items.map((item) => average(module.learners.map((one) => markOf(module, one, item.key)).filter((mark) => mark.status !== "na"), (mark) => mark.share));
  const mine = learner && items.map((item) => markOf(module, learner, item.key).share);
  return <Panel title={t("chart.shape")} note={learner ? t("chart.shape.with", { name: learner.name }) : t("chart.shape.text")}>
    <svg className="radar" viewBox="-190 -140 380 280" role="img" aria-label={items.map((item, at) => `${item.title} ${num((group[at] ?? 0) * 100)}%`).join(", ")}>
      {[0.25, 0.5, 0.75, 1].map((level) => <polygon key={level} className="web" points={shapeOf(items.map(() => level))} />)}
      <polygon className={mine ? "group quiet" : "group"} points={shapeOf(group)} />{mine && <polygon className="mine" points={shapeOf(mine)} />}
      {items.map((item, at) => {
        const [x, y] = point(at, items.length, 1.13);
        const [dotX, dotY] = point(at, items.length, (mine ?? group)[at] ?? 0);
        return <g key={item.key}><text x={x} y={y} dominantBaseline="middle" textAnchor={Math.abs(x) < 8 ? "middle" : x > 0 ? "start" : "end"}>{item.short ?? item.title}</text>
          <circle className={mine ? "mine" : "group"} cx={dotX} cy={dotY} r="4" data-tip={`${item.title}: ${num(((mine ?? group)[at] ?? 0) * 100)}%`} /></g>;
      })}
    </svg></Panel>;
}

function Stacks({ module, onFilter }: ChartProps) {
  const { t, num, digits, site } = useWords();
  const runs = Map.groupBy(module.learners.flatMap((learner) => learner.checks.test?.items ?? []), (part) => part.stack ?? "");
  return <Panel id="stacks" title={t("chart.stacks")} note={t("chart.stacks.text")}>
    {runs.size === 0 ? <p className="note">{t("chart.stacks.none")}</p> : <ul className="bars slim">{[...runs].sort(([one], [two]) => one.localeCompare(two)).map(([stack, parts]) => {
      const good = parts.filter((part) => part.status === "pass").length;
      const covered = parts.flatMap((part) => (typeof part.coverage === "number" ? [part.coverage] : []));
      const pick = () => { onFilter({ stack }); };
      const name = stackName(site, stack);
      return <li key={stack}><p><Mark option={{ value: stack, label: name, image: `/stacks/${stack}.svg` }} /><b>{name}</b><small>{covered.length ? t("coverage.n", { n: average(covered, (value) => value) }) : t("coverage.none")}</small></p>
        <div className="bar">{good > 0 && <Part className="pass" count={good} testid={`chart-stack-${stack}`} style={{ flexGrow: good }} tip={`${name}: ${t("runs.passed", { a: good, b: parts.length })}`} onPick={pick} />}{good < parts.length && <Part className="fail" count={parts.length - good} testid={`chart-stack-${stack}-failed`} style={{ flexGrow: parts.length - good }} tip={`${name}: ${t("runs.passed", { a: good, b: parts.length })}`} onPick={pick} />}</div>
        <p className="end"><b>{digits(good)}/{digits(parts.length)}</b></p></li>;
    })}</ul>}<span className="sr">{num(runs.size)}</span></Panel>;
}

export const Charts = memo(function Charts(props: ChartProps) {
  return <div className="charts"><Strip {...props} /><Items {...props} /><Spread {...props} /><Bands {...props} /><Levels {...props} /><Shape {...props} /><Stacks {...props} /></div>;
});
