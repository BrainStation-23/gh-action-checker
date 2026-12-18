// A check's detail ("a; b: x, y, z") as a list; long lists of names as small chips. Same rules as report_look.reasons.
const REASON_LABEL = /^([A-Za-z][\w ./()-]{1,48}?): (.+)$/s;
const REASON_LIST = /\b(missing|does not cover|errors in|found by|clean|not passed|did not run)\b(\s*\(\d+\))?[: ]*/i;
const commas = (text) => (text.match(/,/g) || []).length;

function tokenChips(lead, rest) {
  const tokens = rest.split(",").map((token) => token.trim()).filter(Boolean);
  return [lead, lead ? ` (${tokens.length})` : `(${tokens.length})`, h("span", { class: "toks" }, tokens.map((token) => h("code", {}, token)))];
}

function reasonItem(text) {
  const match = REASON_LABEL.exec(text);
  const [label, rest] = match ? [match[1], match[2]] : ["", text];
  const labelList = label ? REASON_LIST.exec(label) : null;
  if (labelList && labelList.index === 0 && commas(rest) >= 2) return h("li", {}, h("span", {}, tokenChips(h("b", {}, label), rest)));
  const head = label ? h("b", {}, `${label}: `) : null;
  const inner = REASON_LIST.exec(rest);
  const after = inner ? rest.slice(inner.index + inner[0].length) : "";
  if (inner && commas(after) >= 2) {
    const lead = rest.slice(0, inner.index + inner[0].length).replace(/[: ]+$/, "").replace(/\s*\(\d+\)$/, "");
    return h("li", {}, h("span", {}, head, tokenChips(lead, after)));
  }
  const tokens = rest.split(",").map((token) => token.trim());
  if (tokens.length >= 2 && tokens.every((token) => token && !token.includes(" ") && /[/.]/.test(token))) {
    return h("li", {}, h("span", {}, head, tokenChips("", rest)));
  }
  return h("li", {}, h("span", {}, head, rest));
}

function reasons(detail) {
  const text = String(detail ?? "").trim();
  if (!text) return null;
  return h("ul", { class: "why" }, text.split("; ").map((part) => part.trim()).filter(Boolean).map(reasonItem));
}
