// The Sales tab's two lists of the game's orders (views/sales.ts puts them on the page, with ./unmatched.ts's "Payment with no sale"):
//
//  - "Send back": each payment the game must give back by hand (a late payment, a paid round not used in time), with its exact amount and the payer's
//    full address, each in a copy box, and "I sent it" (POST {base}/sendback) when the game keeps the marks (the summary's canSendBack). The payments
//    marked sent fold away under "Sent back", each with "Undo". The game holds no key, so it sends nothing itself.
//  - "Sales": every order of the game (the summary gives the newest 500), a filter by state with its count (Paid, Paid late, Waiting, Expired), a find
//    (a look, a player's or a payer's address, a block), the sort (time, amount, name), each sale a row that folds open (the player, the block, the
//    rounds it left ready), "Show 25 more", and "Check payments" when the game gave a check.
//
// Amounts (decision D4, ./format.ts): a row shows 4 decimals ("0.0580 XNO"). A copy box shows the exact amount (at least 4 decimals, never rounded) and
// its key copies the summary's exact text. Every word is set as text (./dom.ts h()), never as HTML.

import { FORGOTTEN } from "../../shop/store.js";
import type { AdminOrder, AdminSummary, LateBack, SendBack, SentState } from "../store.js";
import { adminIcon } from "./adminIcons.js";
import { ApiError, sendBack, type Api } from "./api.js";
import { h, plural, shortAddress } from "./dom.js";
import { dayTime, padXno, usd, xno } from "./format.js";
import { cell, chevron, copyBox, copyIconKey, filterKeys, key, listRow, panel, rowFold, searchField, sortControl, sortRows, stateTag, tip, type SortDir, type SortField, type TagKind } from "./ui.js";

/** A state of the orders that the Sales list can show alone. "all" is the list as it opens (the sales: Paid); "open" is the filter "Waiting". */
export type OrderFilter = "all" | "open" | "paid" | "expired" | "paid_late";

/** Whether an order matches a search: its look's name or id, the player's or the payer's address, or its block. Upper or lower case does not matter. Pure. */
export function orderMatches(o: AdminOrder, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [o.look, o.lookId, o.player, o.payer ?? "", o.hash ?? ""].some((v) => v.toLowerCase().includes(q));
}

// ---- Words and amounts ---------------------------------------------------------------------------------------------------------

/** The exact amount as a copy box shows it (format.ts padXno: padded to 4 decimals, never rounded). */
export const exactText = padXno;

/** "≈ $0.25" */
const about = (dollars: string) => `≈ ${usd(dollars)}`;

/** A copy box of an amount to send: the exact amount ("0.2414 XNO") with "≈ $0.25", and a Copy key that copies the summary's exact text. */
function amountBox(exact: string, dollars: string): HTMLElement {
  const shown = `${exactText(exact)} XNO`;
  return h("div", { class: "adm-copy adm-copy--amt" }, h("span", { class: "adm-exact" }, shown), h("span", { class: "adm-usd" }, about(dollars)), copyIconKey(exact, `Copy the amount: ${shown}`, "Copy the amount"));
}

/** The words for a player who used "Delete my data": a kept sale names no address (its player is FORGOTTEN), and a paid round of theirs goes back. */
const DELETED = "Player deleted their data";

/** A line of a row's details: its name ("Player", "Block"), the value, and its Copy key. */
const detail = (name: string, value: Node | string, copy?: Node | null) => h("p", {}, h("span", { class: "adm-k" }, name), typeof value === "string" ? h("span", { class: "nt-mono" }, value) : value, copy ?? null);

// ---- Send back -----------------------------------------------------------------------------------------------------------------

/** A payment to send back, from the summary's `late` (a late payment) or `sendBack` (a paid round): the same fields in both. */
export type BackItem = Pick<LateBack | SendBack, "orderId" | "why" | "xno" | "usd" | "paidAt"> & SentState & { name: string; payer: string | null };

