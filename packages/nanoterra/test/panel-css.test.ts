// Layout rules that happy-dom cannot measure, read from the stylesheets' text: where the shop's refund words stand in each layout of the pay sheet, and the
// admin sheet's rules (its scope, its themes, the block key it must not redraw, its tap targets, decisions D1 and D5).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";

type Rule = { at: string; selector: string; body: string };

/** The rules of a stylesheet, each with the @media or @container it stands in ("" at the top). Comments are dropped; one level of nesting. */
function cssRules(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Rule[] = [];
  let i = 0;
  const block = (from: number): number => {
    let depth = 0;
    for (let j = from; j < text.length; j++) {
      if (text[j] === "{") depth++;
      else if (text[j] === "}" && --depth === 0) return j;
    }
    return text.length;
  };
  const read = (part: string, at: string) => {
    for (const m of part.matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push({ at, selector: m[1].trim().replace(/\s+/g, " "), body: m[2] });
  };
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const head = text.slice(i, open).trim();
    if (head.startsWith("@")) {
      const end = block(open);
      read(text.slice(open + 1, end), head.replace(/\s+/g, " "));
      i = end + 1;
    } else {
      const end = text.indexOf("}", open);
      out.push({ at: "", selector: head.replace(/\s+/g, " "), body: text.slice(open + 1, end) });
      i = end + 1;
    }
  }
  return out;
}

