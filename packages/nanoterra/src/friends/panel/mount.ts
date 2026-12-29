// The Friends key and panel of a game: `mountFriends(element, options)`. Plain DOM, no framework, no Three.js. The mode is the admin's friends
// setting (GET {admin}/game gives it as `friends`; a game with no admin passes its own word):
//
//   "nanoterra"  the key opens the Nanoterra window (./window.ts, contract v1). The window is made at once and kept while the panel is closed: it holds
//                the player's live connection, which tells their friends "Playing <game>" and keeps the badge true. Closed, it is hidden (not shown,
//                off the screen, out of the tab order), never removed or `display: none`. `destroy()` removes it. The badge shows the requests
//                (the thing to do) when there are any, else the friends online, in another colour.
//   "own"        the key opens the game's own list, from the handler of "@nano133/nanoterra/friends" at `base`: the view every 20 s while open (every
//                60 s while closed, for the badge), a pulse every 45 s with this tab's lease, and a "leave" pulse when the page goes away.
//   "off"        nothing is drawn.
//
// The panel is phone first: a sheet from the bottom on a phone held upright, from the side on a wide or sideways screen; every key is 44 px. A scrim
// dims the game under it (a press on it closes the panel), as under the options panel. The open panel is a sheet for the pad (`sheetOpened`,
// ../../input/sheets.ts): a pad moves through its keys, and B and Start do what Escape does (answer the open question with no, then close). The pad
// never goes into the Nanoterra window: it reaches the close key there.

import { createApi, saidByServer, type Api } from "../../admin/panel/api.js";
import { h, releaseFocus } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import { padHint } from "../../input/glyph.js";
import { sheetOpened } from "../../input/sheets.js";
import { siteOf } from "../../sites.js";
import { wordsOver } from "../../words.js";
import type { FriendRow, FriendView } from "../types.js";
import { readWindowMessage, toWindow, whereText, windowUrl, type ToWindow } from "./window.js";
import { FRIENDS_WORDS, type FriendsWords } from "./words.js";

export type FriendsMode = "nanoterra" | "own" | "off";

export type FriendsMountOptions = {
  mode: FriendsMode;
  /** The game's id on Nanoterra (its listing's id): the window shows the player as "Playing" it. */
  game: string;
  /**
   * Nanoterra's site, for the "nanoterra" mode: leave it out ("https://nanoterra.party"). Tests and a local dev
   * server only: a stand-in on this computer. Anything else draws nothing, and the console says so. The game's CSP (`frame-src`) must name the same one.
   */
  origin?: string;
  /** The handler's path for the game's own friends. Default "/friends". */
  base?: string;
  /** Where the player is now, in the game's own words ("Level 2", a room): friends see it. Plain text, at most 64 characters. Change it with `setWhere`. */
  where?: string | null;
  /**
   * The player chose to join a friend. "nanoterra": `target` is the friend's https address (the kit has asked the player already) and there is no
   * `friend` (the window sends no name); with no `onJoin` the page goes there. "own": `target` is the `where` of the friend's invite, for the game to
   * move the player, and `friend` names them (with no `onJoin`, there is no Join key and no Invite key: an invite would lead nowhere).
   */
  onJoin?: (target: string, friend?: { name: string }) => void;
  /** The `fetch` to use (default: the page's). */
  fetch?: typeof fetch;
  /** Asks the player a yes or no question (default: a question in the panel, with a key for each answer; never a browser dialog). */
  confirm?: (question: string) => boolean | Promise<boolean>;
  /**
   * Where the keyboard focus goes when the panel closes. "game" (the default): out of the key and the panel, to the page, so Space and the game's
   * other keys reach the game again (a focused key would take Space and open the panel again). "key": back to the key, for a page with no keys of its own.
   */
  focusAfterClose?: "game" | "key";
  /** The panel's words, in the game's own words or language (./words.ts). Left out: FRIENDS_WORDS. */
  words?: Partial<FriendsWords>;
  /** The game's language for the Nanoterra friends window (for example "ja", "pt-BR", "zh-Hans"). Left out: Nanoterra picks from the browser. */
  lang?: string;
};

