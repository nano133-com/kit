// A tiny helper to build page elements without innerHTML (safe for any text, and fine under a strict CSP). The panel runs in a browser. The shop, the
// emotes wheel and the admin's sign-in load this file too: keep it small (test/size.test.ts holds each of them under a ceiling).
//
// Every key of the admin is a Nanoterra block key (block-key.css): ONE element with the class `bk`, its size and face as modifiers, and its strip as the
// custom property --bk-strip. `h()` takes a `strip` prop (the strip's name); the strip is drawn by the painter a panel installs with `paintStrips`
// (../../keys/strip.ts's applyStrip: the admin panel's ./ui.ts does it). A panel that draws no block key installs none and carries no hash. The strip is set
// through the CSSOM (style.setProperty), which a strict CSP allows; a style attribute it would block.

import { usdText } from "../amount.js";

type Attrs = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;
type Child = Node | string | null | undefined | false;

let painter: ((el: HTMLElement, name: string) => unknown) | undefined;
/** Installs the painter of the block keys' strips (`applyStrip` of ../../keys/strip.ts). Until a panel installs it, a `strip` prop draws nothing. */
export const paintStrips = (paint: (el: HTMLElement, name: string) => unknown): void => void (painter = paint);

/** `strip`: the name of a block key's strip (its fixed English words, or its label for a screen reader); the element gets --bk-strip, not an attribute. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === "function") el.addEventListener(k.replace(/^on/, ""), v);
    else if (k === "class") el.className = String(v);
    else if (k === "strip") painter?.(el, v as string);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/** Takes the keyboard focus out of `within` (to the page), so a game's own keys reach the game again. */
export function releaseFocus(within: Element): void {
  const now = document.activeElement;
  if (now instanceof HTMLElement && within.contains(now)) now.blur();
}

/** "nano_1abc…wxyz" */
export const shortAddress = (a: string): string => `${a.slice(0, 10)}…${a.slice(-6)}`;

export async function copy(text: string, button: HTMLButtonElement): Promise<void> {
  const was = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  setTimeout(() => (button.textContent = was), 1500);
}

/**
 * A copy key: an icon-only block key (`bk bk--icon`, as Nanoterra's CopyButton) with `label` for a screen reader, as its tooltip and as its strip's name
 * ("Copy the player's address"). A press puts `value` on the clipboard exactly as given (never a rounded or shortened text), and a hidden line says "Copied"
 * (or "Copy failed") for a moment. `icon`: the picture on the key. The class `copy-key` stays as a hook. The admin's own copy key, with the tick after a
 * press and a strip of its own, is ./ui.ts's copyIconKey (this file stays small: the shop, the emotes and the sign-in load it too).
 */
export function copyKey(value: string, label: string, icon?: Element): HTMLButtonElement {
  const said = h("span", { class: "adm-sr", role: "status" });
  const button = h("button", { class: "bk bk--icon copy-key", type: "button", "aria-label": label, title: label, strip: label }, icon ?? null, said);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(value);
      said.textContent = "Copied";
    } catch {
      said.textContent = "Copy failed";
    }
    setTimeout(() => (said.textContent = ""), 1500);
  });
  return button;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". A time in the future reads "just now". */
export function ago(ms: number, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - ms) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const hours = Math.round(m / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

/** "3 orders", "1 order" */
export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "$1.25" from cents, "$0.005" from half a cent. */
export const dollars = (cents: number): string => usdText(cents / 100);