/** The value of a property in a rule's body, or null. */
const prop = (r: Rule | undefined, name: string): string | null => {
  const m = r ? new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]+)`).exec(r.body) : null;
  return m ? m[1].trim() : null;
};

const SHOP = cssRules(readFileSync(new URL("../src/shop/panel/style.css", import.meta.url), "utf8"));
const LANDSCAPE = "@media (orientation: landscape) and (max-height: 520px)";
const find = (rules: Rule[], at: string, selector: string) => rules.find((r) => r.at === at && r.selector === selector);

test("the shop's pay sheet: the refund words stand above the amount and every way to pay in every layout, and the sheet's body scrolls", () => {
  // A phone held up, a tablet and a wide screen: the refund words are in the top part, before the amount and the ways to pay in the DOM's order
  // (shop-panel.test.ts); only a computer's layout has a grid (the QR code's column beside the words), and it is inside the body, under the top part.
  for (const at of ["", "@media (min-width: 700px)"]) assert.ok(!SHOP.some((r) => r.at === at && /n133s-pay\b/.test(r.selector) && /grid-template-areas/.test(r.body)), `no grid of areas for the pay sheet at "${at}"`);
  assert.equal(prop(find(SHOP, "@media (min-width: 700px)", '.n133-shop .n133s-pay[data-main="qr"] .n133s-pay-body'), "display"), "grid");
  // A phone on its side: two columns; the top part (the item and the refund words) first on the left, then the amount; the ways to pay on the right.
  const grid = find(SHOP, LANDSCAPE, '.n133-shop .n133s-pay:not([data-state="paid"])');
  assert.equal(prop(grid, "display"), "grid");
  const rows = [...prop(grid, "grid-template-areas")!.matchAll(/"([^"]+)"/g)].map((m) => m[1].split(/\s+/));
  assert.deepEqual(rows[0], ["bar", "bar"]);
  assert.deepEqual(rows[1], ["top", "act"], "the refund words' part is the first row of the words");
  assert.deepEqual(rows[2], ["amount", "act"], "the amount after them");
  assert.deepEqual(rows[3], ["amount", "fine"], "the fine lines under the ways to pay");
  assert.equal(prop(grid, "grid-template-rows")!.split(/\s+/).length, rows.length, "a row size for each row");
  assert.equal(prop(find(SHOP, LANDSCAPE, '.n133-shop .n133s-pay:not([data-state="paid"]) :is(.n133s-pay-body, .n133s-pay-words)'), "display"), "contents");
  for (const [cls, area] of [["n133s-pay-top", "top"], ["n133s-amount", "amount"], ["n133s-pay-act", "act"], ["n133s-fine-lines", "fine"], ["n133s-bar", "bar"]])
    assert.equal(prop(find(SHOP, LANDSCAPE, `.n133-shop .n133s-pay .${cls}`), "grid-area"), area, cls);
  // The body scrolls, so a long text is never cut by the sheet's edge.
  const body = find(SHOP, "", ".n133-shop .n133s-body");
  assert.equal(prop(body, "overflow"), "auto");
  assert.equal(prop(body, "min-height"), "0");
  assert.equal(prop(find(SHOP, "", ".n133-shop .n133s-refund, .n133-shop .n133s-pay .n133s-refund"), "overflow-wrap"), "anywhere", "a long word breaks, never runs off the side");
});

test("the shop's pay sheet: the ended order hides every way to pay; reduced motion (the device's and the options') stops every animation; a key is 48 px", () => {
  const ended = SHOP.find((r) => r.at === "" && r.selector.includes('[data-state="ended"]') && r.selector.includes('[data-state="late"]') && prop(r, "display") === "none");
  assert.ok(ended, "one rule hides the ways to pay of an ended order");
  for (const part of [".n133s-foot", ".n133s-by-hand", ".n133s-live-pay", ".n133s-copy"]) assert.ok(ended!.selector.includes(part), part);
  const animated = new Set(SHOP.filter((r) => prop(r, "animation")).map((r) => (r.selector.match(/\.n133s-[\w-]+(?:\s+i)?$/) ?? [""])[0]));
  const calmDevice = SHOP.find((r) => r.at === "@media (prefers-reduced-motion: reduce)" && prop(r, "animation") === "none");
  const calmOption = SHOP.find((r) => r.at === "" && r.selector.startsWith(':root[data-n133-opt-reduced-motion="true"]') && prop(r, "animation") === "none");
  for (const a of animated) {
    if (!a) continue;
    assert.ok(calmDevice!.selector.includes(a.replace(/\s+i$/, " i")), `the device's reduced motion stops ${a}`);
    assert.ok(calmOption!.selector.includes(a.replace(/\s+i$/, " i")), `Less motion stops ${a}`);
  }
  for (const sel of [".n133-shop .n133s-btn", ".n133-shop .n133s-by-hand summary"]) assert.equal(prop(find(SHOP, "", sel), "min-height"), "48px", sel);
  assert.equal(prop(find(SHOP, "", ".n133-shop .n133s-copy"), "width"), "48px");
  assert.ok(SHOP.some((r) => r.at === "@media (forced-colors: active)"), "a forced-colors (high contrast) rule set");
});

// ---- The admin panel (admin/style.css, made by scripts/admin-css.mjs from the partials of src/admin/panel/css/) ----------------------------------------

const ADMIN_TEXT = readFileSync(new URL("../src/admin/panel/style.css", import.meta.url), "utf8");
const ADMIN = cssRules(ADMIN_TEXT);
const BLOCK_KEY = cssRules(readFileSync(new URL("../src/keys/block-key.css", import.meta.url), "utf8"));
const PARTS_DIR = new URL("../src/admin/panel/css/", import.meta.url);
/** The admin's own partials: every one but the block key's (Nanoterra's text, byte for byte) and the fonts'. */
const PARTS = readdirSync(PARTS_DIR)
  .filter((f) => /^\d\d-[\w-]+\.css$/.test(f) && f !== "05-block-key.css")
  .sort()
  .map((f) => ({ file: f, text: readFileSync(new URL(f, PARTS_DIR), "utf8") }));

