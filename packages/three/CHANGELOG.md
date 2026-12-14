# Changelog

## 0.1.1

- New: the package has an `AGENTS.md`, the short rules for an AI coding agent that uses it. An agent
  that works in your project reads `node_modules/@nano133/three/AGENTS.md`; it names `ai/SPEC.md`,
  which the package already had. No code changed.

## 0.1.0

- First version: `defineRules`, `play`, `startRound`, `checkRound`, `payPrize`,
  `memoryStore` and `firestoreStore`.
- Pure, versioned rules and bounded input replay. The server stores each
  round's seed, start time and trusted player address.
- Pay-once prizes with saved signed blocks, daily limits and one active send
  per wallet. Retries publish the saved block without signing again.
- Coin Run rules and examples for Three.js and a server. No runtime dependencies.
- The save of a signed block is tried up to 3 times. Those tries do not sign again.
- `retryActivePrize(store, sender)` republishes the saved block in the wallet slot and does not sign.
- A `done()` result must not hold arrays inside arrays. Firestore refuses them.
- A save whose answer is lost after the commit is tried again. It does not sign again, and an empty wallet releases each count once.
- `retryActivePrize` returns `signing` and the round id when the slot has no saved block. An operator must look at that round.
- A failed save waits 200 ms, then 1 second, before the next try.
