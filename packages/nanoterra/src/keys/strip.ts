// The strip at the foot of a block key (block-key.css), for the kit's plain-DOM panels. A port of Nanoterra's app/components/blockStrip.ts with THE SAME
// hash: FNV-1a over the label's UTF-16 units, then xorshift32 for each of 48 cells, 2 cells in 5 ink. So a key named "Sign out" here has the same strip as
// the key named "Sign out" on nanoterra.party. Do not change the hash: every key's strip would change.
//
// The name is the key's fixed English words (a key whose words change, "Copy" to "Copied" or a count, keeps the strip of its fixed name), or its label for
// a screen reader when it shows only an icon. The strip is set with style.setProperty: a CSSOM write, which a strict CSP (style-src 'self') allows; a style
// attribute it would block.

/** The cells of one strip and a cell's width in px. 48 x 6 = 288 px: wider than nearly every key; a wider key starts the row again. */
export const STRIP_CELLS = 48;
export const STRIP_CELL = 6;
export const STRIP_WIDTH = STRIP_CELLS * STRIP_CELL;

/** The cells of a label's strip: `true` is ink. FNV-1a over the label's UTF-16 units, then xorshift32 for each cell; 2 cells in 5 are ink. */
export function stripCells(label: string): boolean[] {
  let h = 2166136261;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // xorshift never leaves 0.
  if (h === 0) h = 2166136261;
  const cells: boolean[] = [];
  for (let i = 0; i < STRIP_CELLS; i++) {
    h ^= h << 13;
    h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    cells.push(h % 5 < 2);
  }
  return cells;
}

/**
 * The strip as a CSS picture, 288 px wide: one hard-edged run for each row of like cells. The ink is `var(--bk-ink)` (block-key.css). `cell` and `ink`: the
 * same row at another size and in another colour.
 */
export function blockStrip(label: string, cell = STRIP_CELL, ink = "var(--bk-ink)"): string {
  const cells = stripCells(label);
  const runs: string[] = [];
  for (let i = 0; i < cells.length; i++) {
    if (i + 1 < cells.length && cells[i + 1] === cells[i]) continue;
    // "colour 0 Npx": from the run before to this run's end.
    runs.push(`${cells[i] ? ink : "#0000"} 0 ${(i + 1) * cell}px`);
  }
  return `linear-gradient(90deg,${runs.join(",")})`;
}

/** The value of a key's `--bk-strip`, from its name. */
export const stripOf = (label: string): string => blockStrip(label);

/** Sets a key's strip from its name (its other inline styles stay) and returns the key. */
export function applyStrip<E extends ElementCSSInlineStyle>(el: E, label: string): E {
  el.style.setProperty("--bk-strip", blockStrip(label));
  return el;
}
