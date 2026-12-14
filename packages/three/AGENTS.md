# AGENTS.md

Instructions for AI coding agents (Codex, Gemini, Claude Code and others) that use
`@nano133/three` in a website. This file is in the npm package
(`node_modules/@nano133/three/AGENTS.md`). Its paths start at the package's folder.

<!-- Made by scripts/agents-md.mjs from the root AGENTS.md of nano133-com/kit. Edit that file, not this one. -->

## Nano for Three.js (`@nano133/three`)

Use it when a game needs a server-checked result and a small Nano (XNO)
prize. Follow `ai/SPEC.md` step by step.

- Share one pure, versioned rule file between the browser and the server.
- Start the round and make its seed on the server. Replay inputs, not a score.
- Bind the player and trusted address on the server. Check ownership on every route.
- Rate-limit the routes. Set per-player and total daily prize limits.
- Keep the key in the owner's secret manager. The sender is the owner's code.
- Use one persistent store per prize wallet. Never clear an uncertain signing reservation to sign again.
- Test with no real money first.

## More

- The rules for every package of the kit: https://github.com/nano133-com/kit/blob/main/AGENTS.md
- Every specification and guide of nano133.com in one file: https://nano133.com/llms-full.txt
