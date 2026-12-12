// The "Paid rounds" fold of /admin (Settings > Set once; the design's settings.html): the creator's own rules for paid rounds (plays.json). Two switches
// ("18+ only", "Sell lives and continues") with their "?" tips, the refund rule ("Refund days", "Refund words", "Players read: …", Save), and one line at
// the end with the owner's duty and what the kit holds fixed (no cash prize, no prize of value, nothing random bought, no credit converted or moved: the
// words say "round"). A press saves at once (POST {api}/game, behind the same admin guard as every admin call); the game's shop reads them at each play
// order. The fold closes to a state tag: "Confirmed Nov 20", or "Not confirmed" while the owner has not confirmed that they are responsible for the laws
// where they sell. That confirmation is one-way: "I confirm" asks first (a confirm step, "Not now" first and focused).
//
// The long words are in ../switches.ts (LEGAL_WORDS), the short ones in ./settingsWords.ts. The fold changes ONLY these settings: never a play, a price, an
// order or a credit. The Settings tab shows it only for a game that sells plays (or whose store still has plays' orders).

import type { Play } from "../../looks/play.js";
import { refundText } from "../legal.js";
import { REFUND_DAYS_MAX, REFUND_WORDS_MAX } from "../legalRules.js";
import { LEGAL_WORDS, type GameState } from "../switches.js";
import { ApiError, type Api } from "./api.js";
import { h } from "./dom.js";
import { day } from "./format.js";
import { ROUNDS_WORDS } from "./settingsWords.js";
import { confirmStep, fold, key, stateTag, switchKey, tip, type SwitchKey } from "./ui.js";

export type LegalCard = {
  /** The fold (details.adm-fold). */
  el: HTMLElement;
  /** The game's mode now (the summary's): outside test mode, a missing confirmation keeps every play order closed, and the fold says so. */
  setTestMode(testMode: boolean): void;
  /** Draws a state the server answered elsewhere (the header, the Game switches, a new read). */
  set(state: GameState): void;
};

type LegalSwitch = keyof typeof LEGAL_WORDS.switches;

/** "Confirmed Nov 20"; "Confirmed today" and "Confirmed yesterday" inside the tag. */
const confirmedDay = (at: number) => {
  const d = day(at);
  return ROUNDS_WORDS.confirmed(d === "Today" || d === "Yesterday" ? d.toLowerCase() : d);
};

/**
 * The fold for the settings `initial`. `plays` are the game's plays (plays.json): with none, the fold says that the rules apply when it sells one.
 * `onChange` hears each saved state (the Looks tab's rounds follow "Sell lives and continues").
 */
