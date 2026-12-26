// Nanoterra's site, and the one place that says which site a game may name: the sign-in (./connect), the press of Maintenance (./maintenance), the
// friends window (./friends/panel) and the ticket (./ticket) all read it. It imports nothing.
//
// Nanoterra is https://nanoterra.party. Before 2026-12 it was on https://nano133.com. That site no longer answers Nanoterra's addresses, so a game
// that names it gets "not set up" (since 0.38.0).
// DO NOT add another site here: whoever answers on it can say who a player is.

/** Nanoterra's site: the default, and the one live site. */
export const NANOTERRA_SITE = "https://nanoterra.party";

/** True for Nanoterra's own site, letter for letter: no other origin, no path, no http, no port, no "www". */
export const liveSite = (site: string | null | undefined): boolean => site === NANOTERRA_SITE;

/**
 * The site to trade with: nanoterra.party when the game names none or names it, or (a test or a local dev server only) a stand-in on this computer.
 * Null for anything else: not set up.
 */
export function siteOf(site: string | undefined): string | null {
  if (site === undefined) return NANOTERRA_SITE;
  if (liveSite(site)) return site;
  try {
    const u = new URL(site);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
    return (u.protocol === "http:" || u.protocol === "https:") && local && u.origin === site.replace(/\/+$/, "") ? u.origin : null;
  } catch {
    return null;
  }
}
