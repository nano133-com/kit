// How the admin writes amounts and times (src/admin/panel/format.ts): every XNO amount with 4 decimals, rounded as text (decision D4), the dollars as an
// order keeps them, and en-US dates as the design's mocks print them. The mocks' clock: 2026-12-11 15:00 in America/Chicago.
import assert from "node:assert/strict";
import { test } from "node:test";
import { date, day, dayTime, exactXno, padXno, rawXno, time, timeAgo, usd, xno } from "../src/admin/panel/format.js";
import { xnoText } from "../src/admin/amount.js";

const NOW = Date.UTC(2026, 11, 11, 21, 0); // 15:00 in Chicago
const AT = { now: NOW, timeZone: "America/Chicago" };
/** A moment in Chicago (December: UTC-6). */
const chicago = (y: number, mo: number, d: number, h: number, mi: number) => Date.UTC(y, mo - 1, d, h + 6, mi);

test("xno: 4 decimals, padded or rounded half up as text", () => {
  assert.equal(xno("0.058"), "0.0580");
  assert.equal(xno("0.5"), "0.5000");
  assert.equal(xno("9.7252"), "9.7252");
  assert.equal(xno("9.725183"), "9.7252");
  assert.equal(xno("9.72515"), "9.7252", "a 5 in the fifth place rounds up");
  assert.equal(xno("9.72514999"), "9.7251");
  assert.equal(xno("0.99995"), "1.0000", "the carry reaches the whole part");
  assert.equal(xno("999.99999"), "1000.0000");
  assert.equal(xno("0"), "0.0000");
  assert.equal(xno("12"), "12.0000");
  assert.equal(xno("007.1"), "7.1000");
  assert.equal(xno(" 0.2414 "), "0.2414");
});

test("xno: no float error on amounts a number cannot hold, and anything that is not an amount comes back as it is", () => {
  // 0.1 + 0.2 territory, and the 30 decimals of a raw amount: string arithmetic only.
  assert.equal(xno("0.30000000000000004"), "0.3000");
  assert.equal(xno("123456789012345678901234.000049999999999999999999999999"), "123456789012345678901234.0000");
  assert.equal(xno("1.000050000000000000000000000001"), "1.0001");
  for (const bad of ["", "abc", "-1", "1e3", "0.1.2", "NaN"]) assert.equal(xno(bad), bad, JSON.stringify(bad));
});

test("rawXno and exactXno: a raw amount for display, and the exact amount a copy box shows and copies", () => {
  const raw = "241400000000000000000000000001"; // 0.241400000000000000000000000001 XNO
  assert.equal(exactXno(raw), "0.241400000000000000000000000001");
  assert.equal(exactXno(raw), xnoText(raw));
  assert.equal(rawXno(raw), "0.2414");
  assert.equal(rawXno((2n * 10n ** 29n).toString()), "0.2000");
  assert.equal(rawXno("0"), "0.0000");
  assert.throws(() => exactXno("0.5"));
  // Only a raw amount (1 to 39 digits) reads. BigInt would take each of these as a number and give a wrong amount to send, with no error.
  for (const odd of ["", "0x10", "-5", " 7 ", "+5", "1e3", "abc", "1".repeat(40), "0b1", "7\n"]) {
    assert.throws(() => exactXno(odd), RangeError, JSON.stringify(odd));
    assert.throws(() => rawXno(odd), RangeError, JSON.stringify(odd));
  }
  assert.equal(exactXno("1".repeat(39)), "111111111.111111111111111111111111111111");
});

test("padXno: an exact amount padded to 4 decimals, never rounded; more decimals stay whole", () => {
  assert.equal(padXno("0.5"), "0.5000");
  assert.equal(padXno("2"), "2.0000");
  assert.equal(padXno("0.0580"), "0.0580");
  assert.equal(padXno("0.24145"), "0.24145", "never rounded");
  assert.equal(padXno("0.241400000000000000000000000001"), "0.241400000000000000000000000001");
  assert.equal(padXno("soon"), "soon");
});

test("usd: at least 2 decimals and at most 4, as an order keeps them", () => {
  assert.equal(usd("10.31"), "$10.31");
  assert.equal(usd("2"), "$2.00");
  assert.equal(usd("0.25"), "$0.25");
  assert.equal(usd("0.005"), "$0.005");
  assert.equal(usd("0.0125"), "$0.0125");
  assert.equal(usd("0.00125"), "$0.0013");
  assert.equal(usd(1.5), "$1.50");
  assert.equal(usd(0.1 + 0.2), "$0.30");
  assert.equal(usd("n/a"), "$n/a");
});

