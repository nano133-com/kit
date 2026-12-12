// The Home tab (id "overview"): the design's two modes (concept C, "Setup, then run"; the mocks home-new.html, home-busy.html and home-maint.html).
//
//   Setup   a game that cannot earn yet: the title "No sales yet", the progress cells and the numbered steps, each "Done" or with "How to fix" (the env
//           names live only there), "Open Looks", or "I confirm" for the paid-round rules (behind a confirm step).
//   Run     a game that earns: the money as the page title ("9.7252 XNO earned") and its line, one To do (the payments to send back, with a key to
//           Sales; the paid-round rules to confirm; a step that is no longer done), the Latest sales and the Best sellers (with the sort, decision D5).
//
// Which mode, the steps and the money are ../overview.ts's (pure). A line of the game's own that the kit cannot sort stays word for word in the closed
// fold "Notes from your game". The Maintenance line is the header's (../header.ts): Home is the same with maintenance on.
//
// The parts are made once and filled again at each summary, so an open "How to fix", the notes fold, the sort and the confirm step keep their state.

import { LEGAL_WORDS, type GameState } from "../../switches.js";
import type { AdminSummary } from "../../store.js";
import { adminIcon } from "../adminIcons.js";
import { ApiError } from "../api.js";
import type { PanelCtx, TabView } from "../context.js";
import { h } from "../dom.js";
import { day, usd, xno } from "../format.js";
import { bestSellers, homeMode, homeNotes, homeSteps, homeTitle, sendBackTask, type BestSeller, type HomeStep, type StepId } from "../overview.js";
import { chevron, confirmStep, dangerKey, key, listRow, lookPic, panel, roundPic, sortControl, sortRows, stateTag, type SortDir } from "../ui.js";

/** How many rows the Latest sales and the Best sellers show. */
const LATEST = 5;
const BEST = 3;

type BestField = "xno" | "sold" | "name";
const BEST_KEY: Record<BestField, (b: BestSeller) => string | number> = { xno: (b) => b.xno, sold: (b) => b.sold, name: (b) => b.name };