export type MountedFriends = {
  /** Sets where the player is (friends see it). Null: no place. */
  setWhere(where: string | null): void;
  open(): void;
  close(): void;
  /** Removes the key, the panel and the window, and stops every timer. */
  destroy(): void;
};

export const FRIENDS_TIMING = { viewOpenMs: 20_000, viewClosedMs: 60_000, pulseMs: 45_000 } as const;

const NOTHING: MountedFriends = { setWhere() {}, open() {}, close() {}, destroy() {} };

let mounts = 0;

export function mountFriends(root: HTMLElement, options: FriendsMountOptions): MountedFriends {
  if (options.mode !== "nanoterra" && options.mode !== "own") return NOTHING;
  // Only Nanoterra's own site is put in a frame and heard: the one the game names, or the default (the game's own list has no window).
  const origin = siteOf(options.origin?.replace(/\/+$/, ""));
  if (options.mode === "nanoterra" && origin === null) {
    console.warn("@nano133/nanoterra: mountFriends' `origin` is not Nanoterra's site, so there is no friends list. Leave it out.");
    return NOTHING;
  }
  const n = ++mounts;
  const w = wordsOver(FRIENDS_WORDS, options.words);
  let where = options.where === undefined ? null : whereText(options.where);
  let isOpen = false;
  let destroyed = false;
  const cleanup: (() => void)[] = [];

  const badge = h("span", { class: "n133f-badge", "aria-hidden": "true" });
  badge.hidden = true;
  const keyWords = h("span", { class: "n133f-key-word" }, w.title);
  const key = h("button", { class: "n133f-key", type: "button", "aria-expanded": "false", "aria-controls": `n133f-panel-${n}` }, icon("players", 20), keyWords, badge);
  const title = h("h2", { class: "n133f-title", id: `n133f-title-${n}` }, w.title);
  const closeKey = h("button", { class: "n133f-close", type: "button", "aria-label": w.close }, icon("close", 20));
  const body = h("div", { class: "n133f-body" });
  const question = h("p", { class: "n133f-ask-q", id: `n133f-ask-${n}` });
  const yesKey = h("button", { class: "n133f-btn n133f-primary", type: "button" });
  const noKey = h("button", { class: "n133f-btn", type: "button" }, w.cancel);
  const askBox = h("div", { class: "n133f-ask", role: "alertdialog", "aria-labelledby": `n133f-ask-${n}` }, question, h("div", { class: "n133f-ask-keys" }, yesKey, noKey));
  askBox.hidden = true;
  // What B does, for a pad: it shows only while the pad is the last input (style.css).
  const padLine = padHint("East", w.back);
  padLine.classList.add("n133f-padline");
  const panel = h("section", { class: `n133f-panel n133f-${options.mode}`, id: `n133f-panel-${n}`, role: "dialog", "aria-labelledby": `n133f-title-${n}`, "data-open": "false" }, h("header", { class: "n133f-head" }, title, closeKey), askBox, body, padLine);
  // The scrim dims the game while the panel is open, as the options panel's does; a press on it closes the panel.
  const scrim = h("div", { class: "n133f-scrim", "data-open": "false", "aria-hidden": "true" });
  const wrap = h("div", { class: "n133-friends" }, key, scrim, panel);
  root.append(wrap);

  /** The requests (the thing to do) when there are any, else the friends online (another colour). The key's name says both. */
  const setBadge = ({ requests, online }: { requests: number; online: number }) => {
    const shown = requests > 0 ? requests : online;
    badge.hidden = shown <= 0;
    badge.classList.toggle("is-online", requests <= 0 && online > 0);
    badge.textContent = shown > 9 ? "9+" : String(shown);
    key.setAttribute("aria-label", w.keyName(requests, online));
  };

  let onOpen = () => {};
  let onClose = () => {};
  /** The open panel's close for the pad. destroy() does not call close(), so it is in `cleanup` too. */
  let unsheet = () => {};
  cleanup.push(() => unsheet());
  const open = () => {
    if (destroyed || isOpen) return;
    isOpen = true;
    panel.dataset.open = scrim.dataset.open = "true";
    key.setAttribute("aria-expanded", "true");
    onOpen();
    closeKey.focus();
    unsheet = sheetOpened({ root: panel, back: () => (answer ? answer(false) : close()) });
  };
  const close = () => {
    if (destroyed || !isOpen) return;
    answer?.(false);
    isOpen = false;
    unsheet();
    panel.dataset.open = scrim.dataset.open = "false";
    key.setAttribute("aria-expanded", "false");
    onClose();
    if (options.focusAfterClose === "key") key.focus();
    else releaseFocus(wrap);
  };
  key.addEventListener("click", () => (isOpen ? close() : open()));
  closeKey.addEventListener("click", close);
  scrim.addEventListener("click", close);

  /** The question in the panel: one at a time (a new one answers the old with no), and closing the panel answers no. */
  let answer: ((yes: boolean) => void) | null = null;
  const askInPanel = (q: string, yesWord: string) =>
    new Promise<boolean>((resolve) => {
      answer?.(false);
      question.textContent = q;
      yesKey.textContent = yesWord;
      askBox.hidden = false;
      answer = (yes) => {
        answer = null;
        askBox.hidden = true;
        resolve(yes);
        if (isOpen && !destroyed) closeKey.focus();
      };
      open();
      yesKey.focus();
    });
  yesKey.addEventListener("click", () => answer?.(true));
  noKey.addEventListener("click", () => answer?.(false));
  const ask = (q: string, yesWord: string): Promise<boolean> => (options.confirm ? Promise.resolve(options.confirm(q)) : askInPanel(q, yesWord));
  cleanup.push(() => answer?.(false));

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !isOpen) return;
    // Escape answers an open question first, then closes the panel.
    if (answer) answer(false);
    else close();
  };
  document.addEventListener("keydown", onKey);
  cleanup.push(() => document.removeEventListener("keydown", onKey));

  let setWhereHere = (_w: string | null) => {};

  if (options.mode === "nanoterra" && origin !== null) {
    // The window, made at once (no lazy loading) and kept while the panel is closed.
    const frame = h("iframe", {
      class: "n133f-window",
      src: windowUrl(origin, options.game, options.lang),
      title: w.title,
      referrerpolicy: "origin",
      allow: "storage-access",
      sandbox: "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-storage-access-by-user-activation",
    });
    body.append(frame);
    const hideFrame = (hidden: boolean) => {
      if (hidden) {
        frame.setAttribute("aria-hidden", "true");
        frame.tabIndex = -1;
      } else {
        frame.removeAttribute("aria-hidden");
        frame.removeAttribute("tabindex");
      }
    };
    hideFrame(true);
    let ready = false;
    const send = (msg: ToWindow) => {
      if (ready) frame.contentWindow?.postMessage(msg, origin);
    };
    onOpen = () => {
      hideFrame(false);
      send(toWindow({ type: "open" }));
    };
    onClose = () => {
      hideFrame(true);
      send(toWindow({ type: "closed" }));
    };
    setWhereHere = (w) => send(toWindow({ type: "where", where: w }));
    const onMessage = (e: MessageEvent) => {
      // Only the window itself, from Nanoterra's origin.
      if (e.origin !== origin || e.source !== frame.contentWindow) return;
      const m = readWindowMessage(e.data);
      if (!m) return;
      if (m.type === "ready") {
        // Right after ready: where the player is, then whether the panel is open.
        ready = true;
        send(toWindow({ type: "where", where }));
        send(toWindow({ type: isOpen ? "open" : "closed" }));
      } else if (m.type === "size") {
        // The height its content needs, at most the panel's own room.
        const room = body.clientHeight;
        frame.style.height = `${room > 0 ? Math.min(m.height, room) : m.height}px`;
      } else if (m.type === "badge") setBadge(m);
      else if (m.type === "join") {
        const url = m.url;
        void ask(w.leaveQuestion, w.join).then((yes) => {
          if (!yes || destroyed) return;
          if (options.onJoin) options.onJoin(url);
          else window.location.assign(url);
        });
      }
      // "signin": the window needs a tap (Storage Access) inside itself. The panel stays as it is; the kit does nothing else.
    };
    window.addEventListener("message", onMessage);
    cleanup.push(() => window.removeEventListener("message", onMessage));
  } else {
    const own = ownList(body, options, w, () => where, setBadge, ask);
    onOpen = own.opened;
    onClose = own.closed;
    setWhereHere = own.moved;
    cleanup.push(own.stop);
  }

  return {
    setWhere(w) {
      where = whereText(w);
      setWhereHere(where);
    },
    open,
    close,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const f of cleanup) f();
      wrap.remove();
    },
  };
}

