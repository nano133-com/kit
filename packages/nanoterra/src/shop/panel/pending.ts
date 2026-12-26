// The order whose pay sheet is open, kept in this browser (localStorage: the order's id and the time it was kept, nothing else). A phone can drop the
// page while the wallet app is in front, and the new page must still say "paid". The server gives an order to its own player only, so another player of
// this browser reads nothing. The entry goes when the player closes the pay sheet.

/** How long an entry counts (ms): an order's time (15 minutes) and the hour that the server holds its amount after it. */
const KEEP_MS = 75 * 60_000;

type Kept = { id: string; at: number };

/** The browser's storage, or null where reading it throws (some private windows, a blocked site). */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** One entry for each of the shop's route prefixes (`base`). */
export function pendingOrder(base: string) {
  const key = `n133.shop.v1:${base}`;
  const get = (): string | null => {
    try {
      const kept = JSON.parse(storage()?.getItem(key) ?? "null") as Partial<Kept> | null;
      return kept && typeof kept.id === "string" && /^[0-9a-f]{24}$/.test(kept.id) && Date.now() - Number(kept.at) < KEEP_MS ? kept.id : null;
    } catch {
      return null;
    }
  };
  return {
    get,
    keep(id: string): void {
      try {
        storage()?.setItem(key, JSON.stringify({ id, at: Date.now() } satisfies Kept));
      } catch {
        // A full storage: the page that comes back says nothing, and the look still comes from the server.
      }
    },
    /** Forgets this order (another order's entry stays). */
    drop(id: string): void {
      try {
        const kept = JSON.parse(storage()?.getItem(key) ?? "null") as Partial<Kept> | null;
        if (kept?.id === id) storage()?.removeItem(key);
      } catch {
        // as above
      }
    },
  };
}
