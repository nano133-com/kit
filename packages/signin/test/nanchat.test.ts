import assert from "node:assert/strict";
import { test } from "node:test";
import { answerNanchat, checkNanchat, NANCHAT_PREFIX, nanchatKey, nanchatLink, nanchatMessage, nanchatNonce, nanchatReply, startNanchat, type NanchatOptions } from "../src/nanchat.js";
import { WalletRefused } from "../src/requests.js";
import { SigninError } from "../src/signature.js";
import { memoryRequests } from "../src/memory.js";
import { account, signText } from "./keys.js";

// NanChat signs nobody in. These pin it: whatever a site still calls, no request is made and no answer signs anybody in.

const me = account("nanchat me");
const nonce = "0123456789abcdef0123456789abcdef";
const text = `Login to example.com nonce: ${nonce}`;
const starter = "c".repeat(64);
const setup = (): NanchatOptions => ({ host: "example.com", store: memoryRequests(), now: () => 1_790_000_000_000 });
/** The request of an older version, still waiting in the store. */
async function waiting(o: NanchatOptions) {
  await o.store.create(nanchatKey(nonce), { id: "AbCdEfGhIjKlMnOpQrStUvWx", starter, status: "waiting", expiresAt: 1_790_000_300_000 });
}
const good = { account: me.address, signature: signText(me.privateKey, NANCHAT_PREFIX + text), message: NANCHAT_PREFIX + text };

test("a start is refused: no request, no link", async () => {
  const o = setup();
  await assert.rejects(startNanchat(o, { starter, answerUrl: "https://example.com/signin/nanchat" }), (e) => e instanceof SigninError && e.status === 410);
  assert.throws(() => nanchatMessage("example.com", nonce));
  assert.throws(() => nanchatLink(text, "https://example.com/signin/nanchat"));
  assert.equal(nanchatNonce("example.com", text), null);
});

test("a right signature for a waiting request signs nobody in, and the request stays unsigned", async () => {
  const o = setup();
  await waiting(o);
  await assert.rejects(answerNanchat(o, good), (e) => e instanceof WalletRefused && /turned off/.test(e.message));
  assert.equal((await o.store.get(nanchatKey(nonce)))?.status, "waiting");
});

test("a request that an older version signed is not delivered", async () => {
  const o = setup();
  await waiting(o);
  assert.equal(await o.store.finish(nanchatKey(nonce), me.address), true);
  assert.deepEqual(await checkNanchat(o, "AbCdEfGhIjKlMnOpQrStUvWx", starter), { status: "expired" });
});

test("the reply is always a refusal", () => {
  assert.equal(nanchatReply("example.com").ok, false);
  assert.match(nanchatReply("example.com").error, /^NOT signed in: /);
  assert.deepEqual(nanchatReply("example.com", "no.").error, "NOT signed in: no.");
});
