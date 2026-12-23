// The "Testers" fold of /admin (Settings > Set once): the addresses that see what the game keeps hidden from players (../testers.ts). One text box, one
// address a line, and Save. The list is not in the summary: the fold reads it from GET {api}/testers and writes the whole of it (POST {api}/testers),
// with the list that it read (`was`), so a page that is old writes nothing. The box and Save stay off until the list was read, because a Save after a
// failed read would empty the list. The Settings tab shows the fold only when the
// summary says `canSetTesters`.

import { ApiError, type Api } from "./api.js";
import { h } from "./dom.js";
import { fold, key, stateTag, tip } from "./ui.js";

export const TESTERS_WORDS = {
  title: "Testers",
  note: "Testers see the parts of the game that you keep hidden from players. Put one Nano address on each line. Your owner address is always a tester.",
  tip: "A passkey or a Nanoterra sign-in can have another address than your wallet. Add the address that the game shows for that account.",
  field: "Tester addresses",
  save: "Save",
  none: "None",
  count: (n: number): string => `${n} ${n === 1 ? "tester" : "testers"}`,
} as const;

export type TestersCard = {
  /** The fold (details.adm-fold). */
  el: HTMLElement;
  /** Reads the list again, unless the box holds a change that is not saved. */
  load(): void;
};

export function testersCard(api: Api): TestersCard {
  const W = TESTERS_WORDS;
  /** The list as the server last gave it, one address a line; null until it was read. */
  let saved: string | null = null;
  /** The number of the newest call: the answer of an older read never replaces a newer one. */
  let newest = 0;
  let saving = false;

  const box = h("textarea", { class: "nt-field nt-mono", rows: 6, spellcheck: false, autocomplete: "off", autocapitalize: "off", placeholder: "nano_…", disabled: true });
  const said = h("span", { class: "adm-set-say", role: "status", "aria-live": "polite" });
  const saveKey = key(W.save, { variant: "s", strip: "Save the testers", aria: "Save the testers", disabled: true });
  const f = fold(
    { id: "testers", title: W.title },
    h("p", { class: "adm-board-note" }, W.note),
    h("label", { class: "adm-board-field" }, W.field, box),
    h("div", { class: "nt-row adm-refund-keys" }, saveKey, ...tip("testers", W.tip), said),
  );

  const changed = () => saved !== null && box.value.trim() !== saved;
  const fault = (e: unknown, plain: string) => (e instanceof ApiError ? e.message : plain);

  function take(testers: readonly string[]) {
    saved = testers.join("\n");
    box.value = saved;
    saveKey.disabled = box.disabled = false;
    f.setTag(testers.length ? stateTag("ok", W.count(testers.length)) : stateTag("plain", W.none));
  }

  saveKey.addEventListener("click", () => {
    const mine = ++newest;
    saving = true;
    saveKey.disabled = box.disabled = true;
    said.textContent = "Saving…";
    void api
      .post<{ testers: string[] }>("/testers", { testers: box.value, was: saved })
      .then(
        (r) => {
          if (mine !== newest) return;
          take(r.testers);
          said.textContent = "Saved.";
        },
        (e: unknown) => {
          said.textContent = fault(e, "The game's server did not answer. Reload the page to see the list.");
        },
      )
      .finally(() => {
        saving = false;
        saveKey.disabled = box.disabled = false;
      });
  });

  function load() {
    if (saving || changed()) return;
    const mine = ++newest;
    void api.get<{ testers: string[] }>("/testers").then(
      (r) => {
        if (mine !== newest || changed()) return;
        take(r.testers);
        said.textContent = "";
      },
      (e: unknown) => {
        if (mine === newest) said.textContent = fault(e, "The game's server did not answer. Reload the page.");
      },
    );
  }
  // The list can change on another device while this page stays open: an opened fold reads it again.
  f.el.addEventListener("toggle", () => {
    if ((f.el as HTMLDetailsElement).open) load();
  });

  return { el: f.el, load };
}