/** Why a payment goes back: its tag's colour and words. */
export const BACK_WHY: Record<BackItem["why"], readonly [TagKind, string]> = {
  paid_late: ["bad", "Paid late"],
  not_used_in_time: ["warn", "Not used in time"],
  no_play: ["warn", "No longer sold"],
  deleted_player: ["warn", DELETED],
};

const BACK_TIP = "The game holds no key, so it cannot send money. Send each amount from your own wallet to its address.";
const BACK_TIP_MARK = `${BACK_TIP} Then press “I sent it”. The row moves to “Sent back”, where you can undo it.`;

type BackSort = "paid" | "amount";
/** Decision D5: by the day it was paid (newest first, as the design draws it) or by the amount. */
const BACK_SORT: readonly SortField<BackSort>[] = [
  { id: "paid", words: "Date paid", dir: "desc" },
  { id: "amount", words: "Amount", dir: "desc" },
];
const BACK_KEY: Record<BackSort, (b: BackItem) => string | number | null> = { paid: (b) => b.paidAt, amount: (b) => b.xno };

export type SendBackView = { el: HTMLElement; update(s: AdminSummary): void };

/**
 * The "Send back" panel, made once. It shows while a payment is to send back or is in "Sent back": every payment sent back keeps its Undo, the owner's
 * and the chain's alike (decision D2; the chain's mark can be wrong), on this page and after a reload. With nothing left to send back it says so over the
 * closed "Sent back" fold. A game with neither is no panel. "I sent it" and "Undo" show only when the summary says `canSendBack`. `onSummary` hears the
 * summary that a press answers with (the panel draws it everywhere: the header, Home's To do).
 */