/** The selectors of a list, split at its top-level commas (not the commas inside :is() or :not()). */
function selectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of list) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}
/** The last compound of a selector (what the rule styles): ".n133-admin .adm-row > .bk.adm-q:hover" gives ".bk.adm-q:hover". */
function lastCompound(sel: string): string {
  let depth = 0;
  for (let i = sel.length - 1; i >= 0; i--) {
    const ch = sel[i];
    if (ch === ")") depth++;
    else if (ch === "(") depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) return sel.slice(i + 1);
  }
  return sel;
}
/** The compound without what is inside its :is(), :not(), :has() and :where(), and without its pseudo-classes. */
const bare = (compound: string) => compound.replace(/:{1,2}[\w-]+(\((?:[^()]|\([^()]*\))*\))?/g, "");

test("the admin's sheet: every rule is under the panel's root, but the fonts, Nanoterra's block key and the page's color-scheme", () => {
  const keyRules = new Set(BLOCK_KEY.map((r) => `${r.at}|${r.selector}`));
  const outside: string[] = [];
  for (const r of ADMIN) {
    if (keyRules.has(`${r.at}|${r.selector}`)) continue;
    for (const one of selectors(r.selector)) {
      if (one.startsWith(".n133-admin")) continue;
      if (/^html\[data-n133-theme="(dark|light)"\]:has\(\.n133-admin\)$/.test(one)) continue;
      outside.push(`${r.at} ${one}`.trim());
    }
  }
  assert.deepEqual(outside, [], "a rule outside .n133-admin");
  // The block key is in the sheet whole: every one of its rules.
  const adminRules = new Set(ADMIN.map((r) => `${r.at}|${r.selector}`));
  for (const k of keyRules) assert.ok(adminRules.has(k), `the block key's rule ${k}`);
  // The root is the container the partials query, by its name.
  assert.deepEqual(ADMIN.filter((r) => r.selector === ".n133-admin").map((r) => prop(r, "container")).filter(Boolean), ["n133 / inline-size"]);
  for (const r of ADMIN) if (r.at.startsWith("@container")) assert.match(r.at, /^@container n133 \((max|min)-width: \d+px\)$/, r.at);
  // A container query measures the root's inside (less its two 16 px gutters); the mocks' breakpoints measured the window. Each is the mock's less 32 px,
  // so a 1120 px panel keeps the header's one row and the 7 look tiles.
  const widths = new Set(ADMIN.filter((r) => r.at.startsWith("@container")).map((r) => r.at.replace(/^@container n133 \(|\)$/g, "")));
  assert.deepEqual([...widths].sort(), ["max-width: 1067px", "max-width: 567px", "max-width: 867px", "min-width: 568px", "min-width: 868px"]);
});

test("the admin's partials: no gradient, no blur, no glass, no pill (999px); no data: or remote URL in the whole sheet", () => {
  for (const { file, text } of PARTS) {
    const rules = text.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const bad of [/gradient\(/, /blur\(/, /backdrop-filter/, /999px/, /9999px/]) assert.doesNotMatch(rules, bad, `${file}: ${bad}`);
  }
  const urls = [...ADMIN_TEXT.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/url\(([^)]*)\)/g)].map((m) => m[1].trim());
  assert.ok(urls.length >= 3, "the three font files");
  for (const u of urls) {
    // Only the kit's own font files, beside the sheet (font-src 'self'): no data:, no http(s):, no //.
    assert.match(u, /^"\.\.\/fonts\/[\w-]+\.woff2"$/, u);
    assert.ok(existsSync(new URL(`../src/admin/panel/${u.slice(1, -1)}`, import.meta.url)), `${u} is in the package`);
  }
  const rulesOnly = ADMIN_TEXT.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(rulesOnly, /data:/);
  assert.doesNotMatch(rulesOnly, /@import/);
});