test("dates: Today, Yesterday, a short day, and its year when it is another year", () => {
  assert.equal(day(chicago(2026, 12, 11, 14, 40), AT), "Today");
  assert.equal(day(chicago(2026, 12, 11, 0, 5), AT), "Today");
  assert.equal(day(chicago(2026, 12, 10, 23, 59), AT), "Yesterday");
  assert.equal(day(chicago(2026, 12, 9, 12, 0), AT), "Dec 9");
  assert.equal(day(chicago(2026, 11, 20, 9, 0), AT), "Nov 20");
  assert.equal(day(chicago(2025, 12, 9, 12, 0), AT), "Dec 9, 2025");
  // 8:00 on Dec 11 in Chicago is 23:00 on Dec 11 in Tokyo, where it is already Dec 12 at the clock's now: the day is the clock's zone's.
  assert.equal(day(chicago(2026, 12, 11, 8, 0), AT), "Today");
  assert.equal(day(chicago(2026, 12, 11, 8, 0), { now: NOW, timeZone: "Asia/Tokyo" }), "Yesterday");
  // A new month and a new year: the day before by the calendar.
  const newYear = { now: Date.UTC(2027, 0, 1, 18, 0), timeZone: "America/Chicago" };
  assert.equal(day(Date.UTC(2026, 11, 31, 18, 0), newYear), "Yesterday");
  assert.equal(day(Date.UTC(2026, 11, 30, 18, 0), newYear), "Dec 30, 2026");
  assert.equal(day(Date.UTC(2027, 2, 1, 18, 0) - 86_400_000, { now: Date.UTC(2027, 2, 1, 18, 0), timeZone: "UTC" }), "Yesterday");
});

test("dates: Yesterday is the calendar day before, also in the first hour after spring's daylight-saving change", () => {
  // New York sprang forward on 2026-03-08 (a 23-hour day). At 12:30 AM on Mar 9, 24 hours back is 11:30 PM on Mar 7.
  const NY = { now: Date.UTC(2026, 2, 9, 4, 30), timeZone: "America/New_York" }; // 12:30 AM EDT on Mar 9
  const sale = Date.UTC(2026, 2, 9, 0, 0); // 8:00 PM EDT on Mar 8
  assert.equal(day(sale, NY), "Yesterday");
  assert.equal(dayTime(sale, NY), "Yesterday, 8:00 PM");
  assert.equal(day(Date.UTC(2026, 2, 8, 4, 0), NY), "Mar 7"); // 11:00 PM EST on Mar 7
  // And after autumn's 25-hour day (Nov 1): 11:30 PM on Nov 2 still reads Nov 1 as Yesterday.
  const fall = { now: Date.UTC(2026, 10, 3, 4, 30), timeZone: "America/New_York" }; // 11:30 PM EST on Nov 2
  assert.equal(day(Date.UTC(2026, 10, 1, 5, 30), fall), "Yesterday"); // 1:30 AM EDT on Nov 1, before the clocks went back
  assert.equal(day(Date.UTC(2026, 10, 2, 4, 0), fall), "Yesterday"); // 11:00 PM EST on Nov 1
});

test("dates: the times the mocks print", () => {
  assert.equal(time(chicago(2026, 12, 11, 14, 20), AT), "2:20 PM");
  assert.equal(time(chicago(2026, 12, 11, 0, 5), AT), "12:05 AM");
  assert.equal(dayTime(chicago(2026, 12, 11, 14, 40), AT), "Today, 2:40 PM");
  assert.equal(dayTime(chicago(2026, 12, 10, 12, 2), AT), "Yesterday, 12:02 PM");
  assert.equal(dayTime(chicago(2026, 12, 9, 15, 15), AT), "Dec 9, 3:15 PM");
  assert.equal(`Paid ${dayTime(chicago(2026, 12, 10, 12, 2), { ...AT, mid: true })}`, "Paid yesterday, 12:02 PM");
  assert.equal(dayTime(chicago(2026, 12, 9, 15, 15), { ...AT, mid: true }), "Dec 9, 3:15 PM");
  assert.equal(date(chicago(2026, 11, 23, 10, 0), AT), "Nov 23, 2026");
  assert.ok(!/[  ]/.test(time(NOW, AT)), "a plain space before PM, whatever the engine writes");
});

test("timeAgo: minutes, then hours, then the day", () => {
  assert.equal(timeAgo(NOW + 60_000, AT), "just now");
  assert.equal(timeAgo(NOW - 20_000, AT), "just now");
  assert.equal(timeAgo(NOW - 5 * 60_000, AT), "5 min ago");
  assert.equal(timeAgo(NOW - 3 * 3_600_000, AT), "3 h ago");
  assert.equal(timeAgo(NOW - 2 * 86_400_000, AT), "Dec 9");
  assert.equal(timeAgo(NOW - 23 * 3_600_000, AT), "23 h ago");
});