export function sendBackView(api: Api, onSummary: (s: AdminSummary) => void): SendBackView {
  let sortBy: BackSort = "paid";
  let dir: SortDir = "desc";
  let s: AdminSummary | null = null;

  const facts = h("p", { class: "adm-and" });
  const [q, note] = tip("sending back", BACK_TIP_MARK);
  const sort = sortControl<BackSort>({
    label: "Sort the payments to send back",
    fields: BACK_SORT,
    field: sortBy,
    dir,
    onChange(f, d) {
      sortBy = f;
      dir = d;
      draw();
    },
  });
  // The line over the list: the sum line and its "?" at the left, the sort at the right (it wraps under them on a narrow panel or an open tip).
  const head = h("div", { class: "adm-listhead" }, h("div", { class: "adm-sumline" }, facts, q, note), sort.el);
  const list = h("ul", { class: "adm-list" });
  const sentCount = stateTag("plain", "0");
  const sentList = h("ul", { class: "adm-list" });
  const sentSay = h("p", { class: "adm-sb-say", role: "status" });
  sentSay.hidden = true;
  const sentSummary = h("summary", { "data-not-bk": "fold: the payments sent back" }, h("span", {}, "Sent back"), sentCount, chevron());
  const sent = h("details", { class: "adm-sent" }, sentSummary, sentList, sentSay);
  const p = panel({ id: "sales-back", title: "Send back", class: "adm-sendback" }, head, list, sent);
  p.el.tabIndex = -1;
  p.el.hidden = true;

  /** "I sent it" (sent) or "Undo" (not sent) for one payment; the answer's summary is drawn, then the focus goes to the next thing to press. */
  async function mark(b: BackItem, to: boolean, button: HTMLButtonElement, say: HTMLElement) {
    button.disabled = true;
    say.hidden = true;
    const keys = () => Array.from(list.querySelectorAll<HTMLButtonElement>(".adm-sb-done"));
    const at = to ? keys().indexOf(button) : -1;
    try {
      const answer = await sendBack(api, b.orderId, to);
      onSummary(answer.summary);
      const left = keys();
      const next = to ? (left[Math.max(0, at)] ?? left[left.length - 1]) : undefined;
      (next ?? (!sent.hidden ? sentSummary : p.el)).focus();
    } catch (e) {
      say.textContent = e instanceof ApiError ? e.message : "The game's server did not answer. Try again.";
      say.hidden = false;
      button.disabled = false;
    }
  }

  function backRow(b: BackItem, canMark: boolean): HTMLLIElement {
    const [kind, why] = BACK_WHY[b.why] ?? ["warn", b.why];
    const say = h("p", { class: "adm-sb-say", role: "status" });
    say.hidden = true;
    const done = canMark ? key("I sent it", { variant: "s", class: "adm-sb-done", icon: adminIcon("check", 18), aria: `I sent it: ${b.name}, ${exactText(b.xno)} XNO` }) : null;
    done?.addEventListener("click", () => void mark(b, true, done, say));
    return h(
      "li",
      { class: "adm-sb", "data-id": b.orderId },
      h("div", { class: "adm-sb-head" }, h("b", {}, b.name), stateTag(kind, why), b.paidAt ? h("small", {}, `Paid ${dayTime(b.paidAt, { mid: true })}`) : null),
      amountBox(b.xno, b.usd),
      b.payer ? copyBox({ kind: "address", value: b.payer }) : h("p", { class: "adm-muted adm-sb-to" }, "The payer's address is not known."),
      done,
      say,
    );
  }

  function sentRow(b: BackItem, canMark: boolean): HTMLLIElement {
    const undo = canMark ? key("Undo", { variant: "s", icon: adminIcon("undo", 18), aria: `Undo: ${b.name}, ${exactText(b.xno)} XNO` }) : null;
    undo?.addEventListener("click", () => void mark(b, false, undo, sentSay));
    return listRow({
      main: b.name,
      sub: [b.sentAt ? `Sent back ${dayTime(b.sentAt, { mid: true })}` : "Sent back", b.sentBy === "chain" ? "Seen on the chain" : null],
      end: `${xno(b.xno)} XNO`,
      endSub: about(b.usd),
      keys: undo ? [undo] : [],
    });
  }

  function draw() {
    if (!s) return;
    const items: BackItem[] = [...(s.late ?? []), ...(s.sendBack ?? [])];
    const unsent = sortRows(
      items.filter((b) => !b.sent),
      BACK_KEY[sortBy],
      dir,
    );
    const done = sortRows(
      items.filter((b) => b.sent),
      (b) => b.sentAt,
      "desc",
    );
    const canMark = s.canSendBack === true;
    p.el.hidden = !unsent.length && !done.length;
    const t = s.totals.sendBack;
    facts.replaceChildren(
      ...(unsent.length
        ? [h("span", {}, plural(t?.count ?? unsent.length, "payment")), h("span", {}, h("b", {}, `${xno(t?.xno ?? "0")} XNO`), ` ${about(t?.usd ?? "0")}`)]
        : [h("span", {}, "Nothing left to send back")]),
    );
    note.textContent = canMark ? BACK_TIP_MARK : BACK_TIP;
    sort.el.hidden = unsent.length < 2;
    list.hidden = !unsent.length;
    list.replaceChildren(...unsent.map((b) => backRow(b, canMark)));
    sent.hidden = !done.length;
    sentCount.textContent = done.length.toLocaleString("en-US");
    sentList.replaceChildren(...done.map((b) => sentRow(b, canMark)));
  }

  return {
    el: p.el,
    update(next) {
      s = next;
      draw();
    },
  };
}

// ---- Sales ---------------------------------------------------------------------------------------------------------------------

/** How many sales the list draws at first, and how many more each "Show 25 more" adds. */
export const SALES_FIRST = 6;
export const SALES_MORE = 25;

type ShownFilter = Exclude<OrderFilter, "all">;
const FILTER_KEYS: readonly { id: ShownFilter; words: string }[] = [
  { id: "paid", words: "Paid" },
  { id: "paid_late", words: "Paid late" },
  { id: "open", words: "Waiting" },
  { id: "expired", words: "Expired" },
];

