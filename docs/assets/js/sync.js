// Sync button in the top bar: shown only when the page is served by scripts/serve.py (it answers /api/sync).
// A click starts the rebuild on this machine; the page shimmers while it runs and reloads with the new data.
// On GitHub Pages the address does not exist, so the button never appears there.
(() => {
  const API = "/api/sync";
  const POLL_MS = 1200;
  const STYLE = `
.sync{appearance:none;position:relative;flex:none;display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 14px 0 12px;border:0;border-radius:999px;
background:var(--well);color:var(--ink);font:inherit;font-size:13px;font-weight:620;cursor:pointer;overflow:hidden;
transition:background-color .15s ease,transform .12s ease}
.sync:hover{background:color-mix(in oklch,var(--ink) 9%,transparent)}
.sync:active{transform:scale(.96)}
.sync:focus-visible{outline:2px solid var(--accent);outline-offset:0}
.sync svg{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.sync[aria-busy="true"]{color:var(--accent-ink,var(--accent));cursor:progress}
.sync[aria-busy="true"] svg{animation:sync-spin .9s linear infinite}
.sync[aria-busy="true"]::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,color-mix(in oklch,var(--accent) 16%,transparent) 50%,transparent 70%);
transform:translateX(-100%);animation:sync-sweep 1.4s ease-in-out infinite}
@keyframes sync-spin{to{rotate:360deg}}
@keyframes sync-sweep{to{transform:translateX(100%)}}
.sync-line{position:fixed;left:0;right:0;top:0;height:3px;z-index:90;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .2s ease}
.sync-line::before{content:"";position:absolute;top:0;bottom:0;width:40%;border-radius:3px;background:linear-gradient(90deg,transparent,var(--accent),transparent)}
html.syncing .sync-line{opacity:1}
html.syncing .sync-line::before{animation:sync-run 1.3s cubic-bezier(.4,0,.2,1) infinite}
@keyframes sync-run{from{transform:translateX(-100%)}to{transform:translateX(260%)}}
html.syncing main{pointer-events:none}
html.syncing main :is(.card,.pane,.lead-pane,.scroll,details.learner,.person,table){position:relative;isolation:isolate}
html.syncing main :is(.card,.pane,.lead-pane,.scroll,details.learner,.person)::after{content:"";position:absolute;inset:0;z-index:5;border-radius:inherit;pointer-events:none;
background:linear-gradient(100deg,transparent 35%,color-mix(in oklch,var(--ink) 6%,transparent) 50%,transparent 65%) 0 0/250% 100%;animation:sync-shine 1.5s linear infinite}
@keyframes sync-shine{from{background-position:120% 0}to{background-position:-120% 0}}
.sync-toast{position:fixed;left:50%;bottom:24px;z-index:95;max-width:min(440px,calc(100vw - 32px));padding:12px 16px;border-radius:16px;
background:var(--chrome-solid,var(--pane));color:var(--ink);font-size:13.5px;line-height:1.45;box-shadow:0 12px 32px -12px oklch(0 0 0 / .35),0 0 0 1px var(--line);
translate:-50% 12px;opacity:0;transition:translate .25s cubic-bezier(.2,.8,.2,1),opacity .2s ease}
.sync-toast.on{translate:-50% 0;opacity:1}
.sync-toast b{font-weight:650}.sync-toast.bad b{color:var(--miss,#b42318)}.sync-toast.good b{color:var(--pass,#067647)}
.sync-toast small{display:block;margin-top:4px;color:var(--ink-3);font:500 11.5px/1.45 ui-monospace,monospace;overflow-wrap:anywhere}
/* The trainer pages' bar is full of links: the button keeps to its icon there, named by its label and tip. */
.navbar .sync .k{display:none}.navbar .sync{width:42px;height:42px;padding:0;justify-content:center}
@media (max-width:1180px){.sync .k{display:none}.sync{width:40px;padding:0;justify-content:center}}
@media (prefers-reduced-motion:reduce){.sync[aria-busy="true"] svg,.sync[aria-busy="true"]::after,.sync-line::before,
html.syncing main :is(.card,.pane,.lead-pane,.scroll,details.learner,.person)::after{animation:none!important}
html.syncing main{opacity:.7}}
@media print{.sync,.sync-line,.sync-toast{display:none}}`;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/></svg>';

  let button;
  let toastTimer = 0;

  function toast(kind, title, note) {
    let box = document.querySelector(".sync-toast");
    if (!box) {
      box = document.createElement("div");
      box.className = "sync-toast";
      box.setAttribute("role", "status");
      document.body.append(box);
    }
    box.className = `sync-toast ${kind}`;
    box.replaceChildren(Object.assign(document.createElement("b"), { textContent: title }));
    if (note) box.append(Object.assign(document.createElement("small"), { textContent: note }));
    requestAnimationFrame(() => box.classList.add("on"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("on"), kind === "bad" ? 9000 : 4000);
  }

  function busy(on) {
    document.documentElement.classList.toggle("syncing", on);
    button.setAttribute("aria-busy", String(on));
    button.querySelector(".k").textContent = on ? "Syncing" : "Sync";
    button.dataset.tip = on ? "Pulling saved results and rebuilding every page" : "Pull the saved results and rebuild every page";
  }

  async function state() {
    const answer = await fetch(API, { cache: "no-store" });
    if (!answer.ok) throw new Error(String(answer.status));
    return answer.json();
  }

  function finish(last) {
    busy(false);
    if (!last) return;
    const pull = last.steps.find((step) => step.name === "Pull saved results");
    const failed = last.steps.find((step) => !step.ok && step !== pull);
    if (failed) {
      toast("bad", `Sync stopped at ${failed.name.toLowerCase()}`, failed.tail.join(" "));
      return;
    }
    if (pull && !pull.ok) {
      toast("bad", "Not the latest version: git pull failed", pull.tail.join(" ") || "Run git pull in the repo folder to see why.");
      return;
    }
    toast("good", "Every page is up to date", `Done in ${last.seconds}s. Loading the new data.`);
    sessionStorage.setItem("sync-scroll", String(scrollY));
    setTimeout(() => location.reload(), 900);
  }

  async function follow() {
    busy(true);
    for (;;) {
      await new Promise((done) => setTimeout(done, POLL_MS));
      let now;
      try {
        now = await state();
      } catch {
        busy(false);
        toast("bad", "Lost the local server", "Start it again: python3 scripts/serve.py");
        return;
      }
      if (!now.running) {
        finish(now.last);
        return;
      }
    }
  }

  async function start() {
    if (button.getAttribute("aria-busy") === "true") return;
    busy(true);
    try {
      const answer = await fetch(API, { method: "POST", headers: { "X-Checker-Sync": "1" } });
      if (answer.status !== 202 && answer.status !== 409) throw new Error(String(answer.status));
    } catch {
      busy(false);
      toast("bad", "Sync could not start", "The local server did not accept it.");
      return;
    }
    follow();
  }

  async function mount() {
    let now;
    try {
      now = await state();
    } catch {
      return;
    }
    const theme = document.querySelector("nav .theme, .navbar .theme, header .theme");
    if (!theme) return;
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.append(style);
    const line = document.createElement("div");
    line.className = "sync-line";
    line.setAttribute("aria-hidden", "true");
    document.body.append(line);
    button = document.createElement("button");
    button.type = "button";
    button.className = "sync";
    button.dataset.testid = "nav-sync";
    button.innerHTML = `${ICON}<span class="k">Sync</span>`;
    button.setAttribute("aria-label", "Sync: pull saved results and rebuild every page");
    button.addEventListener("click", start);
    theme.before(button);
    busy(false);
    const saved = sessionStorage.getItem("sync-scroll");
    if (saved) {
      sessionStorage.removeItem("sync-scroll");
      requestAnimationFrame(() => scrollTo(0, Number(saved)));
    }
    if (now.running) follow();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
