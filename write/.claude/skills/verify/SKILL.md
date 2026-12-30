---
name: verify
description: Check a change to Bureau, the app for writing notes and posts, by writing, losing the signal and publishing on its stand-in for GitHub, and trying to break it. Use before shipping any change in write/, or to a file of the site’s that it’s made from, but not for words alone.
---

Steve writes here on a phone, wherever they are, so the worst it can do is lose words. Neither Vercel nor GitHub builds this folder, so nothing’s checked for you. Use what you changed as they would, then try to break it. A small change only needs the parts that could prove it wrong.

## Run it

```sh
pnpm install
pnpm dev
```

Leave the second going in the background. The app’s at http://localhost:5173, on a stand-in for GitHub with three sample drafts and the site’s own notes and posts, so nothing you do reaches the real one. Each step of the app is also at `/workbench/` by itself, and `README.md` says how it should all behave.

## Try

- What you changed, in the app and at its steps in `/workbench/`. Take a picture of each and look at it.
- On a phone by touch, then on a desktop, as each has its own bar and menus. In the light and the dark.
- With a phone’s keyboard up. A browser here hasn’t got one, so press into the note, then make the window 336px shorter, as iOS would.
- Type, and straight away close the tab, reload, or lose the signal. Lose it and go back to the list, too. Every word should be there when you’re back, and in http://localhost:5173/api/notes a few seconds after there’s a signal.
- The same note open in two browsers, as if on two devices, and changed in both. It should ask which to keep.
- Publish a draft, change it now it’s live and publish that, then unpublish it. A merge takes nine seconds to go live here.
- The same with a post, under Blog, with its Details: leave out its summary, and give it an address and a featured image.
- The same with a guide, on the other site in the menu at the top left, then move a draft from one site to the other and back.
- Paste an image, and type a list, a quote and `[[`. Then only a keyboard, and Safari’s engine, which is `webkit2gtk-driver` from apt where there’s no Safari.

## With no signal

It should open with no signal too, which only a build can show. Leave the dev server going, for the stand-in, and serve one beside it:

```sh
pnpm build
pnpm exec vite preview --config .claude/skills/verify/preview.mjs
```

That’s at http://localhost:4173. Open it, reload it, then lose the signal and reload it again. After only one visit it hasn’t kept the list yet.

## Before you push

Run `pnpm typecheck`, `pnpm test` and `pnpm build`, which take ten seconds between them. Then stop there. Merging doesn’t put Bureau live. Never run `pnpm run deploy`, or start its build on Cloudflare, unless Steve’s asked you to.

## Easily mistaken

- `/` opens the note you were last in, not the list.
- What you type is kept in the browser as well as on the stand-in, which starts afresh when the dev server does. A new browser context starts both afresh.
- Proofreading is pretend here unless `.dev.vars` has an `ANTHROPIC_API_KEY`. A tweet’s address does get looked up on X.

## Say

What you did and what it showed, with the pictures. There’s no preview of Bureau, so they’re all Steve has to go by. Say what you couldn’t try, such as a real iPhone, and that it isn’t live yet. If something here is wrong, or you needed a trick that isn’t here, put it right in the same pull request.