export function legalCard(api: Api, initial: GameState, plays: readonly Play[], onChange?: (state: GameState) => void): LegalCard {
  let state = initial;
  let testMode = true;
  const W = LEGAL_WORDS;
  const R = ROUNDS_WORDS;
  const say = () => h("span", { class: "adm-set-say", role: "status", "aria-live": "polite" });

  const save = async (patch: Record<string, unknown>, said: HTMLElement, keys: (HTMLButtonElement | HTMLInputElement | HTMLTextAreaElement)[]) => {
    for (const k of keys) k.disabled = true;
    said.textContent = "Saving…";
    try {
      state = await api.post<GameState>("/game", patch);
      said.textContent = "Saved.";
      draw();
      if ("refundDays" in patch || "refundWords" in patch) fillInputs();
      onChange?.(state);
    } catch (e) {
      said.textContent = e instanceof ApiError ? e.message : "The game's server did not answer. Nothing was changed.";
    } finally {
      for (const k of keys) k.disabled = false;
    }
  };

  // ---- the owner's confirmation (only while it is missing): one line, "I confirm", and its confirm step ----
  const confirmLine = h("p", { class: "adm-board-note" });
  const confirmSaid = say();
  const confirmKey = key(W.confirmKey, { variant: "s" });
  const ask = confirmStep({ id: "laws-ask", question: R.ask, line: R.askLine, safe: R.notNow, danger: W.confirmKey, trigger: confirmKey, onDanger: () => save({ confirmLaws: true }, confirmSaid, [confirmKey]) });
  confirmKey.addEventListener("click", () => ask.open());
  const confirmBox = h("div", { class: "adm-laws legal-confirm" }, confirmLine, h("div", { class: "nt-row" }, confirmKey, confirmSaid), ask.el);

  // ---- the two switches ----
  const rows = new Map<LegalSwitch, SwitchKey>();
  const switchRow = (id: LegalSwitch) => {
    const words = R[id];
    const said = say();
    const sw = switchKey(words.title, state.legal[id], () => void save({ [id]: state.legal[id] ? "off" : "on" }, said, [sw.el]));
    rows.set(id, sw);
    return h("div", { class: "adm-set", "data-legal": id }, h("span", { class: "adm-set-name" }, words.title), ...tip(words.title, words.tip), said, sw.el);
  };

  // ---- the refund rule ----
  const days = h("input", { class: "nt-field nt-num", type: "number", id: "legal-refund-days", min: 0, max: REFUND_DAYS_MAX, step: 1, inputmode: "numeric" });
  const words = h("textarea", { class: "nt-field", id: "legal-refund-words", maxlength: REFUND_WORDS_MAX, rows: 3, spellcheck: true });
  const preview = h("b", { class: "legal-preview" });
  const refundSaid = say();
  const refundKey = key(R.save, { variant: "s", strip: "Save the refund rule", aria: "Save the refund rule" });
  const showPreview = () => {
    const d = Number(days.value);
    preview.textContent = refundText({ refundDays: Number.isInteger(d) ? d : state.legal.refundDays, refundWords: words.value.trim() || state.legal.refundWords });
  };
  days.addEventListener("input", showPreview);
  words.addEventListener("input", showPreview);
  refundKey.addEventListener("click", () => {
    const patch: Record<string, unknown> = {};
    const d = Number(days.value);
    if (days.value.trim() !== "" && d !== state.legal.refundDays) patch.refundDays = d;
    // One line, plain text: what the player reads. The server checks it again.
    const text = words.value.replace(/\s+/g, " ").trim();
    if (text !== state.legal.refundWords) patch.refundWords = text;
    if (!Object.keys(patch).length) {
      refundSaid.textContent = "No change.";
      return;
    }
    void save(patch, refundSaid, [refundKey, days, words]);
  });

  const f = fold(
    { id: "rounds", title: R.title },
    confirmBox,
    plays.length ? null : h("p", { class: "adm-board-note" }, W.noPlays),
    switchRow("adultsOnly"),
    switchRow("sellLives"),
    h("label", { class: "adm-board-field", for: "legal-refund-days" }, R.days, days),
    h("label", { class: "adm-board-field", for: "legal-refund-words" }, R.words, words),
    h("p", { class: "adm-board-note" }, `${R.reads} `, preview),
    // The refund rule's long words ({days}, the send-back by hand, where the payments to send back are) sit behind the Save row's "?".
    h("div", { class: "nt-row adm-refund-keys" }, refundKey, ...tip("the refund rule", W.refundNote), refundSaid),
    h("p", { class: "adm-board-note" }, R.fixed(W.confirm, W.fixed)),
  );

  function drawConfirm() {
    const at = state.legal.lawsConfirmedAt;
    const live = plays.length > 0 && !testMode;
    confirmBox.hidden = at !== null;
    confirmLine.textContent = live ? W.confirmLive : W.confirmNote;
    f.setTag(at !== null ? stateTag("ok", confirmedDay(at)) : stateTag(live ? "bad" : "warn", R.notConfirmed));
    if (at !== null && ask.isOpen) ask.close();
  }

  function draw() {
    for (const [id, sw] of rows) sw.set(state.legal[id]);
    drawConfirm();
  }
  /** The refund fields from the saved settings: at the start and after a save of them (a press on a switch keeps what is being typed). */
  function fillInputs() {
    days.value = String(state.legal.refundDays);
    words.value = state.legal.refundWords;
    showPreview();
  }
  draw();
  fillInputs();

  return {
    el: f.el,
    setTestMode(t) {
      testMode = t;
      drawConfirm();
    },
    set(next) {
      state = next;
      draw();
    },
  };
}
