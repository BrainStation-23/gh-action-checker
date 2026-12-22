import "../styles/results.css";
import { use, useCallback, useDeferredValue, useMemo, useState } from "react";
import { reportPaper } from "../files/report";
import { ask } from "../lib/api";
import { average } from "../lib/results";
import type { Learner, Module } from "../lib/types";
import { useWords } from "../lib/words";
import { Button, calm, Empty, scrollTo, Segments, useTitle } from "../ui/base";
import { ExportMenu } from "../ui/export";
import { Board } from "./results/Board";
import { Charts } from "./results/Charts";
import { MarkFlow } from "./results/MarkFlow";
import { Report } from "./results/Report";
import { CLEAR, useView, visible } from "./results/state";

const TICKS = 50;

function Summary({ module }: { module: Module }) {
  const { t, num, lang } = useWords();
  const { learners } = module;
  const passed = learners.filter((learner) => learner.passed).length;
  const mean = average(learners, (learner) => learner.percent);
  const blockers = Object.entries(Object.groupBy(learners.flatMap((learner) => learner.needs), (need) => need)).map(([need, list]) => ({ need, count: list?.length ?? 0 })).sort((one, two) => two.count - one.count);
  const top = blockers[0];
  return <header className="summary">
    <div><h1>{t("lead", { a: passed, b: learners.length, module: module.title })}</h1>
      <p>{top ? t("lead.blocker", { need: top.need, n: top.count }) : t("lead.clear")}</p></div>
    <figure aria-label={t("average.n", { n: mean })}><figcaption>{t("average")}<b>{num(mean)}%</b></figcaption>
      <div className="ruler" lang={lang} aria-hidden="true">{Array.from({ length: TICKS }, (_, at) => <i key={at} className={at < Math.round((mean / 100) * TICKS) ? "on" : ""} />)}</div></figure>
  </header>;
}

const SECTIONS = [["learners", "people"], ["flow", "route"], ["standing", "trend"], ["scored", "list"], ["spread", "results"], ["stacks", "it-test"]] as const;
function Jump() {
  const { t } = useWords();
  return <nav className="jump" aria-label={t("onpage")}>{SECTIONS.map(([id, icon]) => <Button key={id} look="quiet" icon={icon} data-testid={`results-jump-${id}`} onClick={() => { scrollTo(id); }}>{t(`jump.${id}`)}</Button>)}</nav>;
}

function PickBar({ module, picks, onAll, onClear, onCompare }: { module: Module; picks: Learner[]; onAll: () => void; onClear: () => void; onCompare: () => void }) {
  const words = useWords();
  const { t } = words;
  if (!picks.length) return null;
  return <div className="pickbar" role="region" aria-label={t("picked")}><b>{t("picked.n", { n: picks.length })}</b>
    <Button look="quiet" icon="all" data-testid="results-pick-shown" onClick={onAll}>{t("pick.shown")}</Button>
    <Button icon="results" disabled={picks.length < 2} data-testid="results-compare" onClick={onCompare}>{t("compare")}</Button>
    <ExportMenu label={t("export.picked")} testid="results-export-picked" paper={() => reportPaper(module, picks, words)} />
    <Button look="quiet" icon="close" aria-label={t("clear")} data-testid="results-pick-clear" onClick={onClear} /></div>;
}

export default function Results() {
  const words = useWords();
  const { t, lang } = words;
  const { modules } = use(ask("results", lang));
  const view = useView();
  const module = modules.find((one) => one.key === view.query.get("module")) ?? modules.find((one) => one.active) ?? modules[0];
  const [picks, setPicks] = useState<ReadonlySet<string>>(new Set());
  const [comparing, setComparing] = useState(false);
  const list = useMemo(() => (module ? visible(module, view, words) : []), [module, view, words]);
  const { set } = view;
  const later = useDeferredValue(view.open);
  useTitle(`${t("nav.results")} · ${t("app")}`);

  const open = useCallback((id: string) => { setComparing(false); set({ open: id }, true); }, [set]);
  const filter = useCallback((changes: Record<string, string | null>) => { set({ ...CLEAR, ...changes }, true); scrollTo("learners"); }, [set]);
  const pick = (ids: string[], on: boolean) => { setPicks((now) => { const next = new Set(now); for (const id of ids) if (on) next.add(id); else next.delete(id); return next; }); };
  if (!module) return <main className="wrap" id="page"><Empty icon="results" title={t("empty.module")} /></main>;

  const picked = module.learners.filter((learner) => picks.has(learner.id));
  const change = (key: string) => { setPicks(new Set()); setComparing(false); set({ ...CLEAR, module: key, open: null }, true); };
  return <main className={`wrap results ${calm() ? "" : "moves"}`} id="page">
    <Segments label={t("modules")} testid="results-module" value={module.key} onPick={change} options={modules.map((one) => ({ value: one.key, label: one.title }))} />
    <Summary module={module} />
    <Jump />
    <Board module={module} view={view} list={list} picks={picks} onOpen={open} onPick={pick} />
    <MarkFlow module={module} onOpen={open} />
    <Charts module={module} open={later} onOpen={open} onFilter={filter} />
    <PickBar module={module} picks={picked} onAll={() => { pick(list.map((learner) => learner.id), true); }} onClear={() => { setPicks(new Set()); setComparing(false); }} onCompare={() => { setComparing(true); }} />
    <Report module={module} list={list} learner={module.learners.find((learner) => learner.id === view.open)} compare={comparing && picked.length > 1 ? picked : null} onOpen={open}
      onClose={() => { if (comparing) setComparing(false); else set({ open: null }); }} />
  </main>;
}