type SaleSort = "time" | "amount" | "name";
/** Decision D5: by time (newest first, as the design draws it), by amount, by the look's name. */
const SALE_SORT: readonly SortField<SaleSort>[] = [
  { id: "time", words: "Time", dir: "desc" },
  { id: "amount", words: "Amount", dir: "desc" },
  { id: "name", words: "Name", dir: "asc" },
];
/** A sale's time: when it was paid; an order not paid, when it was made. */
const timeOf = (o: AdminOrder) => o.paidAt ?? o.createdAt;
const SALE_KEY: Record<SaleSort, (o: AdminOrder) => string | number> = { time: timeOf, amount: (o) => o.xno, name: (o) => o.look };

/** The rounds a paid round left ready for its player ("1 ready"), or 0. */
const readyOf = (o: AdminOrder, s: AdminSummary) => (o.kind === "play" ? (s.players.find((p) => p.player === o.player)?.ready?.find((r) => r.id === o.lookId)?.ready ?? 0) : 0);

/** One sale as a row that folds open: the look, the time, the player (short), the XNO and dollars; open, the player and the block in full with Copy. */
function saleRow(o: AdminOrder, s: AdminSummary, open: boolean): HTMLDetailsElement {
  const ready = readyOf(o, s);
  const gone = o.player === FORGOTTEN;
  const who = cell(null, gone ? DELETED : shortAddress(o.player), "who");
  // Words, not an address: not in the address face.
  if (gone) who.querySelector("small")?.classList.remove("nt-mono");
  return rowFold({
    open,
    cells: [cell(o.look, dayTime(timeOf(o))), who, cell(`${xno(o.xno)} XNO`, about(o.usd), "amt")],
    more: [
      gone ? detail("Player", h("span", {}, DELETED)) : detail("Player", o.player, copyIconKey(o.player, "Copy the player's address", "Copy the player")),
      o.payer && o.payer !== o.player && o.payer !== FORGOTTEN ? detail("Paid from", o.payer, copyIconKey(o.payer, "Copy the address it came from", "Copy the address")) : null,
      o.hash ? detail("Block", o.hash, copyIconKey(o.hash, "Copy the block", "Copy the block")) : null,
      ready ? detail("Round", h("span", {}, `${ready} ready`)) : null,
    ],
  });
}

export type OrdersView = {
  el: HTMLElement;
  update(s: AdminSummary): void;
  /** Shows only one state (a link from another tab does it); "all" is the list as it opens (Paid). It also clears the find. */
  setFilter(f: OrderFilter): void;
};

/**
 * The "Sales" panel, made once: its filter, its find, its sort, the rows open and "Show more" keep their state when the summary is read again. The newest
 * sale is open at the first draw, as the design draws it. `onSummary` hears the summary that "Check payments" answers with (the panel draws it everywhere).
 */
