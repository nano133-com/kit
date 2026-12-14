# AGENTS.md

Instructions for AI coding agents (Codex, Gemini, Claude Code and others) that use
`@nano133/late-returns` in a website. This file is in the npm package
(`node_modules/@nano133/late-returns/AGENTS.md`). Its paths start at the package's folder.

<!-- Made by scripts/agents-md.mjs from the root AGENTS.md of nano133-com/kit. Edit that file, not this one. -->

## Late Payment Return (`@nano133/late-returns`)

Use it when a site that takes Nano (XNO) needs payments that no checkout
claimed to go back to their sender. Follow
`ai/SPEC.md` step by step.

- Ask the owner where the wallet seed lives. Never print, log or commit it.
- Use the owner's own Nano node for `rpc`.
- The claim must refuse a used payment hash and record its own in the same
  transaction.
- Never run returns against a test database with the real key.
- Test with the mock ledger (`test/mockLedger.ts`)
  before any real payment.

## More

- The rules for every package of the kit: https://github.com/nano133-com/kit/blob/main/AGENTS.md
- Every specification and guide of nano133.com in one file: https://nano133.com/llms-full.txt
