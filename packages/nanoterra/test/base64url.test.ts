// One text for one token: oneSpelling is true only for the text an encoder writes for some bytes. The ticket's and the pending sign-in's checks ask it
// about a signature before they decode it, because atob and Buffer decode other spellings to the same bytes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { oneSpelling } from "../src/base64url.js";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

test("oneSpelling: every text an encoder writes, for 1 to 70 bytes", () => {
  for (let n = 1; n <= 70; n++) {
    for (const fill of [0x00, 0xff, 0x5a, n]) assert.ok(oneSpelling(Buffer.alloc(n, fill).toString("base64url")), `${n} bytes of ${fill}`);
  }
});

test("oneSpelling: exactly one of the texts that decode to the same bytes", () => {
  for (const n of [1, 2, 3, 32, 64]) {
    const bytes = Buffer.from(Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255));
    const text = bytes.toString("base64url");
    const twins = [...ALPHABET].map((c) => text.slice(0, -1) + c).filter((t) => Buffer.from(t, "base64url").equals(bytes));
    // 3 bytes fill their 4 characters (1 text); 1 byte leaves 4 unused bits (16 texts decode alike); 2 bytes leave 2 (4 texts).
    assert.equal(twins.length, [1, 16, 4][n % 3], `${n} bytes`);
    assert.deepEqual(twins.filter(oneSpelling), [text], `${n} bytes`);
  }
});

test("oneSpelling: no padding, no other alphabet, no space, no impossible length, no other type", () => {
  const text = Buffer.alloc(32, 0xfb).toString("base64url");
  assert.ok(oneSpelling(text) && /[-_]/.test(text));
  for (const bad of [`${text}=`, `${text}==`, text.replace(/-/g, "+").replace(/_/g, "/"), `${text.slice(0, 5)} ${text.slice(5)}`, `${text}\n`, `${text}.`, "", "A", "AAAAA", "AB=="]) {
    assert.equal(oneSpelling(bad), false, JSON.stringify(bad));
  }
  for (const bad of [null, undefined, 5, {}, ["AAAA"]]) assert.equal(oneSpelling(bad as unknown as string), false);
});
