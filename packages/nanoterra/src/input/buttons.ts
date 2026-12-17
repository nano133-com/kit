// A pad button's place and its words, alone in its file: the pad (./pad.ts), the options' store (its check) and the options panel (its caps) use the
// same list, and none of them loads the others' code. No DOM.

/**
 * A pad button by its PLACE on a pad that the browser maps (the "standard" mapping), the same on every make, as a key's `code` is the same on every
 * keyboard layout. "South" is the bottom face button: A on an Xbox pad, Cross on a PlayStation pad, B on a Nintendo pad. "East" is the right one,
 * "West" the left one, "North" the top one. "LeftShoulder" is LB or L1, "LeftTrigger" LT or L2. "Select" and "Start" are the two small buttons in the
 * middle. "LeftStickPress" is a press down on the left stick. The logo button (Home) is not a name: the system takes it.
 */
export type PadButton =
  | "South" | "East" | "West" | "North"
  | "LeftShoulder" | "RightShoulder" | "LeftTrigger" | "RightTrigger"
  | "Select" | "Start" | "LeftStickPress" | "RightStickPress"
  | "DpadUp" | "DpadDown" | "DpadLeft" | "DpadRight";

/** (internal) The names in the standard mapping's order: `PAD_BUTTONS[i]` is `Gamepad.buttons[i]`, 0 to 15. Not on a public path. */
export const PAD_BUTTONS: readonly PadButton[] = [
  "South", "East", "West", "North", "LeftShoulder", "RightShoulder", "LeftTrigger", "RightTrigger",
  "Select", "Start", "LeftStickPress", "RightStickPress", "DpadUp", "DpadDown", "DpadLeft", "DpadRight",
];

/** (internal) A value that a pad binding may hold: a `PadButton`, never "Start" (it opens the game's menu, and goes back in a sheet). */
export const isBindable = (v: unknown): v is Exclude<PadButton, "Start"> => typeof v === "string" && v !== "Start" && (PAD_BUTTONS as readonly string[]).includes(v);

/** The Xbox letters, on every pad for now: a PlayStation or a Nintendo pad gets its own words only after a check of each brand in each browser. */
const WORDS: Record<PadButton, string> = {
  South: "A", East: "B", West: "X", North: "Y", LeftShoulder: "LB", RightShoulder: "RB", LeftTrigger: "LT", RightTrigger: "RT",
  Select: "View", Start: "Menu", LeftStickPress: "LS", RightStickPress: "RS", DpadUp: "D-pad ↑", DpadDown: "D-pad ↓", DpadLeft: "D-pad ←", DpadRight: "D-pad →",
};

/** The words for a pad button on a cap or in a prompt, with the Xbox letters: "South" is "A", "LeftShoulder" is "LB", "DpadUp" is "D-pad ↑". Anything else comes back as it is. */
export function padLabel(button: string): string {
  return Object.prototype.hasOwnProperty.call(WORDS, button) ? WORDS[button as PadButton] : button;
}
