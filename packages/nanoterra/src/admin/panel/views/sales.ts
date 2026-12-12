// The Sales tab (id "orders"): what happened to the money. Three panels, as the design's sales.html draws them: "Send back" across the top (only while
// something is to send back), then "Sales" and "Payment with no sale" side by side (one column under 900 px). "Sales" takes the whole width when the game
// gives no read of the payments with no sale.
//
// focus(part), for a link from another tab (PanelCtx.go): "sendback" brings Send back into view; a state of the orders ("all", "paid", "paid_late",
// "open" or "waiting", "expired") shows the Sales list with only it.

import type { PanelCtx, TabView } from "../context.js";
import { h } from "../dom.js";
import { ordersView, sendBackView, type OrderFilter } from "../orders.js";
import { unmatchedCard } from "../unmatched.js";

const FILTERS: readonly string[] = ["all", "open", "paid", "expired", "paid_late"] satisfies readonly OrderFilter[];

/** Brings a panel into view and gives it the focus (it has tabindex -1), so a keyboard and a screen reader land on it. */
function land(el: HTMLElement) {
  el.scrollIntoView?.({ block: "nearest" });
  el.focus({ preventScroll: true });
}

export function salesView(ctx: PanelCtx): TabView {
  // "I sent it", "Undo" and "Check payments" answer with a whole summary: the shell draws it on every tab (the header, Home's To do).
  const back = sendBackView(ctx.api, (s) => ctx.draw(s));
  const sales = ordersView(ctx.api, (s) => ctx.draw(s));
  const stray = unmatchedCard(ctx.api, () => void ctx.reload());
  const grid = h("div", { class: "adm-sales" }, back.el, sales.el, stray.el);
  return {
    el: h("div", {}, h("h1", { class: "adm-sr" }, "Sales"), grid),
    update(s) {
      back.update(s);
      sales.update(s);
      stray.update(s);
      grid.classList.toggle("adm-sales--wide", stray.el.hidden);
    },
    focus(part) {
      if (part === "sendback") {
        if (!back.el.hidden) land(back.el);
        return true;
      }
      const filter = part === "waiting" ? "open" : part;
      if (!FILTERS.includes(filter)) return false;
      sales.setFilter(filter as OrderFilter);
      land(sales.el);
      return true;
    },
  };
}
