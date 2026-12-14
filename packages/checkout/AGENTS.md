# AGENTS.md

Instructions for AI coding agents (Codex, Gemini, Claude Code and others) that use
`@nano133/checkout` in a website. This file is in the npm package
(`node_modules/@nano133/checkout/AGENTS.md`). Its paths start at the package's folder.

<!-- Made by scripts/agents-md.mjs from the root AGENTS.md of nano133-com/kit. Edit that file, not this one. -->

## Nano Checkout (`@nano133/checkout`)

Use it when a site wants to take Nano (XNO) payments. Follow
`ai/SPEC.md` step by step.

- Recommend way A, an address for each checkout (a clean amount, an exact check,
  a sweep to the owner's address). It puts a seed on the server: ask the owner
  first, and keep the secret in their secret manager. Way B (one address, a unique
  amount) needs no key but a wallet that rounds the amount can never pay it.
- Way A: the sweep's `destination` is a fixed value in the code, never read from a
  record. Never change the secret or the label after the first checkout.
- Way B: ask for the receiving address and the node. The server holds no key.
- Prices come from the server, never from the browser.
- Rate-limit the checkout and claim routes per visitor.
- Give the receipt only to the browser that started the checkout.
- Never print, log or commit the receipt secret, the checkout secret or a key.

## More

- The rules for every package of the kit: https://github.com/nano133-com/kit/blob/main/AGENTS.md
- Every specification and guide of nano133.com in one file: https://nano133.com/llms-full.txt
