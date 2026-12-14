# Changelog

## 0.4.2

- New: the package has an `AGENTS.md`, the short rules for an AI coding agent that uses it. An agent
  that works in your project reads `node_modules/@nano133/late-returns/AGENTS.md`; it names `ai/SPEC.md`,
  which the package already had. No code changed.

## 0.4.1

- Fix: when a recorded send's frontier had moved, `sendOnce` looked for an earlier
  run's send among the wallet's newest 50 blocks. A wallet that had made more than
  50 blocks since could miss that send and send again. It now asks the chain
  forward from the recorded block (`account_history` with `head`, `reverse` and
  `count: "2"`), so it does not matter how many blocks came after. When the node
  does not know the block ("not found") there is no successor; any other error
  leaves the return pending and sends nothing.
- `test/mockLedger.ts` answers `account_history` as a node does: the newest blocks
  first, `count`, `head` ("Block not found" when the chain does not hold it) and
  `reverse`.

## 0.4.0

- `addresses` and `signerFor(address)`: scan more receiving addresses than the
  signer's own (for example one derived address per checkout), each received and
  returned by its own signer. Without them nothing changes. The limits
  (`perRun`, `perDay`, `perSenderPerDay`) count across all addresses together.
  The wallet's own address is scanned first; a failing extra address is skipped
  for that run; every listed address counts as a `never` sender.
- `isClaimable` also receives `to`, the address that got the payment.
- README and SPEC: with `@nano133/checkout` 0.3.0, `derivedReturns()` feeds
  `addresses`, `signerFor` and `isClaimable` for derived checkout addresses.

## 0.3.0

- `perSenderPerDay` (off by default): at most that many returns per sender per
  UTC day. Later payments from that sender that day are recorded as "kept"
  (reason "limit"), marked used, and never sent; they don't count toward
  `perDay`. For a site that doesn't want a flood of payments from one address
  to cost it a return each.
- `releaseKept({ rpc, store }, hash, by)`: sends a kept payment back after all
  (once, with the next run). The sender is read again from your node.
- `ReturnStore`: `record()` takes an optional `SenderLimit`, a store says
  `senderLimit: true` and has `release()`. `memoryStore` and `firestoreStore`
  have both; a store of your own without them works as before, unless you turn
  `perSenderPerDay` on (then the run stops with a clear error).
- `firestoreStore`: a sender's daily counter is `sender-<day>-<hash>` in `days`
  (or `meta`): no address in it, and a `deleteAt` for a TTL policy.

## 0.2.0

- `firestoreStore`: `mark` names every collection that gets a return's "used"
  mark (default: the first `used` collection), and `days` puts the daily
  counters in their own collection (default: `meta`).

## 0.1.0

- First version: `runLateReturns`, `findLateReturns`, `settleReturns`,
  `sendOnce`, `memoryStore`, `firestoreStore`.