export function homeView(ctx: PanelCtx): TabView {
  let last: AdminSummary | null = null;
  /** The "How to fix" folds the owner opened: they stay open when the summary is read again. */
  const openFixes = new Set<StepId>();

  // ---- Run: the title, then the To do, the Latest sales and the Best sellers (div.adm-home's grid) ----
  const runTitle = h("h1", { class: "hm-title" });
  const runFacts = h("p", { class: "hm-lead adm-and" });
  const runHero = h("header", { class: "hm-hero adm-hero" }, runTitle, runFacts);

  const todo = panel({ id: "todo", title: "To do", class: "adm-todo" });
  todo.el.tabIndex = -1;

  const latestList = h("ul", { class: "adm-list" });
  // The words of the Sales list when it is empty (README section 4, orders-empty): one line for one thing.
  const latestNone = h("p", { class: "adm-muted" }, "No sale here yet.");
  const latestFoot = h("div", { class: "adm-foot" }, key("All sales", { variant: "s", onclick: () => ctx.go("orders", "paid") }));
  const latest = panel({ id: "latest", title: "Latest sales", class: "adm-latest" }, latestList, latestNone, latestFoot);

  let bestSort: { field: BestField; dir: SortDir } = { field: "xno", dir: "desc" };
  const sorter = sortControl<BestField>({
    label: "Sort the best sellers",
    fields: [
      { id: "xno", words: "XNO earned", dir: "desc" },
      { id: "sold", words: "Number sold", dir: "desc" },
      { id: "name", words: "Name", dir: "asc" },
    ],
    field: bestSort.field,
    dir: bestSort.dir,
    onChange(field, dir) {
      bestSort = { field, dir };
      if (last) drawBest(last);
    },
  });
  const bestList = h("ul", { class: "adm-list" });
  const best = panel({ id: "best", title: "Best sellers", class: "adm-best" }, h("div", { class: "adm-listhead" }, sorter.el), bestList);
  const grid = h("div", { class: "adm-home" }, todo.el, latest.el, best.el);

  // ---- Setup: the title and the progress at the left, the steps at the right (div.adm-first) ----
  const cells = h("div", { class: "adm-progress", role: "img" });
  const cellsWord = h("p", { class: "adm-progress-word" });
  const setupHero = h("header", { class: "hm-hero adm-hero" }, h("h1", { class: "hm-title" }, "No sales yet"), h("div", { class: "adm-progress-row" }, cells, cellsWord));
  const stepList = h("ol", { class: "adm-steps" });
  const setup = panel({ id: "setup", title: "Setup", class: "adm-setup" }, stepList);
  setup.el.tabIndex = -1;
  const first = h("div", { class: "adm-first" }, setupHero, setup.el);

  // ---- The notes of the game's own: one closed fold, in the Setup panel or the To do ----
  const notesBody = h("div", { class: "adm-notes-body" });
  const notes = h("details", { class: "adm-notes" }, h("summary", { "data-not-bk": "text fold: the game's own notes" }, h("span", {}, "Notes from your game"), chevron()), notesBody);

  // ---- The paid-round rules: "I confirm" asks first (it cannot be undone). Made once: the step or the To do line holds it. ----
  const rulesSay = h("p", { class: "adm-say", role: "status", "aria-live": "polite" });
  rulesSay.hidden = true;
  const rulesKey = dangerKey("I confirm", { icon: adminIcon("check", 18) });
  const rulesAsk = confirmStep({
    id: "rules-ask",
    question: "Confirm the rules for paid rounds?",
    line: `${LEGAL_WORDS.confirm} This cannot be undone.`,
    safe: "Not yet",
    danger: "I confirm",
    dangerIcon: adminIcon("check", 18),
    trigger: rulesKey,
    async onDanger() {
      rulesSay.hidden = true;
      try {
        const state = await ctx.api.post<GameState>("/game", { confirmLaws: true });
        ctx.setGame(state);
      } catch (e) {
        rulesSay.textContent = e instanceof ApiError ? e.message : "The game's server did not answer. Nothing was changed.";
        rulesSay.hidden = false;
      }
    },
  });
  rulesKey.addEventListener("click", () => (rulesAsk.isOpen ? rulesAsk.close() : rulesAsk.open()));

  const el = h("div", { class: "adm-home-tab" }, runHero, grid, first);

  /** "How to fix": a fold whose summary is a block key; its lines (with the env names) open under the step. */
  function fixFold(step: HomeStep, main: boolean): HTMLDetailsElement {
    const lines = (step.fix ?? []).map((line) => h("li", {}, ...line.map((part) => (typeof part === "string" ? part : h("code", {}, part.code)))));
    const fold = h(
      "details",
      { class: "adm-fix" },
      // The strip is the step's name as it reads, its tag too ("How to fix: Node key Advised"), as the mock names it.
      h("summary", { class: main ? "bk bk--s bk--main" : "bk bk--s", strip: `How to fix: ${step.name}${step.advised ? " Advised" : ""}` }, "How to fix"),
      h("div", { class: "adm-fix-body" }, h("ol", {}, ...lines)),
    );
    fold.open = openFixes.has(step.id);
    fold.addEventListener("toggle", () => void (fold.open ? openFixes.add(step.id) : openFixes.delete(step.id)));
    return fold;
  }

  /** What a step that is not done offers: "How to fix", "Open Looks", or "I confirm" (with its confirm step and its error line). */
  function stepAct(step: HomeStep, main: boolean): Node[] {
    if (step.act === "confirm") return [h("div", { class: "adm-step-act" }, rulesKey), rulesAsk.el, rulesSay];
    if (step.act === "looks") return [h("div", { class: "adm-step-act" }, key("Open Looks", { variant: main ? ["s", "main"] : "s", icon: adminIcon("looks", 18), onclick: () => ctx.go("cosmetics") }))];
    return [fixFold(step, main)];
  }

  /** The step's name, with the tag "Advised" for a step that is not needed to earn. */
  const stepName = (step: HomeStep) => h("b", {}, step.name, step.advised ? stateTag("plain", "Advised") : null);

  /** Which open step has the sun (one main key per screen): the first needed one, else the first; never "I confirm" (a danger key). */
  function sunOf(open: readonly HomeStep[]): StepId | null {
    const plain = open.filter((s) => s.act !== "confirm");
    return (plain.find((s) => !s.advised) ?? plain[0])?.id ?? null;
  }

  function drawSetup(steps: readonly HomeStep[], lines: readonly string[]) {
    const done = steps.filter((s) => s.done).length;
    cells.replaceChildren(...steps.map((s) => h("i", s.done ? { class: "is-done" } : {})));
    cells.setAttribute("aria-label", `${done} of ${steps.length} steps done`);
    cellsWord.textContent = `${done} of ${steps.length} done`;
    const sun = sunOf(steps.filter((s) => !s.done));
    stepList.replaceChildren(
      ...steps.map((step) =>
        h(
          "li",
          { class: step.done ? "adm-step is-done" : "adm-step" },
          h("span", { class: "bk-tag adm-step-n", "aria-label": `Step ${step.n}` }, String(step.n)),
          h("div", { class: "adm-step-body" }, stepName(step), step.line ? h("small", {}, step.mono ? h("span", { class: "nt-mono" }, step.line) : step.line) : null, ...(step.done ? [] : stepAct(step, step.id === sun))),
          step.done ? stateTag("ok", "Done", "adm-step-end") : null,
        ),
      ),
    );
    setup.body.replaceChildren(setup.sign, stepList, ...(lines.length ? [notes] : []));
  }

  function drawRun(s: AdminSummary, steps: readonly HomeStep[], lines: readonly string[]) {
    const { title, facts } = homeTitle(s);
    runTitle.textContent = title;
    runFacts.replaceChildren(...facts.map((f) => h("span", {}, f)));
    runFacts.hidden = !facts.length;

    // The To do: what to send back (the sun), the paid-round rules, then each step that is not done, in order.
    const back = sendBackTask(s);
    const open = steps.filter((st) => !st.done);
    const rules = open.filter((st) => st.act === "confirm");
    const others = open.filter((st) => st.act !== "confirm");
    const sun = back ? null : sunOf(others);
    const tasks: HTMLElement[] = [];
    if (back)
      tasks.push(
        h(
          "div",
          { class: "adm-task" },
          h("div", { class: "adm-task-main" }, h("b", {}, back.title), h("small", {}, h("b", {}, `${back.xno} XNO`), ` ≈ ${back.usd}`), back.reasons.length ? h("small", { class: "adm-and" }, ...back.reasons.map((r) => h("span", {}, r))) : null),
          key("Send them back", { variant: ["s", "main"], icon: adminIcon("sendBack", 18), onclick: () => ctx.go("orders", "sendback") }),
        ),
      );
    for (const step of [...rules, ...others])
      tasks.push(h("div", { class: "adm-task adm-task--step" }, h("div", { class: "adm-task-main" }, stepName(step), step.line ? h("small", {}, step.line) : null), ...stepAct(step, step.id === sun)));
    todo.body.replaceChildren(todo.sign, ...tasks, ...(lines.length ? [notes] : []));
    todo.el.hidden = !tasks.length && !lines.length;

    // The Latest sales: the five newest paid orders.
    const sales = s.orders.filter((o) => o.status === "paid").sort((a, b) => (b.paidAt ?? 0) - (a.paidAt ?? 0)).slice(0, LATEST);
    latestList.replaceChildren(...sales.map((o) => listRow({ main: o.look, sub: o.paidAt === null ? undefined : day(o.paidAt), end: `${xno(o.xno)} XNO`, endSub: `≈ ${usd(o.usd)}` })));
    latestList.hidden = !sales.length;
    latestNone.hidden = sales.length > 0;
    latestFoot.hidden = !sales.length;

    const sellers = drawBest(s);
    grid.classList.toggle("adm-home--clear", todo.el.hidden && sellers > 0);
    grid.classList.toggle("adm-home--solo", todo.el.hidden && !sellers);
  }

  /** The Best sellers in the owner's order (default: XNO earned, most first), three of them. Returns how many looks and rounds sold. */
  function drawBest(s: AdminSummary): number {
    const all = bestSellers(s, ctx.looks);
    const rows = sortRows(all, BEST_KEY[bestSort.field], bestSort.dir).slice(0, BEST);
    bestList.replaceChildren(
      ...rows.map((b) => {
        const look = b.round ? null : (ctx.looks.find((l) => l.id === b.id) ?? null);
        const play = b.round ? ctx.plays.find((p) => p.id === b.id) : undefined;
        const pic = b.round ? roundPic(play ?? { use: "round" }) : lookPic(look, { draw: ctx.options.lookPicture });
        return listRow({ pic, main: b.name, sub: `${b.sold.toLocaleString("en-US")} sold`, end: `${xno(b.xno)} XNO`, endSub: `≈ ${usd(b.usd)}` });
      }),
    );
    best.el.hidden = !all.length;
    return all.length;
  }

  function draw(s: AdminSummary) {
    last = s;
    const steps = homeSteps(s, { looks: ctx.looks, plays: ctx.plays, game: ctx.game(), defaultsFile: ctx.options.defaultsFile, noAddressHelp: ctx.options.noAddressHelp });
    const lines = homeNotes(s, ctx.options.playerPasskeys, document.location?.hostname ?? "");
    notesBody.replaceChildren(...lines.map((line) => h("p", {}, line)));
    const mode = homeMode(s, steps);
    el.dataset.mode = mode;
    runHero.hidden = mode !== "run";
    grid.hidden = mode !== "run";
    first.hidden = mode !== "setup";
    if (mode === "setup") drawSetup(steps, lines);
    else drawRun(s, steps, lines);
  }

  // The paid-round rules follow the game's settings: a confirmation (here, in Settings, or another tab) redraws the step.
  ctx.onGame(() => {
    if (last) draw(last);
  });

  return {
    el,
    update: draw,
    /** "sendback" or "todo": the To do; "setup": the steps. */
    focus(part) {
      const target = part === "setup" ? setup.el : part === "sendback" || part === "todo" ? todo.el : null;
      if (!target || target.hidden || !el.contains(target) || target.parentElement?.hidden) return false;
      target.scrollIntoView?.({ block: "start" });
      target.focus({ preventScroll: true });
      return true;
    },
  };
}
