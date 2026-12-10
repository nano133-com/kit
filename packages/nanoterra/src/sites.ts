// Nanoterra's site, and the one list of the sites that a game may name: the sign-in (./connect), the press of Maintenance (./maintenance), the friends
// window (./friends/panel) and the ticket (./ticket) all read it. It imports nothing.
//
// Nanoterra has its own site since 2026-12, https://nanoterra.party. It was on https://nano133.com before, and a game may still name that one in its
// setting, to go back to it without a new version. A game trades with ONE site at a time, never with both: the site it names, or the default.
// DO NOT add another site here: whoever answers on it can say who a player is.

/** Nanoterra's site: the default. */
export const NANOTERRA_SITE = "https://nanoterra.party";
/** Nanoterra's site before 2026-12. A game gets it only when it names it. */
export const NANOTERRA_OLD_SITE = "https://nano133.com";

/** True for one of Nanoterra's own two sites, letter for letter: no other origin, no path, no http, no port, no "www". */
export const liveSite = (site: string | null | undefined): boolean => site === NANOTERRA_SITE || site === NANOTERRA_OLD_SITE;

/**
 * The site to trade with: the one a game names (nanoterra.party, or nano133.com from before), or (a test or a local dev server only) a stand-in on
 * this computer; nanoterra.party when the game names none. Null for anything else: not set up.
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
