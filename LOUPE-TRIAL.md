# Loupe in iamsteve: lessons for customisable components

Trial of Loupe 0.19.0 in the iamsteve Next.js site, 10 December 2026. It lives in the worktree `.claude/worktrees/loupe-trial` (branch `claude/project-thread-y2fdkc`) and is uncommitted.

The aim is to learn how Loupe’s components can take a site’s own values while keeping Loupe’s base style as the fallback.

## Main finding

Loupe’s component tokens are the right model. The problem is what they fall back to. `--button-radius` falls back to `var(--radius-lg)`, and `--modal-fill` falls back to `var(--color-overlay)`. Those are Tailwind’s shared names, and any site using Tailwind owns them too. When a site has its own `--radius-lg` or `--color-overlay`, Loupe’s components inherit the site’s meaning instead of Loupe’s default.

## What clashed

| Name | iamsteve | Loupe | Effect |
|---|---|---|---|
| `--radius-sm/md/lg/xl` | 8 / 16 / 24 / 32px | 4 / 6 / 8 / 12px | Loupe’s components get 24–32px corners, or the site’s cards and buttons get Loupe’s smaller ones |
| `--color-surface` | white card | 5% tint | Every site card turns grey |
| `--color-overlay` | near-white, also in dark mode | follows light and dark | Loupe’s dialog header is unreadable in dark mode |
| `--color-code-text` | fern / dandelion | brand role | Code colour changes |
| `--shadow-floating` | site shadow | Loupe shadow | One wins |

Importing Loupe as Write does (base.css, then the brand, after the site’s CSS) changed 25–39% of the pixels on the home and blog pages.

## Why it happens

1. **Loupe’s `@theme` writes Tailwind’s global names.** Its corners and spacing go under `--radius-*` and `--spacing`, and its roles go under `--color-*`. Whichever `@theme` comes last wins, for the whole site.
2. **`@theme inline reference` hides a site’s value.** Loupe declares its roles as `reference`. That makes Tailwind drop the site’s own `@theme` value for the same name, so the brand’s `:root` value wins even when the site set one.
3. **Import order changes the layers.** With Loupe’s `base.css` imported before `tailwindcss`, Tailwind emitted the theme variables outside the theme layer. The site’s `--shadow-placed: var(--shadow-placed)` then became a cycle, and every card shadow disappeared.
4. **The brand sets roles on `:root` in `@layer base`.** That beats the theme layer, so a brand overrides a host’s tokens of the same name.

## What already works

- Loupe has component tokens for every component (36 radii, plus fills, fonts and shadows). They live in `@layer base`, so a site’s `:root` wins without `!important`.
- **Proof in the trial.** `app/global.css` keeps the site’s values, then points the 36 radius tokens and 4 fill tokens at Loupe’s own values. That stands in for Loupe owning its names. Afterwards:
  - the home page, blog page and a post match `main` pixel for pixel, in light and dark
  - Loupe’s buttons, fields and dialog on `/components` look as they do in Write, and the dark-mode dialog is readable

## Proposed Loupe changes

1. **Fall back to Loupe-owned names.** Write the scale and roles as `--loupe-radius-lg`, `--loupe-color-overlay` and so on, and have the component tokens default to them: `--button-radius: var(--loupe-radius-lg)`. A site can then set `--button-radius` to restyle one component, or `--loupe-radius-lg` to restyle them all, and never clashes by accident. This is the change that matters most.
2. **Keep Tailwind’s names as an opt-in.** For sites built on Loupe, such as Write and parchment, a separate `tailwind.css` could map `--radius-lg: var(--loupe-radius-lg)` and `--color-surface: var(--loupe-color-surface)`, so `rounded-lg` and `bg-surface` still mean Loupe’s. A host with its own theme leaves it out.
3. **Use the scale through component tokens only.** 15 components still use raw `rounded-sm`, `rounded-md` or `rounded-lg` utilities. They should read a component token (or the `--loupe-*` scale) instead, so a host’s `rounded-*` can’t reach them.
4. **Put the brand in a Loupe layer.** Declare `@layer loupe` (or put the brand inside `theme`) so a host’s own values always win, and document the import order: after `tailwindcss`, never before.
5. **Use `--loupe-` names for the brand file too.** `css/brand.css` would then set `--loupe-color-surface` and the like, which can never collide with the site’s palette or tokens.

## Smaller findings

- **No `'use client'`.** None of `ui/lib` has the directive, so in the Next.js App Router every use needs a client file. Adding it to each component module is harmless for Vite and Astro.
- **React peer range.** The package says `react >=19`, but Suggestions uses `useEffectEvent`, which needs 19.2. The site pins 19.0.0, so the trial bumped it to 19.3.1. The peer range should say `>=19.2`.
- **Two React Aria copies.** The site has `react-aria-components` 1.14 and Loupe brings 1.23, so both install. It’s harmless, but adds weight until the site upgrades.
- **Icon names.** Exports follow SF Symbols in camel case, `Magnifyingglass` rather than `MagnifyingGlass`, which is easy to guess wrong.
- **Button icons** go in the `start` and `end` props. Put directly in the children, the icon wraps onto a second line.

## Running the trial

- `next dev` on port 3017 from the worktree, started detached (`nohup pnpm exec next dev --turbo -p 3017 &`).
- Loupe’s examples are at the bottom of http://localhost:3017/components (`app/(page)/components/loupe.js`).
- The trial’s CSS is in `app/global.css`, marked “Loupe trial”.
