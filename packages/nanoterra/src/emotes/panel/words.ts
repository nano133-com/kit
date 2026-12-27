// Every word that the Emotes key and the wheel show of their own, in plain English. A game gives `words` to `mountEmotes` with the keys it wants to change, in
// its own words or language; the rest stay these. A text with a value in it is a function of that value: each is a whole message.
//
// The game's own emotes keep the `label` that the game gives them. Nanoterra's emotes take their names from `names`.

import { PAD_BACK_WORD } from "../../input/glyph.js";
import type { EmoteId } from "../list.js";
import { WHEEL_FULL } from "../wheel.js";

export type EmotesWords = {
  /** The key's word, the wheel's name and the word in its middle. */
  title: string;
  edit: string;
  done: string;
  /** In the middle of the wheel while it is edited. */
  yourWheel: string;
  /** A place's name for a screen reader. */
  takeOff: (name: string) => string;
  emptyPlace: string;
  emptyPlaceEdit: string;
  /** The list of all emotes: its name for a screen reader, its line, and the line when the wheel is full. */
  all: string;
  hint: (places: number) => string;
  full: string;
  /** An emote's place on the wheel, for a screen reader. */
  place: (n: number) => string;
  /** On the line that says what B does on a controller. */
  back: string;
  /** Nanoterra's emotes' names ("wave" shows as "Wave"): any of them. */
  names: Partial<Record<EmoteId, string>>;
};

export const EMOTES_WORDS: EmotesWords = {
  title: "Emotes",
  edit: "Edit",
  done: "Done",
  yourWheel: "Your wheel",
  takeOff: (name) => `Take ${name} off the wheel`,
  emptyPlace: "Empty place",
  emptyPlaceEdit: "Empty place: edit the wheel",
  all: "All emotes",
  hint: (places) => `Tap to put on the wheel or take off. Up to ${places}.`,
  full: WHEEL_FULL,
  place: (n) => `place ${n}`,
  back: PAD_BACK_WORD,
  names: {},
};
