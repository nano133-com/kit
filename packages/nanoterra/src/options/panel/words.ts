// Every word that the Options panel shows of its own, in plain English. A game gives `words` to `mountOptions` with the keys it wants to change, in its own
// words or language; the rest stay these. A text with a value in it is a function of that value.
//
// Not here: the panel's title (the option `title`), and the rows' labels, help lines, choices and group names, which are the defs' own. The kit's ready
// defs (`common(...)`, `EMOTE_OPTION_DEFS`) are plain objects: a game copies one and gives its own `label` and `help`.

import { padLabel, type PadButton } from "../../input/buttons.js";
import { PAD_BACK_WORD } from "../../input/glyph.js";
import { keyLabel } from "../keyLabel.js";

export type OptionsWords = {
  /** The close key's name for a screen reader, from the panel's title. */
  close: (title: string) => string;
  /** The row that opens the Advanced rows, when they are not one group. */
  more: string;
  /** The line of a panel with no rows. */
  empty: string;
  /** The small key at the end of the page, the question that it asks, and the question's two answers. */
  resetAll: string;
  resetQuestion: string;
  reset: string;
  cancel: string;
  /** On the line that says what B does on a controller. */
  back: string;
  /** On a key cap while it waits for a key, and for a controller button. */
  pressKey: string;
  pressButton: string;
  /** A key's name on its cap ("Space", "Shift"), from its `code`. */
  keyName: (code: string) => string;
  /** A controller button's name ("A", "D-pad up"): on a cap with no picture, for a screen reader and in a help line. */
  padName: (button: PadButton) => string;
  /** In a help line ("{key:…}") that names a key or a button the store does not have. */
  itsKey: string;
  itsButton: string;
  /** A cap's name for a screen reader: the row's label and the key or button on it now. */
  keyCap: (label: string, key: string) => string;
  keyCapWaiting: (label: string) => string;
  padCap: (label: string, button: string) => string;
  padCapWaiting: (label: string) => string;
};

export const OPTIONS_WORDS: OptionsWords = {
  close: (title) => `Close ${title.toLowerCase()}`,
  more: "More options",
  empty: "No options yet.",
  resetAll: "Reset to defaults",
  resetQuestion: "Put every option back to its default?",
  reset: "Reset",
  cancel: "Cancel",
  back: PAD_BACK_WORD,
  pressKey: "Press a key",
  pressButton: "Press a button",
  keyName: keyLabel,
  padName: padLabel,
  itsKey: "Its key",
  itsButton: "Its button",
  keyCap: (label, key) => `${label}: ${key}. Press to change`,
  keyCapWaiting: (label) => `${label}: press a key. Escape keeps the old key`,
  padCap: (label, button) => `${label} on a controller: ${button}. Press to change`,
  padCapWaiting: (label) => `${label}: press a button. Start keeps the old button`,
};
