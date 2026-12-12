// The admin panel in a fake DOM (happy-dom), against the REAL handler and the memory store: the page every panel test mounts. Each test file of the panel
// (the shell's, and each tab's: admin-home, admin-gate, ...) imports this one, so a tab's tests never need another tab's file. The shell step owns this
// file: a tab that needs more of it asks for it.
//
// Importing it puts happy-dom's window on globalThis first, then loads the panel (the panel reads `document` when it draws).
//
// A trap: never give a happy-dom node to assert.equal, assert.strictEqual or assert.deepEqual (`assert.equal(document.activeElement, key)`). When the
// check fails, node:test prints the node, and the print walks the whole fake page and never ends: the file hangs with no output. Compare nodes as a
// boolean (`assert.ok(isSame(document.activeElement, key))`), or compare their words or ids.
import { Window } from "happy-dom";
import { SETTING_KEYS, createAdminHandler, createMemoryStore, type AdminHandler, type AdminSession } from "../src/admin/index.js";
import type { Look } from "../src/looks/index.js";
import type { MountOptions } from "../src/admin/panel/index.js";

export const OWNER = `nano_1${"a".repeat(59)}`;
export const OTHER = `nano_3${"b".repeat(59)}`;
export const ORIGIN = "https://game.example";
export const NOW = Date.now();
export const RAW_02 = (2n * 10n ** 29n).toString(); // 0.2 XNO
export const LOOKS: Look[] = [
  { id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } },
  { id: "mint-cap", name: "Mint Cap", priceUsd: 0.25, change: { body: "#3ddc97", hat: "cap", hatColor: "#1c6e4f" } },
];
export const KINDS: Record<string, AdminSession> = {
  owner: { address: OWNER, createdAt: NOW - 1000, via: "wallet" },
  nanoterra_login: { address: OWNER, createdAt: NOW - 1000, via: "nanoterra" },
  other_wallet: { address: OTHER, createdAt: NOW - 1000, via: "wallet" },
};
export const TAB_IDS = ["overview", "cosmetics", "orders", "players", "settings"];

export const win = new Window({ url: ORIGIN });
Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event, localStorage: win.localStorage });
export const panel = await import("../src/admin/panel/index.js");

export type Over = {
  /** Who is signed in: a key of KINDS, or null for nobody (the gate). Default: the owner. */
  kind?: string | null;
  owner?: string | null;
  testMode?: boolean;
  /** The game's maintenance option: its teller's answer each time, or "none" (a game with the switch and no teller). Without it: no maintenance switch. */
  tell?: "none" | (() => { ok: true } | { ok: false; error: string });
  /** Maintenance already on when the page opens (a press a minute ago): "told" (Nanoterra took it) or "not-told". Needs `tell`. */
  maintenance?: "told" | "not-told";
  options?: Partial<MountOptions>;
  /** The game's store. Default: one paid order of Mint Cap by OTHER, who owns it. */
  store?: ReturnType<typeof createMemoryStore>;
  /** The game's looks.json (the mount option and the handler's look names). Default: LOOKS. */
  looks?: Look[];
  /** The game's plays.json, given to the handler and to mountAdmin. Default: none. */
  plays?: unknown;
  /** Replaces the game's server: each call gets this answer (a status the real handler does not give, or no answer at all). */
  answer?: (path: string) => Response | Promise<Response>;
};

/** Mounts the panel on a new element of the page, with one paid order of Mint Cap by OTHER. */
export function setup(over: Over = {}) {
  const looks = over.looks ?? LOOKS;
  const store =
    over.store ??
    createMemoryStore({
      orders: [{ id: "o1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: "H1" }],
      owned: [{ player: OTHER, lookId: "mint-cap", at: NOW - 40 }],
    });
  if (over.maintenance) {
    const at = NOW - 60_000;
    store.rows.set(SETTING_KEYS.maintenance, "on");
    store.rows.set(SETTING_KEYS.maintenanceAt, String(at));
    if (over.maintenance === "told") store.rows.set(SETTING_KEYS.maintenanceToldAt, String(at));
  }
  let kind: string | null = over.kind === undefined ? "owner" : over.kind;
  const told: boolean[] = [];
  const handler: AdminHandler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: over.owner === undefined ? OWNER : over.owner,
    session: async () => (kind ? (KINDS[kind] ?? null) : null),
    now: () => NOW,
    limit: () => true,
    lookName: (id) => looks.find((l) => l.id === id)?.name,
    ...(over.plays === undefined ? {} : { plays: over.plays }),
    ...(over.testMode === undefined ? {} : { status: () => ({ address: OWNER, testMode: over.testMode!, warnings: [] }) }),
    ...(over.tell ? { maintenance: { tell: over.tell === "none" ? null : async ({ on }: { on: boolean }) => (told.push(on), (over.tell as () => { ok: true })()) } } : {}),
  });
  const calls: { method: string; path: string }[] = [];
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN);
    calls.push({ method: init?.method ?? "GET", path: url.pathname });
    if (over.answer) return over.answer(url.pathname);
    const headers = new Headers(init?.headers);
    if ((init?.method ?? "GET") === "POST") headers.set("Origin", ORIGIN);
    const res = await handler.handle(new Request(url, { method: init?.method ?? "GET", headers, body: init?.body as string | undefined }));
    return res ?? new Response("{}", { status: 404 });
  }) as typeof fetch;
  const root = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(root as unknown as Node);
  const signOuts: number[] = [];
  const signIns: { done: () => void; into: HTMLElement }[] = [];
  const options: MountOptions = {
    looks,
    ...(over.plays === undefined ? {} : { plays: over.plays }),
    fetch: send,
    signOut: async () => {
      signOuts.push(1);
      kind = null;
    },
    signIn: (into, done) => signIns.push({ into, done }),
    ...over.options,
  };
  const mounted = panel.mountAdmin(root, options);
  return { store, root, mounted, calls, signOuts, signIns, told, setKind: (k: string | null) => (kind = k), setAnswer: (a: Over["answer"]) => (over.answer = a) };
}

export const text = (el: Element | null) => el?.textContent ?? "";
export const tick = () => new Promise((r) => setTimeout(r, 10));
export const $ = (root: Element, sel: string) => root.querySelector(sel) as HTMLElement;
/** The first button whose words start with `words`. */
export const buttonWith = (root: Element, words: string) => [...root.querySelectorAll("button")].find((b) => text(b).trim().startsWith(words)) as HTMLButtonElement;
export const strip = (el: Element) => (el as HTMLElement).style.getPropertyValue("--bk-strip");
/** Whether two nodes are the same node, as a boolean: an assert that prints a happy-dom node never ends (see the trap at the top). */
export const isSame = (a: unknown, b: unknown) => a === b;
/** Whether an element is on the page and no element around it is hidden. */
export const shown = (el: Element | null) => {
  for (let e = el as HTMLElement | null; e; e = e.parentElement) if (e.hidden) return false;
  return el !== null;
};
export const key = (el: Element, k: string) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }) as unknown as Event);
export const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
