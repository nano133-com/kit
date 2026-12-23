// Testers: the addresses that see the parts of a game that its creator keeps hidden from players (a mode that is not finished, a new map).
// The creator writes the list in /admin (Settings > Testers). The game asks `isTester` on its own server and sends its player ONE yes or no.
//
// The list is NOT a setting. A game serves its settings to its players (`loadGameSettings`), and this list never leaves the server but to the owner.

import { payeeOf } from "../shop/address.js";
import type { AdminStore } from "./store.js";

/** How many addresses the list holds at most. */
export const TESTERS_MAX = 100;
/** Where an adapter keeps the list: this row of the game's meta table (D1) or this document of the meta collection (Firestore). */
export const TESTERS_KEY = "testers";

/** The list as a store keeps it: one address a line. */
export const testersValue = (testers: readonly string[]): string => testers.join("\n");
export const testersOf = (value: unknown): string[] => (typeof value === "string" ? value.split("\n").filter(Boolean) : []);

/** The owner's text (one address a line; spaces and commas part them too) as a checked list, or the reason it is refused, in words. */
export function parseTesters(text: string): { ok: true; testers: string[] } | { ok: false; error: string } {
  const testers = new Set<string>();
  const words = text.split(/[\s,;]+/).filter(Boolean);
  for (const [i, word] of words.entries()) {
    // The checksum too: one wrong character would list an address that nobody signs in with.
    const address = payeeOf(word);
    if (!address) return { ok: false, error: `Entry ${i + 1} is not a Nano address: “${word.length > 20 ? `${word.slice(0, 20)}…` : word}”. Nothing was saved.` };
    testers.add(address);
  }
  if (testers.size > TESTERS_MAX) return { ok: false, error: `The list holds ${TESTERS_MAX} addresses at most. Nothing was saved.` };
  return { ok: true, testers: [...testers] };
}

/**
 * Whether this player sees the hidden parts: a signed-in address that is the owner's own, or on the list. `player` comes from the game's own session,
 * never from a request body. No player, a store with no list and a fault in the store all say no.
 */
export async function isTester(store: Pick<AdminStore, "readTesters">, player: string | null | undefined, owner: string | null): Promise<boolean> {
  const who = payeeOf(player);
  if (!who) return false;
  if (who === payeeOf(owner)) return true;
  try {
    return (await store.readTesters?.())?.includes(who) ?? false;
  } catch {
    return false;
  }
}