test("the admin's partials: a raw colour stands only in a theme block ([data-theme]); every other rule reads the theme's variables", () => {
  const RAW = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|(?:^|[;\s])(?:color|background(?:-color)?|fill|stroke|border(?:-[\w-]+)?|outline(?:-color)?|box-shadow)\s*:[^;]*\b(?:white|black)\b/;
  const raw: string[] = [];
  for (const { file, text } of PARTS) {
    for (const r of cssRules(text)) {
      if (!RAW.test(r.body)) continue;
      if (selectors(r.selector).every((one) => /\[data-theme(=|\])/.test(one))) continue;
      raw.push(`${file}: ${r.at} ${r.selector}`.trim());
    }
  }
  assert.deepEqual(raw, [], "a raw colour outside a theme block");
  // Each of the ten and the owner's theme has its block; a root with no data-theme yet is drawn in Nanoterra.
  for (const id of ["nanoterra", "kiln", "low-tide", "grape-soda", "coal", "sunroom", "frost", "sorbet", "newsprint", "cyanotype", "own"]) {
    const block = ADMIN.find((r) => r.at === "" && selectors(r.selector).includes(`.n133-admin[data-theme="${id}"]`));
    assert.ok(block, id);
    // A picture of the theme inside the panel (the picker's tile, the editor's preview) is drawn by the same block.
    assert.ok(selectors(block!.selector).includes(`.n133-admin [data-theme="${id}"]`), `${id}: nested`);
  }
  assert.ok(ADMIN.some((r) => selectors(r.selector).includes(".n133-admin:not([data-theme])") && /--ground:/.test(r.body)));
});

test("the admin never draws a block key itself: no border, corner, background or shadow on a .bk or a .bk-tag (the face is --bk-face)", () => {
  const drawn: string[] = [];
  for (const { file, text } of PARTS) {
    for (const r of cssRules(text)) {
      for (const one of selectors(r.selector)) {
        if (!/\.bk(?![\w])|\.bk--[\w-]+|\.bk-tag(?![\w-])/.test(bare(lastCompound(one)))) continue;
        for (const name of ["border", "border-width", "border-color", "border-radius", "background", "background-color", "box-shadow"]) {
          if (prop(r, name) !== null) drawn.push(`${file}: ${r.at} ${one} { ${name} }`.trim());
        }
      }
    }
  }
  assert.deepEqual(drawn, []);
});

test("the admin's tap targets: every key, tab, tip, swatch, colour field, tile, summary and field is at least 44 px, in every layout", () => {
  const TARGET = /\.(?:bk|bk--s|bk--icon|bk--switch|bk--tile|adm-q|adm-swatch|adm-pick|adm-tab|adm-look|adm-theme|adm-wallet|adm-sort-dir|nt-field)(?![\w-])|^summary\b/;
  const small: string[] = [];
  for (const { file, text } of PARTS) {
    for (const r of cssRules(text)) {
      for (const one of selectors(r.selector)) {
        if (!TARGET.test(bare(lastCompound(one)))) continue;
        for (const name of ["min-height", "height", "min-width", "width"]) {
          const v = prop(r, name);
          const px = v && /^(\d+(?:\.\d+)?)px$/.exec(v);
          if (px && Number(px[1]) < 44) small.push(`${file}: ${r.at} ${one} { ${name}: ${v} }`.trim());
        }
      }
    }
  }
  assert.deepEqual(small, [], "a tap target under 44 px");
  // Nanoterra's own sizes: the small key, the icon key and the switch are 44 px; the key 52 px.
  assert.equal(prop(find(BLOCK_KEY, "", ".bk"), "min-height"), "52px");
  for (const k of [".bk--s", ".bk--icon", ".bk--switch"]) assert.equal(prop(find(BLOCK_KEY, "", k), "min-height"), "44px", k);
  // The admin's own round targets.
  for (const sel of [".n133-admin .adm-q", ".n133-admin .adm-pick"]) {
    const r = find(ADMIN, "", sel);
    assert.ok(r, sel);
    for (const name of ["width", "height"]) assert.equal(prop(r, name), "44px", `${sel} ${name}`);
  }
  assert.equal(prop(find(ADMIN, "", ".n133-admin .nt-field"), "height"), "48px");
  assert.equal(prop(find(ADMIN, "@container n133 (max-width: 567px)", ".n133-admin .adm-tabs .bk.adm-tab"), "min-height"), "62px");
});