/** The game's own list in `body`. */
function ownList(body: HTMLElement, options: FriendsMountOptions, w: FriendsWords, whereNow: () => string | null, setBadge: (n: { requests: number; online: number }) => void, ask: (q: string, yesWord: string) => Promise<boolean>) {
  const api: Api = createApi(options.base ?? "/friends", options.fetch);
  const lease = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const status = h("p", { class: "n133f-status", role: "status", "aria-live": "polite" });
  const nameInput = h("input", { class: "n133f-input", type: "text", name: "friend", maxlength: 80, autocomplete: "off", placeholder: w.nameField, "aria-label": w.nameField });
  const addKey = h("button", { class: "n133f-btn n133f-primary", type: "submit" }, w.add);
  const form = h("form", { class: "n133f-add" }, nameInput, addKey);
  const list = h("div", { class: "n133f-list" });
  const show = h("input", { type: "checkbox", class: "n133f-check" });
  const showRow = h("label", { class: "n133f-show" }, show, h("span", {}, w.showOnline));
  body.append(form, status, list, showRow);

  let view: FriendView | null = null;
  /** What the list shows now. */
  let drawn = "";
  let isOpen = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const fail = (e: unknown) => {
    status.textContent = saidByServer(e) ? w.refusal(e.message, e.status) : w.noAnswer;
  };
  const draw = () => {
    if (!view) return;
    show.checked = view.showOnline;
    const requests = view.people.filter((p) => p.state === "incoming" || (p.state === "friend" && p.invite)).length;
    setBadge({ requests, online: view.people.filter((p) => p.state === "friend" && p.online).length });
    const next = JSON.stringify([view.people, whereNow()]);
    if (next === drawn) return;
    drawn = next;
    const groups: [(n: number) => string, FriendRow[]][] = [
      [w.requestsGroup, view.people.filter((p) => p.state === "incoming")],
      [w.friendsGroup, view.people.filter((p) => p.state === "friend")],
      [w.sentGroup, view.people.filter((p) => p.state === "outgoing")],
      [w.blockedGroup, view.people.filter((p) => p.state === "blocked")],
    ];
    const parts: HTMLElement[] = [];
    for (const [label, rows] of groups) {
      if (!rows.length) continue;
      parts.push(h("h3", { class: "n133f-group" }, label(rows.length)), h("ul", { class: "n133f-rows" }, ...rows.map(rowEl)));
    }
    if (!parts.length) parts.push(h("p", { class: "n133f-empty" }, w.empty));
    redraw(parts);
  };
  /** The focus in the list stays on the same key of the same person. When that key is gone, it goes to the first key of the person's row, else of the
   * row now in its place, else to Add (the name field would open a phone's keyboard). A focus outside the list does not move. */
  const redraw = (parts: HTMLElement[]) => {
    const key = list.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const rows = () => Array.from(list.querySelectorAll<HTMLElement>(".n133f-row"));
    const was = key?.closest<HTMLElement>(".n133f-row");
    const at = was ? rows().indexOf(was) : 0;
    list.replaceChildren(...parts);
    if (!key) return;
    const now = rows();
    const own = now.find((r) => r.dataset.edge === was?.dataset.edge);
    // By what the key does, never by its words: a game may re-word them.
    const same = own && Array.from(own.querySelectorAll("button")).find((b) => b.dataset.act === key.dataset.act);
    if (same) same.focus({ preventScroll: true });
    else ((own ?? now[Math.min(at, now.length - 1)])?.querySelector("button") ?? addKey).focus();
  };
  /** True when the server took the change. */
  const act = async (body: Record<string, unknown>, done?: string) => {
    try {
      view = await api.post<FriendView>("", body);
      status.textContent = done ?? "";
      draw();
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };
  const btn = (what: string, words: string, onclick: () => void, kind = "") => h("button", { class: `n133f-btn ${kind}`.trim(), type: "button", "data-act": what, onclick }, words);
  function rowEl(p: FriendRow): HTMLElement {
    const keys: HTMLElement[] = [];
    if (p.state === "incoming") keys.push(btn("accept", w.accept, () => void act({ op: "accept", edge: p.edge }, w.accepted(p.name)), "n133f-primary"), btn("decline", w.decline, () => void act({ op: "decline", edge: p.edge })));
    if (p.state === "friend") {
      if (p.invite && options.onJoin) keys.push(btn("join", w.join, () => options.onJoin!(p.invite!.where, { name: p.name }), "n133f-primary"));
      const here = whereNow();
      if (here && options.onJoin) keys.push(btn("invite", w.invite, () => void act({ op: "invite", edge: p.edge, where: here }, w.invited(p.name))));
      keys.push(btn("remove", w.remove, () => void ask(w.removeQuestion(p.name), w.remove).then((yes) => (yes ? act({ op: "remove", edge: p.edge }) : undefined))));
      keys.push(btn("block", w.block, () => void ask(w.blockQuestion(p.name), w.block).then((yes) => (yes ? act({ op: "block", edge: p.edge }) : undefined)), "n133f-quiet"));
    }
    if (p.state === "outgoing") keys.push(btn("withdraw", w.withdraw, () => void act({ op: "decline", edge: p.edge })));
    if (p.state === "blocked") keys.push(btn("unblock", w.unblock, () => void act({ op: "unblock", edge: p.edge })));
    // A friend who is online with no place has no line of their own: "Online" says it once.
    const line = p.state === "friend" ? (p.online ? p.where : w.offline) : p.state === "incoming" ? w.wantsToBeFriends : p.state === "outgoing" ? w.sent : w.blocked;
    const invite = p.state === "friend" && p.invite ? h("p", { class: "n133f-invite" }, w.invitesYou(p.invite.where)) : null;
    return h(
      "li",
      { class: `n133f-row n133f-${p.state}${p.online ? " is-online" : ""}`, "data-edge": p.edge },
      h("span", { class: "n133f-dot", "aria-hidden": "true" }),
      h("div", { class: "n133f-who" }, h("strong", {}, p.name), h("span", { class: "n133f-line" }, p.online ? (line ? w.onlineAt(line) : w.online) : line), invite),
      h("div", { class: "n133f-keys" }, ...keys),
    );
  }

  const read = async () => {
    try {
      view = await api.get<FriendView>("");
      draw();
    } catch (e) {
      if (isOpen) fail(e);
    }
  };
  const pulse = async (place: string | null) => {
    try {
      await api.post("", { op: "pulse", where: place, lease });
    } catch {
      // A missed pulse only makes the player look offline for a while.
    }
  };
  /** The next read of the view. One timer at a time: a new one replaces the old. */
  const loop = () => {
    if (timer) clearTimeout(timer);
    if (stopped) return;
    timer = setTimeout(
      () => {
        void read().finally(loop);
      },
      isOpen ? FRIENDS_TIMING.viewOpenMs : FRIENDS_TIMING.viewClosedMs,
    );
  };
  const beat = setInterval(() => {
    const here = whereNow();
    if (here) void pulse(here);
  }, FRIENDS_TIMING.pulseMs);
  const leave = () => {
    // The page goes away: this tab's place is cleared (an old tab cannot clear a newer one: the lease).
    void (options.fetch ?? fetch)(options.base ?? "/friends", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "pulse", where: null, lease }) }).catch(() => undefined);
  };
  window.addEventListener("pagehide", leave);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    void act({ op: "request", name }, w.asked(name)).then((done) => {
      if (done) nameInput.value = "";
    });
  });
  show.addEventListener("change", () => void act({ op: "visibility", showOnline: show.checked }));

  void read();
  if (whereNow()) void pulse(whereNow());
  loop();

  return {
    opened() {
      isOpen = true;
      status.textContent = "";
      void read();
      loop();
    },
    closed() {
      isOpen = false;
    },
    moved(place: string | null) {
      void pulse(place);
      draw();
    },
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      clearInterval(beat);
      window.removeEventListener("pagehide", leave);
      leave();
    },
  };
}
