// The "Sign-ins" block of /admin (Settings > Sometimes; the design's settings.html): the last admin sign-ins (when, the rough country, a short browser
// name), three at first and "Show 3 more", newest first with the shared sort (decision D5: by time, either way), what the game keeps in the "?" tip, and
// "Sign out everywhere" (the danger key: it asks first, "Stay signed in" first and focused). It shows only what the store gave for a sign-in: the three
// things of `AdminLogin`.

import { applyStrip } from "../../keys/strip.js";
import type { AdminLogin, AdminSummary } from "../store.js";
import { adminIcon } from "./adminIcons.js";
import { ApiError, type Api } from "./api.js";
import { h } from "./dom.js";
import { dayTime } from "./format.js";
import { SIGNINS_WORDS } from "./settingsWords.js";
import { confirmStep, dangerKey, key, listRow, sortControl, sortRows, tip, type SortDir } from "./ui.js";

/** What the tip says about what is kept, unless the game says its own (its retention: the mount option `loginsNote`). */
export const DEFAULT_LOGINS_NOTE = "For each sign-in only the time, the rough country and a short browser name are kept: no address and no full browser text.";

/** "United States", or the code when the name is not known ("XK"), or "Country unknown". */
export function countryText(code: string | null): string {
  if (!code) return SIGNINS_WORDS.unknown;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export type SigninsBlock = {
  /** div.adm-block.adm-signins, hidden while the store lists no sign-ins and cannot sign out everywhere. */
  el: HTMLElement;
  /** Draws the sign-ins of a new summary (the open list, the sort and an open confirm step stay). */
  update(s: AdminSummary): void;
};

/** The block. `done` runs after a sign-out everywhere (the panel loads again and asks for a sign-in). `note`: what the game keeps (the "?" tip). */
export function signinsBlock(api: Api, done: () => void, note: string = DEFAULT_LOGINS_NOTE): SigninsBlock {
  const W = SIGNINS_WORDS;
  let logins: AdminLogin[] = [];
  let all = false;
  let dir: SortDir = "desc";
  const list = h("ul", { class: "adm-list signin-list" });
  const sort = sortControl({ label: W.sort, fields: [{ id: "time", words: W.time, dir: "desc" }], field: "time", dir, onChange: (_f, d) => ((dir = d), drawList()) });
  const head = h("div", { class: "adm-listhead adm-set-end" }, sort.el);
  const more = key(W.more(0), { variant: "s", onclick: () => ((all = true), drawList()) });
  const said = h("p", { class: "adm-muted", role: "status", "aria-live": "polite" });
  const out = dangerKey(W.out, { icon: adminIcon("signOut", 18) });
  const ask = confirmStep({
    id: "signout-ask",
    question: W.ask,
    line: W.line,
    safe: W.safe,
    danger: W.out,
    dangerIcon: adminIcon("signOut", 18),
    trigger: out,
    async onDanger() {
      said.textContent = "Signing out…";
      try {
        await api.post("/signout-all");
        said.textContent = "";
        done();
      } catch (e) {
        said.textContent = e instanceof ApiError ? e.message : "The game's server did not answer. Nothing was changed.";
      }
    },
  });
  out.addEventListener("click", () => {
    said.textContent = "";
    ask.open();
  });
  const foot = h("div", { class: "adm-foot" }, more, out);
  const el = h(
    "div",
    { class: "adm-block adm-signins" },
    h("div", { class: "adm-set" }, h("h3", { class: "adm-set-name" }, W.title), ...tip("sign-ins", note), head),
    list,
    foot,
    ask.el,
    said,
  );

  function drawList() {
    const rows = sortRows(logins, (l) => l.at, dir);
    const shown = all ? rows : rows.slice(0, W.shown);
    list.replaceChildren(...shown.map((l) => listRow({ main: dayTime(l.at), sub: [countryText(l.country), l.browser] })));
    if (!logins.length) list.append(h("li", { class: "adm-row adm-muted" }, W.none));
    const left = rows.length - shown.length;
    more.hidden = left <= 0;
    more.textContent = W.more(left);
    // Its name says what it shows: "Show 3 more sign-ins" (the mock's strip too).
    more.setAttribute("aria-label", `${W.more(left)} sign-ins`);
    applyStrip(more, `${W.more(left)} sign-ins`);
    head.hidden = logins.length < 2;
  }

  return {
    el,
    update(s) {
      el.hidden = !s.logins && !s.canSignOutEverywhere;
      logins = s.logins ?? [];
      list.hidden = !s.logins;
      out.hidden = !s.canSignOutEverywhere;
      if (out.hidden && ask.isOpen) ask.close();
      drawList();
      foot.hidden = more.hidden && out.hidden;
    },
  };
}

/** The block for one summary, or null when the store lists no sign-ins and cannot sign out (the 0.20 name, kept for a page that draws it alone). */
export function signinsCard(s: AdminSummary, api: Api, done: () => void, note: string = DEFAULT_LOGINS_NOTE): HTMLElement | null {
  if (!s.logins && !s.canSignOutEverywhere) return null;
  const block = signinsBlock(api, done, note);
  block.update(s);
  return block.el;
}