test("decision D1: the owner's main key reaches every picked face, but not a theme's picture; a faint one gets the theme's ring", () => {
  const on = ADMIN.find((r) => r.selector.startsWith(".n133-admin[data-main-key] :is(.bk--main"));
  assert.ok(on);
  assert.equal(prop(on, "color"), "var(--adm-main-words)");
  for (const face of ['.bk[aria-pressed="true"]', '.bk[aria-selected="true"]', '.bk[aria-checked="true"]', ".bk.is-on", ".bk-tag.nt-tag--sun"]) assert.ok(on!.selector.includes(face), face);
  assert.ok(on!.selector.includes(":not(.n133-admin [data-theme] *)"), "a theme's picture keeps its own main key");
  assert.equal(prop(find(ADMIN, "", '.n133-admin[data-main-key="faint"]'), "--dlg-ring"), "var(--adm-main-ring)");
  // On the board the ring is the main key's colour; a colour faint THERE gets the theme's own main key (theme.ts sets --adm-board-ring), not a theme's picture.
  assert.equal(prop(find(ADMIN, "", ".n133-admin .cd-panel--board"), "--dlg-ring"), "var(--dlg-accent)");
  const board = find(ADMIN, "", ".n133-admin[data-main-key] .cd-panel--board:not(.n133-admin [data-theme] *)");
  assert.equal(prop(board, "--dlg-ring"), "var(--adm-board-ring, var(--dlg-accent))");
  const at = (sel: string) => ADMIN.findIndex((r) => r.at === "" && r.selector === sel);
  assert.ok(at(".n133-admin .cd-panel--board") < at(".n133-admin[data-main-key] .cd-panel--board:not(.n133-admin [data-theme] *)"), "and it comes after the board's own rule");
  // The sun tag wears the main key's face, as the main key does.
  assert.equal(prop(find(ADMIN, "", ".n133-admin .bk-tag.nt-tag--sun"), "--bk-face"), "var(--dlg-accent)");
});

test("decision D5: the sort control is a select and a direction key; pressed, its arrow turns (descending), and it does not move with reduced motion", () => {
  assert.ok(find(ADMIN, "", ".n133-admin .adm-sort"));
  assert.equal(prop(find(ADMIN, "", '.n133-admin .adm-sort-dir[aria-pressed="true"] svg'), "transform"), "rotate(180deg)");
  // 0.21.1 (Wes, 2026-12-12): pressed, it has the block key's picked face, as a picked tab has. So no rule of the admin's own sets the face or the
  // band of the direction key (0.21.0 held it to the plain face): the block key's `.bk[aria-pressed="true"]` rule reaches it.
  const dir = find(ADMIN, "", ".n133-admin .adm-sort .bk.adm-sort-dir");
  assert.equal(prop(dir, "flex"), "none");
  for (const r of ADMIN.filter((r) => /\.adm-sort-dir/.test(r.selector))) for (const p of ["--bk-face", "--bk-band", "background"]) assert.equal(prop(r, p), null, `${r.selector} sets ${p}`);
  const picked = ADMIN.find((r) => r.at === "" && r.selector.split(",").some((s) => s.trim() === '.bk[aria-pressed="true"]') && prop(r, "--bk-face") !== null);
  assert.equal(prop(picked, "--bk-face"), "var(--c, var(--dlg-accent))");
  assert.ok(ADMIN.some((r) => r.at === "@media (prefers-reduced-motion: reduce)" && /\.adm-sort-dir svg/.test(r.selector) && prop(r, "transition") === "none"));
});

test("K4: the item's picture frame clips all the game's preview, a position: fixed element too (contain: paint), so it never covers the amount, the address or the QR code", () => {
  const pic = find(SHOP, "", ".n133-shop .n133s-pic");
  assert.equal(prop(pic, "overflow"), "hidden");
  assert.match(prop(pic, "contain") ?? "", /\b(paint|content|strict)\b/, "contain: paint makes the frame the box of a fixed child, and clips it");
});

