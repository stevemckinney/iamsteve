# Bureau

The writing app for iamsteve.me’s notes and blog posts, and parchment.studio’s guides, at `bureau.iamsteve.me`. It runs on Cloudflare as a Worker behind Cloudflare Access, apart from both sites. The page is React with Loupe’s components, and the Worker is the only part that talks to GitHub.

## How it works

- A draft is `notes/<name>.md` on the `drafts` branch, the same file iA Writer opens, so a note can start in either and finish in the other. The app saves it a few seconds after typing stops, and when it goes to the background.
- What’s typed is kept on the device as well, so a lapsed sign-in or a dropped signal never loses any of it.
- It opens on the note you were last in, or on the list if you left it there, as Notes does. That’s how it opens on the site you used last, too.
- It works without a signal once it’s been opened with one, with the notes it last loaded. What you write offline, new notes included, goes to GitHub when the connection comes back, and a note that changed on another device meanwhile asks which version to keep. Publishing waits for a connection. The service worker takes pages from the network first, so Access can still ask you to sign in.
- Before publishing, Claude can proofread the note in British English. Each suggestion can be fixed, ignored, or asked about in your own words, and Claude answers under it and redraws the change, which Fix then takes.
- Publish, in the ⋯ menu of a draft, does what `/publish` does once you’ve confirmed: a branch off main with `content/notes/<slug>.md`, a pull request, a squash merge, and the draft off the drafts branch. Then it watches Vercel’s deploy until the note is live, and the button becomes a Live badge that opens it on the site.
- If the connection drops part way through publishing, the Worker carries on to the end, and publishing again finds it done rather than refusing. Its branches are under `write/`, so one left by a try that stopped is cleared on the next.
- Unpublish, in the ⋯ menu of a live note, takes it back to the drafts branch through a pull request the same way.
- An edit to a live note waits for Publish changes, in the same menu, which goes through a pull request too. A new title moves the note to its new address.
- A save that started from an older version of the file, because it changed on another device, asks which version to keep rather than overwriting it. A save that landed but whose answer was lost on a weak signal counts as this device’s own, so it neither asks nor starts the note twice.

## Its old address

It was called Write, at `write.iamsteve.me`. What’s typed is kept by address, so the old one can’t just redirect. It sends what’s kept there to GitHub first, and stays open while there’s anything GitHub can’t take yet, such as edits to a live note or a note with no title. Then it sends you on, or from a Home Screen says to add Bureau in its place. That’s `src/moved.tsx`, and once no device opens the old address, it and the second route in `wrangler.jsonc` can go. The folder and the Worker are still named `write`: a Worker can’t be renamed without setting up its secrets and Access again.

## Sites

The mark at the top left says whose writing the list has, and switches to another site’s. `shared/kinds.ts` has an entry for each site, with its repository, and one for each kind of writing, with its folders and addresses. No two kinds share a folder, so a copy kept on the device never clashes with another site’s.

Until it’s published, a draft can move to another site from its ⋯ menu. It’s saved there, with its images, before it’s taken off the first. A link to a page on the site it’s leaving gets that site’s address in front. A guide has no place for a post’s categories, search description or featured image, so moving a post that has them asks first.

## Guides

Guides are on parchment.studio, in its own repository, `stevemckinney/parchment`. They work as notes do, apart from these.

- A draft is `guides/<name>.md` on that repository’s `drafts` branch, and goes live as `src/content/guides/<slug>.md`. Images are `images/guides/…`, then `public/images/guides/…`.
- Details, in the ⋯ menu, has its summary, which the list of guides shows.
- The site is Markdown alone, with none of iamsteve.me’s components, so Bureau doesn’t offer them there and publishing stops at one.
- Cloudflare builds it, and doesn’t tell GitHub in a way a token can read. The site says which commit it’s built from at `/commit.txt`, and that’s how Bureau knows a guide is live. It can’t tell a build that failed from one that’s slow, so after six minutes it says it’s taking longer than usual.