export function ordersView(api: Api, onSummary: (s: AdminSummary) => void): OrdersView {
  let s: AdminSummary | null = null;
  let filter: ShownFilter = "paid";
  let query = "";
  let shown = SALES_FIRST;
  let sortBy: SaleSort = "time";
  let dir: SortDir = "desc";
  let first = true;
  const open = new Set<string>();
  const fromStart = () => {
    shown = SALES_FIRST;
    draw();
  };

  const find = searchField({
    label: "Find a sale",
    placeholder: "A look, an address or a block",
    onInput(text) {
      query = text;
      fromStart();
    },
  });
  const filters = filterKeys<ShownFilter>({
    label: "Show sales",
    keys: FILTER_KEYS,
    value: filter,
    onChange(id) {
      filter = id;
      fromStart();
    },
  });
  const sort = sortControl<SaleSort>({
    label: "Sort the sales",
    fields: SALE_SORT,
    field: sortBy,
    dir,
    onChange(f, d) {
      sortBy = f;
      dir = d;
      fromStart();
    },
  });
  const found = h("p", { class: "adm-muted adm-found", role: "status" });
  const none = h("p", { class: "adm-muted adm-none" }, "No sale here yet.");
  const list = h("ul", { class: "adm-list" });
  const more = key("Show 25 more", { variant: "s", strip: "Show 25 more" });
  more.addEventListener("click", () => {
    shown += SALES_MORE;
    draw();
  });
  const check = key("Check payments", { variant: "s", icon: adminIcon("refresh", 18) });
  const said = h("span", { class: "adm-muted adm-said", role: "status" });
  const p = panel({ id: "sales-list", title: "Sales", class: "adm-salelist" }, find.el, h("div", { class: "adm-listhead" }, filters.el, sort.el), found, list, none, h("div", { class: "adm-foot" }, more, check, said));
  p.el.tabIndex = -1;

  check.addEventListener("click", async () => {
    check.disabled = true;
    said.textContent = "Checking…";
    try {
      const r = await api.post<{ scan?: { scanned?: boolean; settled?: unknown[]; full?: string }; summary: AdminSummary }>("/check");
      const settled = Array.isArray(r.scan?.settled) ? r.scan.settled.length : 0;
      const checked = !r.scan?.scanned ? "The check did not finish. Try again in a moment." : settled ? `Checked: ${plural(settled, "payment")} found.` : "Checked: no new payment.";
      // The scan did not read a list to its end (the shop's `full`). The waiting payments: only the owner's wallet can make that list short again.
      // The history alone: the wallet received many payments in a short time, and that state ends by itself.
      const full = r.scan?.full;
      said.textContent =
        full === "waiting" || full === "both"
          ? `${checked} Many payments wait in your wallet: receive them there, or a new payment can be missed.`
          : full
            ? `${checked} Your wallet received many payments lately, and one can be missed. If this stays, compare your wallet with Sales.`
            : checked;
      onSummary(r.summary);
    } catch (e) {
      said.textContent = e instanceof Error ? e.message : "The check failed.";
    } finally {
      check.disabled = false;
    }
  });

  function draw() {
    if (!s) return;
    const sum = s;
    const all = sum.orders.filter((o) => o.status === filter);
    const hits = sortRows(
      all.filter((o) => orderMatches(o, query)),
      SALE_KEY[sortBy],
      dir,
    );
    if (first && hits.length) open.add(hits[0].id);
    first = false;
    // As Send back's: one sale or none has no order to choose.
    sort.el.hidden = hits.length < 2;
    const q = query.trim();
    found.hidden = !q;
    found.textContent = hits.length ? `${hits.length.toLocaleString("en-US")} of ${all.length.toLocaleString("en-US")} match “${q}”.` : "No sale matches your search.";
    none.hidden = Boolean(q) || hits.length > 0;
    list.hidden = !hits.length;
    list.replaceChildren(
      ...hits.slice(0, shown).map((o) => {
        const row = saleRow(o, sum, open.has(o.id));
        row.addEventListener("toggle", () => (row.open ? open.add(o.id) : open.delete(o.id)));
        return h("li", {}, row);
      }),
    );
    const left = hits.length - shown;
    more.hidden = left <= 0;
    more.textContent = `Show ${Math.min(SALES_MORE, Math.max(0, left)).toLocaleString("en-US")} more`;
  }

  return {
    el: p.el,
    update(next) {
      s = next;
      check.hidden = !next.canCheck;
      filters.setCounts({ paid: next.counts.paid, paid_late: next.counts.paid_late, open: next.counts.open, expired: next.counts.expired });
      draw();
    },
    setFilter(f) {
      filter = f === "all" ? "paid" : f;
      filters.set(filter);
      query = "";
      find.input.value = "";
      fromStart();
    },
  };
}

