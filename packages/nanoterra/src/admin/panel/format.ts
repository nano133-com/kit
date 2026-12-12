// How the admin writes amounts and times (the design's decision D4 and its vocabulary). Every XNO amount on a screen shows 4 decimals ("0.0580 XNO",
// "9.7252 XNO") so the columns line up; the money in dollars follows it as "≈ $10.31". The 4 decimals are for display only: a copy box shows and copies
// the exact amount (exactXno), never a rounded one. Dates are en-US, in the browser's own time zone: "Today, 2:40 PM", "Yesterday, 12:02 PM", "Dec 9",
// "Nov 23, 2026".
//
// 1 XNO is 10^30 raw, more than a JavaScript number holds exactly, so an amount stays a decimal string and is rounded with string and BigInt arithmetic:
// no float ever touches it.

import { isRawText, xnoText } from "../amount.js";

const DECIMAL = /^(\d+)(?:\.(\d*))?$/;

/** `text` (digits, an optional point and digits) rounded half up to `places` decimals, with exactly that many; null for anything else. */
function roundDecimal(text: string, places: number): string | null {
  const m = DECIMAL.exec(text.trim());
  if (!m) return null;
  const frac = (m[2] ?? "").padEnd(places + 1, "0");
  let n = BigInt(m[1] + frac.slice(0, places));
  if (frac.charCodeAt(places) >= 53 /* "5" */) n += 1n;
  const digits = n.toString().padStart(places + 1, "0");
  return places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;
}

/** An XNO amount for display, with 4 decimals: "0.058" gives "0.0580", "9.725183" gives "9.7252" (half up). Text that is not an amount comes back as it is. */
export const xno = (amount: string): string => roundDecimal(amount, 4) ?? amount;

/**
 * An exact XNO amount as a copy box shows it: every digit the summary gives, padded to 4 decimals so it lines up with the rest ("0.5" reads "0.5000", the
 * same amount). Never rounded: an amount with more decimals comes back whole. Text that is not an amount comes back as it is.
 */
export const padXno = (amount: string): string => (/^\d+(\.\d{0,4})?$/.test(amount) ? xno(amount) : amount);

/** A raw amount (whole raw units, 10^30 to the XNO) for display, with 4 decimals. Throws as exactXno does. */
export const rawXno = (raw: string): string => xno(exactXno(raw));

/**
 * A raw amount as the exact XNO, every significant digit kept ("0.241400000000000000000000000001"): what a copy box shows and copies. Throws a RangeError on
 * text that is not a raw amount (1 to 39 digits, nothing else). BigInt alone would read "", "0x10", " 7 " and "-5" as numbers, and a copy box would then
 * give the owner a wrong amount to send with no error.
 */
export function exactXno(raw: string): string {
  if (!isRawText(raw)) throw new RangeError(`Not a raw amount: ${JSON.stringify(raw)}`);
  return xnoText(raw);
}

/**
 * Dollars as the panel writes them: "$10.31", "$0.25", "$2.00", "$0.005" (at least 2 decimals, at most 4, as an order keeps them). A string (the summary's
 * `usd`) is rounded as text; text that is not an amount comes back after the "$" as it is.
 */
export function usd(amount: string | number): string {
  const text = typeof amount === "number" ? (Number.isFinite(amount) && amount >= 0 ? amount.toFixed(4) : "") : amount;
  const four = roundDecimal(text, 4);
  return `$${four === null ? String(amount) : four.replace(/(\.\d\d\d*?)0+$/, "$1")}`;
}

/** The time zone and the "now" that dates are read against. Default: the browser's own zone, and now. A test gives both. */
export type Clock = { now?: number; timeZone?: string };

/** Intl puts a narrow or no-break space before "PM" in some engines: the panel writes a plain one, as the mocks do. */
const plain = (s: string) => s.replace(/[  ]/g, " ");
/** "2026-12-11": the day of `ms` in the clock's zone, to compare days. */
const ymd = (ms: number, c: Clock) => new Date(ms).toLocaleDateString("en-CA", { timeZone: c.timeZone });

/** "2:40 PM". */
export const time = (ms: number, c: Clock = {}): string => plain(new Date(ms).toLocaleTimeString("en-US", { timeZone: c.timeZone, hour: "numeric", minute: "2-digit" }));

/** The calendar day before "2026-12-11" ("2026-12-10"), by the calendar: 24 hours back is two days back after a 23-hour day (spring's daylight saving). */
function dayBefore(d: string): string {
  const [y, m, n] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, n - 1)).toISOString().slice(0, 10);
}

/** "Today", "Yesterday", "Dec 9"; a day of another year has its year: "Dec 9, 2025". */
export function day(ms: number, c: Clock = {}): string {
  const now = c.now ?? Date.now();
  const d = ymd(ms, c);
  const today = ymd(now, c);
  if (d === today) return "Today";
  if (d === dayBefore(today)) return "Yesterday";
  const year = d.slice(0, 4) !== today.slice(0, 4);
  return plain(new Date(ms).toLocaleDateString("en-US", { timeZone: c.timeZone, month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) }));
}

/** "Today, 2:40 PM", "Yesterday, 12:02 PM", "Dec 9, 3:15 PM". `mid`: the words sit inside a sentence ("Paid yesterday, 12:02 PM"), so "today" and
 *  "yesterday" are written small. */
export function dayTime(ms: number, c: Clock & { mid?: boolean } = {}): string {
  const d = day(ms, c);
  return `${c.mid && (d === "Today" || d === "Yesterday") ? d.toLowerCase() : d}, ${time(ms, c)}`;
}

/** "Nov 23, 2026": a date with its year (a passkey's "Added Nov 23, 2026"). */
export const date = (ms: number, c: Clock = {}): string => plain(new Date(ms).toLocaleDateString("en-US", { timeZone: c.timeZone, month: "short", day: "numeric", year: "numeric" }));

/** "just now", "5 min ago", "3 h ago", then the day ("Yesterday", "Dec 9"). A time in the future reads "just now". */
export function timeAgo(ms: number, c: Clock = {}): string {
  const m = Math.max(0, Math.round(((c.now ?? Date.now()) - ms) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const hours = Math.round(m / 60);
  return hours < 24 ? `${hours} h ago` : day(ms, c);
}