## Posts

Blog, beside Notes at the top, has the posts. They work as notes do, apart from these.

- A draft is `posts/<number>-<slug>.md` on the `drafts` branch, as `/new-post` starts one, and goes live as `content/blog/<number>-<slug>.md`. It takes the next number free when it’s first saved, and another as it’s published only if its own has gone. Publishing moves `.current-post-id` on in the same pull request.
- Details, in the ⋯ menu and on the way to publishing, has its category, summary, search description, address and featured image. It needs a category and a summary to go live.
- The address comes from the title unless Details gives it one. Once it’s live it stays, whatever happens to the title, and unpublishing keeps it too.
- Its images are `posts/images/…` on the `drafts` branch and `public/images/blog/…` on main. The featured one can be an SVG as well.
- The list leaves out the text of the posts on the site, as all of it’s a megabyte, so each loads as it’s opened. One you haven’t opened isn’t there without a signal.
- Only a post marked `open` or `unlisted` is listed as published. One in a folder of its own, as version 7’s is, isn’t listed.

## Notes and their addresses

A note’s address comes from the title, by the rule `scripts/process-notes.js` uses, as the Process notes action renames any note whose filename doesn’t match. Publishing stops at a line starting with `# ` outside fenced code, which the action strips, and at markup MDX can’t compile, such as a tag left open, which would stop the site’s build. Either way it says which line.

## Writing

- Markdown shows as you type, with its marks quieter than the words.
- Quotes curl as you type, except in code and in a component’s props.
- Return carries on a list or quote, and on an empty item ends it with the blank line Markdown needs.
- Choosing a kind of list changes the whole of the one the cursor’s in, and choosing the kind it already is takes the line out of it. Indenting puts an item under the one above, and the numbers follow.
- A quote whose last line starts with an em dash takes that line as its citation, which the site shows under it as a caption. Citation, in Formatting or the command menu, adds one.
- A link pasted over words links them. ⌘B, ⌘I and ⌘K on a keyboard.
- Typing `[[` finds a post or note on the site by its title and links to it, as `[Title](/blog/…)`. ⌘K on words leaves the cursor in the address, which offers them too, and Internal link in Formatting or the command menu does either. The list comes from main through the Worker, and is kept on the device for writing offline.
- The bar sits on the keyboard on a phone and floats at the foot of the window on a computer. On a phone it has a tab each for text, formatting, lists and components. In a list with the keyboard up, it adds indent and outdent.
- Undo and redo are at the top, beside the way back to the notes. On a phone they’re there while the keyboard’s up, in place of the title. The title has its own undo, so they’re off while it’s being written.
- Components in the bar inserts one of the site’s components, with a form for its props. With the cursor in one, the bar offers to edit it in the same form. The components and their props are listed in `components/mdx-props.js`, beside the site’s own MDX components, so a new one goes in both.
- An image goes in from Image in Components or the command menu, or pasted or dropped on the note. It waits on the drafts branch as `images/notes/<note>-<hash>.<type>`, named for the note and what’s in it, and the note shows it at its address on the site, `/images/notes/…`. Publishing, or publishing changes, puts it on main in `public/images/notes/` in the same pull request and takes it off the drafts branch. Up to 10MB, as PNG, JPEG, GIF, WebP or AVIF, and it goes up as it is.
- A tweet goes in from its address. The Worker asks X for its words, author and date once, as it goes in, and the site shows it as a card with nothing loaded from X when the note’s read. The words can be changed, or written in by hand if X won’t say.

## Running it

```sh
pnpm install
pnpm dev
```

The dev server talks to a stand-in for GitHub, `worker/fake.ts`, which holds iamsteve.me’s live notes and posts, two made-up guides and three sample drafts in memory. Nothing reaches the real repository, and restarting the server starts it afresh. A merge there goes live after nine seconds, to show the deploy.

