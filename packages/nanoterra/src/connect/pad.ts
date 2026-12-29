// The one inline script of the Sign in from Nanoterra pages (./screens.ts). Those pages load no app bundle, so the kit's input layer
// ("@nano133/nanoterra/input") does not run there, and a game controller could not focus or press Continue, Switch or Play as a guest.
// `CONNECT_CSP` allows ONLY this exact text by its SHA-256 hash (`CONNECT_PAD_HASH`) and no other script: it takes no value from a request.
//
// Because it can press a sign-in button, it guards against accidental submits:
// - when a standard controller is connected while the page is visible and focused, it focuses the primary button (`button.primary`, `[autofocus]`,
//   or the first button/link) and sets `data-n133-input="pad"` so the focus ring shows immediately;
// - A (South, button 0) clicks ONLY after A has been observed UP on every connected standard controller, and never while a direction is held on
//   that controller. Any newly seen controller (its `index` was not on the previous frame) disarms A again, so a button held from Nanoterra or a
//   waking press on WebKit/Safari only shows the focus ring and never submits;
// - D-pad and left stick track rest per controller (`rested[p.index]`), so stick drift on a second controller cannot move focus, steal focus or
//   block A on the first;
// - a hidden tab, unfocused window or frame pause (`> 250 ms`) clears armed/rested/shown state so returning to the tab stays safe and restores focus;
// - any `<form>` submission (via controller, mouse, touch or keyboard) locks further controller clicks and iPad Chrome focus nudges permanently
//   (`later = Infinity`, stopping the loop) so a slow line cannot double-submit or abort a one-time token; a link waits 3 seconds;
// - in Chrome on iPad/iPhone (`CriOS/`), an unfocused visible tab recovers WebView focus via a 500 ms same-document `#_pad...` fragment replace
//   (no reload, no history entry, `popstate`/`hashchange` eaten in capture phase, restored on click/submit or after 500 ms), as in `input/chromeFocus.ts`.
//
// Written as single-line strings joined with `\n` so CRLF checkouts on Windows never change the script's bytes or its SHA-256 hash.

/** The fixed inline controller script of the `/connect` screens. A custom `screens.render` may include `<script>${CONNECT_PAD_SCRIPT}</script>` under `CONNECT_CSP`. */
export const CONNECT_PAD_SCRIPT = [
  "(() => {",
  "  let later = 0, undo = () => {};",
  '  document.addEventListener("submit", (e) => {',
  "    if (!e.defaultPrevented) ((later = Infinity), undo());",
  "  });",
  '  if (/CriOS\\//.test(navigator.userAgent || "") && top === window && location && history) {',
  "    let t = 0;",
  "    const ask = () => {",
  "      undo();",
  "      if (later === Infinity || document.hidden || document.hasFocus()) return;",
  "      let u = location.href;",
  "      const m = /#_pad([0-9a-z]+)$/.exec(u);",
  "      if (m) {",
  "        if (Date.now() - parseInt(m[1], 36) < 1000) return;",
  '        u = u.replace(/#_pad([0-9a-z]+)$/, "");',
  "      }",
  "      const st = history.state;",
  '      const mk = u.split("#")[0] + "#_pad" + Date.now().toString(36);',
  "      const eat = (e) => e.stopImmediatePropagation();",
  '      const ev = ["popstate", "hashchange"];',
  "      let w = 0;",
  "      for (const k of ev) addEventListener(k, eat, { capture: true, once: true });",
  "      const end = () => {",
  "        undo = () => {};",
  "        clearTimeout(w);",
  "        for (const k of ev) removeEventListener(k, eat, true);",
  '        removeEventListener("click", end, true);',
  '        if (location.href === mk) try { history.replaceState(st, "", u); } catch {}',
  "      };",
  "      undo = end;",
  '      addEventListener("click", end, true);',
  "      try { location.replace(mk); } catch { end(); return; }",
  "      w = setTimeout(end, 500);",
  "    };",
  "    const go = () => {",
  "      clearTimeout(t);",
  "      if (later !== Infinity && !document.hidden) t = setTimeout(ask, 300);",
  "    };",
  '    document.addEventListener("visibilitychange", go);',
  "    go();",
  "  }",
  "  let armedA = false, rested = [], shown = false, seen = -1;",
  '  document.addEventListener("visibilitychange", () => {',
  "    if (document.hidden) ((armedA = false), (rested = []), (shown = false));",
  "  });",
  "  const read = () => {",
  "    try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []); } catch { return []; }",
  "  };",
  "  const tick = (now) => {",
  "    if (later === Infinity) return;",
  "    requestAnimationFrame(tick);",
  "    const away = seen < 0 || now - seen > 250;",
  "    seen = now;",
  '    const pads = read().filter((p) => p && p.connected !== false && p.mapping === "standard");',
  '    if (away || !pads.length || document.visibilityState !== "visible" || !document.hasFocus()) return void ((armedA = false), (rested = []), (shown = false));',
  "    const before = rested;",
  "    rested = [];",
  "    let a = false, plainA = false, move = 0;",
  "    for (const p of pads) {",
  "      const down = (i) => !!(p.buttons && p.buttons[i] && p.buttons[i].pressed);",
  "      const x = (p.axes && p.axes[0]) || 0, y = (p.axes && p.axes[1]) || 0;",
  "      const step = down(12) || down(14) || y < -0.5 || x < -0.5 ? -1 : down(13) || down(15) || y > 0.5 || x > 0.5 ? 1 : 0;",
  "      if (before[p.index] === undefined) armedA = false;",
  "      if (down(0)) a = true;",
  "      if (down(0) && !step) plainA = true;",
  "      if (step && before[p.index]) move = step;",
  "      rested[p.index] = !step && (!!before[p.index] || (Math.abs(x) < 0.4 && Math.abs(y) < 0.4));",
  "    }",
  "    const newA = plainA && armedA;",
  "    armedA = !a;",
  '    const keys = Array.from(document.querySelectorAll("button:not(:disabled), a[href]"));',
  "    if (!keys.length) return;",
  "    const at = keys.indexOf(document.activeElement);",
  '    const pick = () => keys.find((k) => k.matches("button.primary")) || keys.find((k) => k.hasAttribute("autofocus")) || keys[0];',
  "    const show = (key) => {",
  "      shown = true;",
  '      document.documentElement.setAttribute("data-n133-input", "pad");',
  "      if (key) {",
  "        key.focus({ preventScroll: true, focusVisible: true });",
  '        if (key.scrollIntoView) key.scrollIntoView({ block: "nearest", inline: "nearest" });',
  "      }",
  "    };",
  "    if (!shown) return show(keys[at] || pick());",
  "    if (!a && !move) return;",
  "    if (at < 0) return show(pick());",
  "    if (now < later) return;",
  "    if (move) return void show(keys[Math.max(0, Math.min(keys.length - 1, at + move))]);",
  "    if (!newA) return;",
  "    later = keys[at].form ? Infinity : now + 3000;",
  "    keys[at].click();",
  "  };",
  "  requestAnimationFrame(tick);",
  "})();",
].join("\n");

/** The CSP hash source of `CONNECT_PAD_SCRIPT` (precomputed so this module imports no Node crypto and runs in Workers). Verified by `test/connect.test.ts`. */
export const CONNECT_PAD_HASH = "'sha256-6RsCUss94PGB/hssWrYLp0j9B+nftKliPm2cgeZkFgs='";