// 0.17.1: the dark gem colour has two jobs. As a FILL (the passkey's row, a chosen Settings key, the main keys) its text is --n133-on-gem-dark; as TEXT on
// the paper or the ground (a link, "Signed in as", the worn ✓, the admin's marks) it is --n133-gem-text. One colour could not pass 4.5:1 both ways on a
// light sheet (Coin Bees: 4.58:1 one way, 3.43:1 the other). Both default to today's values, so a game that sets neither sees no change.
test("the dark gem colour's two jobs have their own tokens: no text in --gem-dark, no fill of --gem-dark with --on-gem text; the defaults are today's", () => {
  const SHEETS = ["player-signin/panel", "shop/panel", "options/panel", "friends/panel", "emotes/panel", "admin/panel"].map((p) => `src/${p}/style.css`).concat("src/connect/style.css");
  for (const file of SHEETS) {
    const rules = cssRules(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
    for (const r of rules) {
      const where = `${file}: ${r.at} ${r.selector}`;
      assert.doesNotMatch(r.body, /(^|[;\s])color:\s*var\(--(n133-)?gem-dark\b/, `${where}: text in the dark gem colour (use --gem-text)`);
      assert.doesNotMatch(r.body, /--accent:\s*var\(--gem-dark\)/, `${where}: an accent text in the dark gem colour`);
      if (/(^|[;\s])background(-color)?:\s*var\(--gem-dark\)/.test(r.body) && /(^|[;\s])color:/.test(r.body)) assert.match(r.body, /(^|[;\s])color:\s*var\(--on-gem-dark\)/, `${where}: text on the dark gem fill`);
      if (/(^|[;\s])background(-color)?:\s*var\(--gem-dark\)/.test(r.body) && !/(^|[;\s])color:/.test(r.body) && /n133f-badge/.test(r.selector)) assert.fail(`${where}: the badge's count has no colour of its own`);
    }
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    if (/var\(--gem-text\)/.test(text)) {
      assert.match(text, /--gem-text: var\(--n133-gem-text, var\(--gem-dark\)\);/, `${file}: --gem-text defaults to the dark gem colour`);
      if (/--n133-dark-gem-dark/.test(text)) assert.match(text, /--gem-text: var\(--n133-dark-gem-text, var\(--gem-dark\)\);/, `${file}: and its dark twin`);
    }
    if (/var\(--on-gem-dark\)/.test(text)) assert.match(text, /--on-gem-dark: var\(--n133-on-gem-dark, (var\(--on-gem\)|#ffffff)\);/, `${file}: --on-gem-dark defaults to today's text on the fill`);
  }
  // The sheet's dark theme fills its main keys with --gem, so their text there is --on-gem, never the dark fill's.
  const signin = cssRules(readFileSync(new URL("../src/player-signin/panel/style.css", import.meta.url), "utf8"));
  for (const r of signin.filter((x) => /data-n133-theme/.test(x.selector) && /\.n133s-(pk|primary)$/.test(x.selector))) assert.match(r.body, /color: var\(--on-gem\)/, `${r.at} ${r.selector}`);
});

// 0.17.1: the page behind the connect card has a public token of its own. --n133-ground painted both the page and the tiles in the card (the address,
// the guard line), so the starter's builder painted the page with --nt-picture, a name the kit did not list.
test("the connect screens: --n133-page (and its dark twin) paints the page, defaulting to --n133-ground; the tiles keep --n133-ground; the picture has public names", () => {
  const rules = cssRules(readFileSync(new URL("../src/connect/style.css", import.meta.url), "utf8"));
  const light = rules.find((r) => r.at === "" && r.selector === ":root")!;
  const dark = rules.find((r) => r.at === "@media (prefers-color-scheme: dark)" && r.selector === ":root")!;
  assert.equal(prop(light, "--nt-bg"), "var(--n133-page, var(--n133-ground, #eef2f7))");
  assert.equal(prop(dark, "--nt-bg"), "var(--n133-dark-page, var(--n133-dark-ground, #0f151e))");
  assert.equal(prop(light, "--nt-tile"), "var(--n133-ground, #eef2f7)", "the tiles stay on the ground");
  assert.equal(prop(dark, "--nt-tile"), "var(--n133-dark-ground, #0f151e)");
  assert.equal(prop(light, "--nt-picture"), "var(--n133-page-picture, none)");
  assert.equal(prop(light, "--nt-picture-tall"), "var(--n133-page-picture-tall, var(--nt-picture))");
  assert.equal(prop(light, "--nt-dim"), "var(--n133-page-dim, none)");
  // The page's layers: the dim, the picture and the ground, on the html and on the fixed layer behind a long page.
  const bodyBefore = rules.filter((r) => r.selector === "body::before");
  assert.ok(bodyBefore.length >= 2 && bodyBefore.every((r) => /var\(--nt-bg\)\s*$/.test(prop(r, "background") ?? "")), "the ground is the last layer");
  assert.match(prop(rules.find((r) => r.selector === "html"), "background") ?? "", /var\(--nt-bg\)/);
});

test("the sign-in sheet's QR code: a size of its own (--n133-qr-size, the weight of one class), and qrSvg's code in whole CSS pixels a module", () => {
  const rules = cssRules(readFileSync(new URL("../src/player-signin/panel/style.css", import.meta.url), "utf8"));
  const base = rules.find((r) => r.at === "" && r.selector === ".n133-signin :where(.n133s-qr svg, .n133s-qr canvas, .n133s-qr img)");
  assert.equal(prop(base, "width"), "var(--n133-qr-size, min(336px, 100%))");
  assert.equal(prop(base, "shape-rendering"), "crispEdges");
  const snap = rules.find((r) => r.at === "@supports (width: round(down, 10px, 1px))" && r.selector === ".n133-signin :where(.n133s-qr svg.n133s-qr-code)");
  assert.match(prop(snap, "width") ?? "", /^calc\(var\(--n133-qr-modules\) \* min\(round\(nearest, var\(--n133-qr-size, 336px\) \/ var\(--n133-qr-modules\), 1px\), round\(down, 100% \/ var\(--n133-qr-modules\), 1px\)\)\)$/);
});

// 0.20.1: the closed sign-in sheet covered a game that has no [hidden] rule of its own. mount.ts hides the sheet's own box (wrap.hidden), and the
// sheet's rule gives that box a display, which beats the browser's rule for [hidden].
test("the sign-in sheet: closed, its own box does not show, and neither does a hidden part in it", () => {
  const rules = cssRules(readFileSync(new URL("../src/player-signin/panel/style.css", import.meta.url), "utf8"));
  assert.equal(prop(rules.find((r) => r.at === "" && r.selector === ".n133-signin.n133s-sheet"), "display"), "flex", "the open sheet");
  const off = rules.find((r) => r.at === "" && r.selector.split(/,\s*/).includes(".n133-signin[hidden]"));
  assert.equal(prop(off, "display"), "none !important", "the closed sheet's own box");
  assert.ok(off!.selector.split(/,\s*/).includes(".n133-signin [hidden]"), "a part in it");
});

test("the admin root keeps out of a phone's notch and home bar (every game's admin page has viewport-fit=cover)", () => {
  const root = ADMIN.find((r) => r.at === "" && r.selector === ".n133-admin" && prop(r, "container") !== null);
  const pad = prop(root, "padding") ?? "";
  for (const side of ["top", "right", "bottom", "left"]) assert.ok(pad.includes(`env(safe-area-inset-${side})`), `the root's padding keeps the ${side} safe area`);
  const phone = ADMIN.find((r) => r.at === "@media (max-width: 599px)" && /\.n133-admin\[data-theme\]/.test(r.selector));
  assert.equal(prop(phone, "padding-top"), "max(12px, env(safe-area-inset-top))");
});