`/workbench/` on the dev server has each step of the app on its own, from an empty list to a build that failed, and its components. Each is the app’s own screen in a frame, with the state it needs, so a change to one shows as it’s saved. A heading in the list shows all of its steps together. They’re listed in `workbench/steps.tsx`, so a new screen or state goes there, and the build leaves the folder out.

`pnpm test` runs the tests and `pnpm typecheck` checks the types.

This folder is its own pnpm project, so the site’s install, lockfile and Vercel build never include it. The site’s ESLint skips it, and its Tailwind doesn’t scan it.

## Setting it up

Once, in this order, so the address is never open:

1. In Cloudflare, turn on Zero Trust on the free plan and pick a team name.
2. On GitHub, create an OAuth app with `https://<team>.cloudflareaccess.com/cdn-cgi/access/callback` as its callback URL. Add it in Zero Trust as a GitHub login method.
3. In Zero Trust, add a self-hosted Access application for `bureau.iamsteve.me`, and any other address in `wrangler.jsonc`, with a policy that allows only your GitHub account. A month’s session means signing in about once a month.
4. Put the team’s address and the application’s audience tag in `ACCESS_TEAM` and `ACCESS_AUD` in `wrangler.jsonc`. Neither is secret.
5. Create a fine-grained GitHub token for `stevemckinney/iamsteve` and `stevemckinney/parchment` only: Contents and Pull requests to read and write, and Deployments to read. Each needs a `drafts` branch, which its host leaves out of its builds.
6. Deploy with `pnpm run deploy`, after `pnpm exec wrangler login` the first time. Then store the token with `pnpm exec wrangler secret put GITHUB_TOKEN`, and the email address on your GitHub account with `pnpm exec wrangler secret put ACCESS_EMAIL`. The Worker answers that address alone, and as a secret it stays out of this public repository. Proofreading needs an Anthropic API key, stored with `pnpm exec wrangler secret put ANTHROPIC_API_KEY`.

Cloudflare can deploy it as well, for when you’re away from your machine. The Worker’s Build settings have a trigger, “Only when Steve asks”, which checks, builds and deploys `main`. It watches a branch that doesn’t exist, `only-when-asked`, so a push never starts it: it’s started through Cloudflare’s API. It reads Loupe with a GitHub token of its own, `LOUPE_GITHUB_TOKEN` in the build’s variables, which runs out after a year.

On the iPhone, open the address in Safari and add it to the Home Screen. The site’s typefaces come from its Adobe Fonts kit, which answers at any address.

## Icons

The icon is the pencil from Loupe’s illustrations, on the same pale gradient as iamsteve.me’s own. `public/icon.svg` is the drawing on that, from `#FEFBFA` to `#EFEBEA`, and `public/tab.svg` is the pencil alone, for a browser’s tab. The PNGs iOS uses keep the light edge Icon Composer gave the icon before, and are square, as iOS rounds the corners itself. The maskable one is at 86%, as Android can crop it to a circle.

## Security

- Access stops anyone else before a request reaches the Worker. The Worker checks the token Access adds as well, and that it’s yours, so a policy set too wide still lets no one else in.
- The Worker answers only at `bureau.iamsteve.me` and its old address. Its workers.dev and preview addresses are off, as they’d sit outside Access.
- The GitHub token is a Worker secret, never in the repo or the browser.
- In `iamsteve`, the Worker writes only `notes/*.md`, `posts/*.md`, `images/notes/*` and `posts/images/*` on the drafts branch, and `content/notes/*.md`, `content/blog/*.md`, `public/images/notes/*`, `public/images/blog/*` and `.current-post-id` on main. In `parchment`, it’s `guides/*.md` and `images/guides/*` on the drafts branch, and `src/content/guides/*.md` and `public/images/guides/*` on main. It takes changes only as JSON from its own page.
- It deploys from your machine, or from Cloudflare when a build’s started there, so nothing on GitHub holds a Cloudflare token.
