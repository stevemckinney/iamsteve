---
name: verify
description: Check a change to iamsteve.me by using the site, comparing how it looks with main, and trying to break it. Use before shipping any change to how a page or a component looks or works, but not for words alone, such as a note or a post. The writing app in write/ has its own.
---

Merging to main puts the site live, and there are no tests. A clean-up in December passed every check and still lost the calendar icon, some rounded corners and a page’s title. So use what you changed as a visitor would, then try to break it. A small change only needs the parts that could prove it wrong.

## Run it

```sh
pnpm install
NODE_OPTIONS="--import $PWD/.claude/skills/verify/stand-in.mjs" pnpm dev
```

Leave the second going in the background. The site’s at http://localhost:3000. The stand-in answers for the newsletter, email and view counts, whatever’s in `.env.local`. Never try a form without it on Steve’s Mac, where that sends a real email or signs somebody up.

## See what looks different

```sh
node .claude/skills/verify/compare.cjs
```

In a minute or two it builds the site here and on main, and saves a picture of each page that isn’t the same, as a phone in the light and a desktop in the dark. Main’s is on the left. Look at every one, for what you didn’t mean to change. It draws only as many pages as show every class and every change, so for any others give it their paths, such as `/ /about`.

## Try

What pictures can’t show:

- Whatever opens, on a desktop and on a phone by touch: the search (⌘K), the phone’s menu, the select beside “popular in” on the home page, a post’s contents, and an image that enlarges, as on `/notes/pages-within-pages`.
- Resting the mouse on a card and a heading, then the same with only a keyboard. Enter on a heading copies its link, and Escape puts you back where you were.
- The forms on `/newsletter` and `/contact`. An email that starts with `again` has already signed up, and one that starts with `fail` fails in both.
- Far more words than it’s meant for, and Safari’s engine for what moves, sticks or blurs. Where there’s no Safari, that’s `webkit2gtk-driver` from apt.

## Before you push

Build Bureau, in `write/`, whatever you changed. It’s made from files out here, such as `css/brand.css`, the icons and `lib/note-heading.mjs`, and neither Vercel nor GitHub builds it:

```sh
cd write && pnpm install && pnpm typecheck && pnpm test && pnpm build
```

## Easily mistaken

- The comparison needs Playwright, which isn’t in the repo. Where it’s missing, run `npm install --prefix /tmp/playwright playwright` and `/tmp/playwright/node_modules/.bin/playwright install chromium`, then put `NODE_PATH=/tmp/playwright/node_modules` in front.
- In dev, Next puts a button of its own in the bottom left corner, over Home on a phone, and writes an `AGENTS.md`. Leave that out of your commit.
- “Next to read” under a post is picked at random each time the site’s built, so it’s left out of the pictures.
- The contact form won’t send fewer than 8 words, and says it’s unavailable after five in an hour from one browser.

## Say

What you did and what it showed, with the pictures and the preview’s link, which Vercel makes for each branch. Say what you couldn’t try, such as a real iPhone. If something here is wrong, or you needed a trick that isn’t here, put it right in the same pull request.
