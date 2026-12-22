import "./styles/base.css";
import { Component, lazy, StrictMode, Suspense, useEffect, useState, useTransition, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ask, watchFiles, type Lang } from "./lib/api";
import { useRoute } from "./lib/router";
import { useWords, WordsProvider } from "./lib/words";
import { Empty } from "./ui/base";
import { Shell } from "./ui/shell";

const Results = lazy(() => import("./pages/Results"));
const Learner = lazy(() => import("./pages/Learner"));
const How = lazy(() => import("./pages/How"));
const Guide = lazy(() => import("./pages/Guide"));
const Paper = lazy(() => import("./pages/Paper"));
const Read = lazy(() => import("./pages/Read"));

const first = document.documentElement.lang === "bn" ? "bn" : "en";
void ask("lang", first);
void ask("site", first);

/* Shows before any words can load, so it cannot ask for them. */
const DOWN: Record<Lang, [string, string, string]> = {
  en: ["The server did not answer", "Start it again, then reload this page.", "Reload"],
  bn: ["সার্ভার সাড়া দেয়নি", "সার্ভারটি আবার চালু করুন, তারপর পেজটি রিলোড করুন।", "রিলোড"],
};
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (!this.state.failed) return this.props.children;
    const [title, text, again] = DOWN[document.documentElement.lang === "bn" ? "bn" : "en"];
    return <main className="wrap"><Empty icon="s-missing" title={title}><p>{text}</p><button type="button" className="btn solid" onClick={() => { location.reload(); }}>{again}</button></Empty></main>;
  }
}

const Bones = () => <main className="wrap bones" aria-busy="true"><span className="bone head" /><span className="bone line" /><span className="bone block" /></main>;

function Page() {
  const { path } = useRoute();
  const { t } = useWords();
  const [, page = "", ...rest] = path.split("/");
  const id = rest.join("/");
  if (page === "") return <Results />;
  if (page === "learner") return <Learner key={id} id={id} />;
  if (page === "how") return <How />;
  if (page === "guide") return <Guide />;
  if (page === "paper") return <Paper />;
  if (page === "docs") return <Read key={id} name={id} />;
  return <main className="wrap" id="page"><Empty icon="map" title={t("missing.title")}><p>{t("missing.text")}</p></Empty></main>;
}

function App() {
  const [lang, setNow] = useState<Lang>(first);
  const [, start] = useTransition();
  const [setLang] = useState(() => (next: Lang) => { start(() => { setNow(next); }); });
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(watchFiles, []);
  return <WordsProvider lang={lang} setLang={setLang}><Shell><Guard><Suspense fallback={<Bones />}><Page /></Suspense></Guard></Shell></WordsProvider>;
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><Guard><Suspense fallback={<Bones />}><App /></Suspense></Guard></StrictMode>);
