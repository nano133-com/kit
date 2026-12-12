// "Payment with no sale" in the Sales tab (the Overview's "Unmatched payments" before 0.21.0): the payments to the game's address that match no sale (a
// second payment of an amount after its order was paid, a wrong amount, a payment with no order). The game holds no key, so it sends nothing back: the
// owner checks each one, and sends it back by hand from their wallet or keeps it. The panel reads nothing until the owner presses "Check the address",
// so the admin's normal load asks no node. Each payment is a row that folds open: where it came from and its block, each with Copy. A payment that a
// send of the same amount to its sender followed has the tag "Sent back". When the read marked a payment to send back as sent (the chain's mark, the
// answer's `marked`), the summary is read again. Text only: nothing the node said is read as HTML.

import type { UnmatchedPayment, UnmatchedResult } from "../../shop/unmatched.js";
import type { AdminSummary } from "../store.js";
import { adminIcon } from "./adminIcons.js";
import { ApiError, type Api } from "./api.js";
import { h, shortAddress } from "./dom.js";
import { timeAgo, xno } from "./format.js";
import { cell, copyIconKey, key, panel, rowFold, stateTag, tip } from "./ui.js";

export type UnmatchedCard = {
  el: HTMLElement;
  /** Shows the panel only when the game gave the read (the summary's canListUnmatched). A new summary keeps the last list. */
  update(s: AdminSummary): void;
};

/** How many entries of the address one read takes (the shop's UNMATCHED_ENTRIES; not imported, so the panel does not load the shop's read). */
const ENTRIES = 200;
const tipWords = (entries: number) =>
  `A payment to your address that matches no sale. Check it before you send it back. The check reads the last ${entries} ${entries === 1 ? "entry" : "entries"} of your address, since the first sale.`;
const NOT_READ = "Could not read your address. Nothing is listed. Try again in a moment.";

/** One payment: the amount (4 decimals) and when, the sender (short); open, the sender and the block in full, each with Copy. */
function row(p: UnmatchedPayment, open: boolean): HTMLLIElement {
  const shown = `${xno(p.xno)} XNO`;
  const when = document.createDocumentFragment();
  when.append(timeAgo(p.at));
  if (p.sentBack) when.append(" ", stateTag("ok", "Sent back"));
  const amount = cell(shown, when, "amt");
  // 4 decimals on screen (decision D4); the exact amount stays at hand when it has more.
  if (shown !== `${p.xno} XNO`) amount.querySelector("b")?.setAttribute("title", `${p.xno} XNO`);
  const fold = rowFold({
    three: true,
    open,
    cells: [amount, cell(null, p.sender ? shortAddress(p.sender) : "Not known", "who")],
    more: [
      h(
        "p",
        {},
        h("span", { class: "adm-k" }, "From"),
        p.sender ? h("span", { class: "nt-mono" }, p.sender) : h("span", {}, "The node did not give the address."),
        p.sender ? copyIconKey(p.sender, "Copy the address it came from", "Copy the address") : null,
      ),
      h("p", {}, h("span", { class: "adm-k" }, "Block"), h("span", { class: "nt-mono" }, p.hash), copyIconKey(p.hash, "Copy the block", "Copy the block")),
    ],
  });
  return h("li", { "data-hash": p.hash }, fold);
}

/** The panel, made once. `onMarked`: the read marked a payment to send back as sent (read the summary again). */
export function unmatchedCard(api: Api, onMarked?: () => void): UnmatchedCard {
  const facts = h("p", { class: "adm-and" }, h("span", {}, "Not checked yet"));
  const [q, note] = tip("a payment with no sale", tipWords(ENTRIES));
  const list = h("ul", { class: "adm-list" });
  list.hidden = true;
  const check = key("Check the address", { variant: "s", icon: adminIcon("refresh", 18), strip: "Check the address" });
  const said = h("span", { class: "adm-muted adm-said", role: "status" });
  const p = panel({ id: "sales-stray", title: "Payment with no sale", class: "adm-stray" }, h("div", { class: "adm-sumline" }, facts, q, note), list, h("div", { class: "adm-foot" }, check, said));
  p.el.hidden = true;

  const say = (...parts: (string | null | false)[]) => facts.replaceChildren(...parts.filter((x): x is string => Boolean(x)).map((x) => h("span", {}, x)));

  function draw(r: UnmatchedResult) {
    list.replaceChildren();
    list.hidden = true;
    if (!r.read) return say(NOT_READ);
    if (r.since === null) return say("No sale yet, so no payment can be compared with one.");
    note.textContent = tipWords(r.entries);
    say(r.payments.length ? `${r.payments.length.toLocaleString("en-US")} found` : "None found", r.waiting > 0 && `${r.waiting.toLocaleString("en-US")} may still pay a waiting sale`, r.more && "Older entries were not read");
    list.replaceChildren(...r.payments.map((x, i) => row(x, i === 0)));
    list.hidden = !r.payments.length;
  }

  check.addEventListener("click", async () => {
    check.disabled = true;
    said.textContent = "Reading your address…";
    try {
      const answer = await api.post<{ unmatched: UnmatchedResult; marked?: string[] }>("/unmatched");
      said.textContent = "";
      draw(answer.unmatched && typeof answer.unmatched === "object" ? answer.unmatched : { read: false, error: "no answer" });
      if (Array.isArray(answer.marked) && answer.marked.length) onMarked?.();
    } catch (e) {
      said.textContent = "";
      list.replaceChildren();
      list.hidden = true;
      say(e instanceof ApiError && e.status === 429 ? e.message : NOT_READ);
    } finally {
      check.disabled = false;
      // After the first read the key reads "Check again"; its strip keeps its name.
      if (check.lastChild?.nodeType === 3) check.lastChild.textContent = "Check again";
    }
  });

  return {
    el: p.el,
    update(s) {
      p.el.hidden = !s.canListUnmatched;
    },
  };
}
