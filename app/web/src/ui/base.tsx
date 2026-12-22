// The small pieces every page is built from.
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import spriteUrl from "../sprite.svg?url";
import { reasonsOf } from "../lib/results";
import type { Status } from "../lib/types";
import { useWords } from "../lib/words";

export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return <svg className={`i ${className}`} aria-hidden="true"><use href={`${spriteUrl}#${name}`} /></svg>;
}
export const StatusIcon = ({ status }: { status: Status }) => <Icon name={`s-${status}`} className={`st ${status}`} />;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string; look?: "plain" | "solid" | "quiet"; children?: ReactNode };
export function Button({ icon, look = "plain", children, className = "", ...rest }: ButtonProps) {
  return <button type="button" className={`btn ${look} ${children ? "" : "square"} ${className}`} {...rest}>{icon && <Icon name={icon} />}{children && <span>{children}</span>}</button>;
}

export interface Choice<Value extends string> { value: Value; label: string; icon?: string }
/** One choice out of a few, side by side. */
export function Segments<Value extends string>({ label, options, value, onPick, testid }: { label: string; options: Choice<Value>[]; value: Value; onPick: (value: Value) => void; testid: string }) {
  if (options.length < 2) return null;
  return <div className="seg" role="group" aria-label={label}>
    {options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value} data-testid={`${testid}-${option.value}`} onClick={() => { onPick(option.value); }}>
      {option.icon && <Icon name={option.icon} />}<span>{option.label}</span>
    </button>)}
  </div>;
}

const OWNER = /^(?:https?:\/\/github\.com\/)?([A-Za-z0-9][A-Za-z0-9-]{0,38})\//;
function initialsOf(name: string): string {
  const words = name.replace(/\(.*?\)/g, " ").split(/\s+/).filter((word) => word && !word.endsWith("."));
  const first = [...(words[0] ?? name)][0] ?? "?";
  const last = words.length > 1 ? words[words.length - 1] ?? "" : "";
  return (first + (/^\d+$/.test(last) ? last.slice(0, 2) : [...last][0] ?? "")).toUpperCase();
}
const hueOf = (name: string) => [...name].reduce((sum, char, index) => sum + (char.codePointAt(0) ?? 0) * (index + 1), 0) % 360;
/* GitHub draws a two-tone pattern on light grey for an account with no photo: the initials say more. */
function isPattern(picture: HTMLImageElement): boolean {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 20;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return false;
  pen.imageSmoothingEnabled = false;
  try {
    pen.drawImage(picture, 0, 0, 20, 20);
    const pixels = pen.getImageData(0, 0, 20, 20).data;
    const tones = new Set(Array.from({ length: 400 }, (_, at) => pixels.slice(at * 4, at * 4 + 3).join()));
    return tones.size <= 2 && tones.has("240,240,240");
  } catch { return false; }
}
const shown = new Map<string, boolean>();
/** The GitHub picture of the repo's owner, over initials that stay when there is none. */
export function Avatar({ name, repo, size = "" }: { name: string; repo: string; size?: "" | "sm" | "lg" | "xl" }) {
  const owner = OWNER.exec(repo)?.[1];
  const [state, setState] = useState(owner ? shown.get(owner) : false);
  const settle = (ok: boolean) => { if (owner) shown.set(owner, ok); setState(ok); };
  return <span className={`ava ${size}`} style={{ "--hue": hueOf(name) }} aria-hidden="true">{initialsOf(name)}
    {owner && state !== false && <img src={`https://avatars.githubusercontent.com/${owner}?s=96`} alt="" width="48" height="48" loading="lazy" decoding="async" crossOrigin="anonymous" referrerPolicy="no-referrer"
      className={state ? "on" : ""} onLoad={(event) => { settle(!isPattern(event.currentTarget)); }} onError={() => { settle(false); }} />}
  </span>;
}

const LABEL = /^([A-Za-z][\w ./()-]{1,48}?): (.+)$/s;
const LISTS = /\b(missing|does not cover|errors in|found by|clean|not passed|did not run)\b(\s*\(\d+\))?[: ]*/i;
const FEW = 6;
function Tokens({ list, draw }: { list: string[]; draw: (text: string) => ReactNode }) {
  const [all, setAll] = useState(list.length < FEW + 3);
  const { t } = useWords();
  return <span className="toks">{(all ? list : list.slice(0, FEW)).map((token, index) => <code key={index}>{draw(token)}</code>)}
    {!all && <button type="button" onClick={() => { setAll(true); }}>{t("more", { count: list.length - FEW })}</button>}</span>;
}
function Reason({ text, draw }: { text: string; draw: (text: string) => ReactNode }) {
  const found = LABEL.exec(text);
  const [label, rest] = found ? [found[1] ?? "", found[2] ?? ""] : ["", text];
  const lead = LISTS.exec(rest);
  const cut = lead ? lead.index + lead[0].length : 0;
  const tokens = rest.slice(cut).split(",").map((token) => token.trim()).filter(Boolean);
  const names = tokens.length >= 3 && (Boolean(lead) || LISTS.test(label)) || tokens.length >= 2 && tokens.every((token) => !token.includes(" ") && /[/.]/.test(token));
  return <li>{label && <b>{label}: </b>}{names ? <>{draw(rest.slice(0, cut).replace(/[: ]+$/, ""))}<Tokens list={tokens} draw={draw} /></> : draw(rest)}</li>;
}
/** A check's detail as a list, with long runs of names as small chips. */
export function Reasons({ detail, draw = (text) => text }: { detail: string | undefined; draw?: (text: string) => ReactNode }) {
  const list = reasonsOf(detail);
  if (!list.length) return null;
  return <ul className="why" lang="en">{list.map((text, index) => <Reason key={index} text={text} draw={draw} />)}</ul>;
}

/** Marks as a bar: what was earned out of what an item is worth. */
export const Meter = ({ share, tone }: { share: number; tone: string }) => <span className={`meter ${tone}`} aria-hidden="true"><i style={{ "--v": Math.min(1, share) }} /></span>;

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => { setDone(false); }, 1400);
    return () => { window.clearTimeout(timer); };
  }, [done]);
  return <Button look="quiet" icon={done ? "s-pass" : "copy"} aria-label={label} title={label} data-testid="copy" onClick={() => { navigator.clipboard.writeText(text).then(() => { setDone(true); }, () => undefined); }} />;
}

/** Closes something open on Escape or a press outside it. */
export function useDismiss<Box extends HTMLElement>(open: boolean, close: () => void) {
  const box = useRef<Box>(null);
  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) close(); };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close();
      box.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", press); document.removeEventListener("keydown", key, true); };
  }, [open, close]);
  return box;
}

export const Empty = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) => <div className="empty"><Icon name={icon} /><b>{title}</b>{children}</div>;
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const scrollTo = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }); };

export function useTitle(title: string): void {
  useEffect(() => { document.title = title; }, [title]);
}
