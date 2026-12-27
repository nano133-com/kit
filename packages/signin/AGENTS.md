# AGENTS.md

Instructions for AI coding agents (Codex, Gemini, Claude Code and others) that use
`@nano133/signin` in a website. This file is in the npm package
(`node_modules/@nano133/signin/AGENTS.md`). Its paths start at the package's folder.

<!-- Made by scripts/agents-md.mjs from the root AGENTS.md of nano133-com/kit. Edit that file, not this one. -->

## Sign in with Nano (`@nano133/signin`)

Use it when a site wants Nano (XNO) sign-in: a passkey purse, Nautilus,
Berry Wallet or any key in the page. Follow `ai/SPEC.md` step by step. Do not offer NanChat: the package refuses it.

- Every way is a signature: no payment, and the server holds no key.
- Rate-limit every sign-in route (required).
- Only the browser that started a Nautilus or Berry Wallet request gets the session.
- The messages name the site's domain.
- A passkey scheme is frozen in the site's code, with a vector test.
- Never print, log or commit a key or secret.

## More

- The rules for every package of the kit: https://github.com/nano133-com/kit/blob/main/AGENTS.md
- Every specification and guide of nano133.com in one file: https://nano133.com/llms-full.txt
