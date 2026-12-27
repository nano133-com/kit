// (internal) A panel's words: the game's over the kit's. A key that the game leaves out, or gives as undefined, keeps the kit's word.
export function wordsOver<T extends object>(kit: T, over: Partial<T> | undefined): T {
  const out = { ...kit };
  for (const [k, v] of Object.entries(over ?? {})) if (v !== undefined && k in kit) (out as Record<string, unknown>)[k] = v;
  return out;
}
