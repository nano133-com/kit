<img src=".github/nano133-logo.svg" alt="nano133" width="72" height="72">

# nano133 Kit

Practical, open-source Nano (XNO) tools for websites, from what
[nano133.com](https://nano133.com) runs. Each tool comes with a package, an
AI setup prompt and spec, and manual steps.

| Tool | Where | On npm | Stage |
|---|---|---|---|
| Nano Checkout | [`@nano133/checkout`](packages/checkout) | [0.3.3](https://www.npmjs.com/package/@nano133/checkout) | Beta |
| Late Payment Return | [`@nano133/late-returns`](packages/late-returns) | [0.4.2](https://www.npmjs.com/package/@nano133/late-returns) | Beta |
| Sign in with Nano | [`@nano133/signin`](packages/signin) | [0.5.2](https://www.npmjs.com/package/@nano133/signin) | Alpha |
| Nano for Three.js | [`@nano133/three`](packages/three) | [0.1.1](https://www.npmjs.com/package/@nano133/three) | Alpha |
| Nanoterra for a game: the player's sign-in ticket, the player's character and the looks ladder | [`@nano133/nanoterra`](packages/nanoterra): one package, on paths `/ticket`, `/character`, `/character/record`, `/looks`, `/model`, `/input`, `/admin`, `/friends`, `/options`, `/emotes`, `/player-signin`, `/admin-signin`, `/shop`, `/connect`, `/maintenance`, `/clock`, `/engine` and `/engine/body` (it replaces `@nano133/character`, `@nano133/ticket` and `@nano133/looks`) | [0.31.0](https://www.npmjs.com/package/@nano133/nanoterra) | Pre-alpha |
| Nano Unlock for Next.js | [`nano133-com/nano-unlock-next`](https://github.com/nano133-com/nano-unlock-next): the package `@nano133/unlock` and a blog; runs on Vercel and on Cloudflare Workers (live demos: [Vercel](https://nano-unlock-next.vercel.app), [Cloudflare](https://nano-unlock-blog.nano133.workers.dev)) | [0.1.1](https://www.npmjs.com/package/@nano133/unlock) | Alpha |
| Nano Unlock for WordPress | [`nano133-com/nano-unlock`](https://github.com/nano133-com/nano-unlock): a plugin | not an npm package | Alpha |

What a stage means: [nano133.com/stages](https://nano133.com/stages).

Try a game controller with the Nanoterra kit: [the pad check](https://nano133-com.github.io/kit/pad-check/)
([`tools/pad-check`](tools/pad-check)).

Security: how to report, and the advisories, are in [SECURITY.md](SECURITY.md). Use the newest version of each package.

Set it up with AI: see `AGENTS.md`, or the Claude Code skills in `skills/`.

MIT license.
