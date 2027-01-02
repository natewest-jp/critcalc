# critcalc

Budget: about 12,000 characters. This file holds what applies everywhere. Area rules live in `.claude/rules/`, history lives in `docs/rounds/`, and the upkeep rules are at the bottom.

## What this is

critcalc.app is a Genshin Impact tooling site: SvelteKit (Svelte 5 runes) and TypeScript (strict), built with `adapter-static` and deployed by Cloudflare Pages. A push to `main` deploys the live site. The repo is public.

The tools show how the game's mechanics work and leave the judgment to the player. Today that means windows, timings and distributions rather than damage totals or rankings. That is the current scope, not a vow: never write "never" about the project's future.

- **Rotation Planner** (`/planner`), the flagship: KQM notation in, a frame-accurate timeline out.
- **Team Builder** (`/builder`): a capability-faceted roster ("who can heal, shield, buff, at which constellation") and lineups.
- **Visualizers** (`/visualizers`): seven graph instruments in a tiled workspace.
- **Tracker** (`/tracker`): Wish odds, and the wish history beside it (`docs/design/wish-history-plan.md`).
- Around them, full-screen sections: Roster, Teams, Library, Help, Settings, Profile, Trash.

The site runs the profiles layout: each profile holds its own documents in IndexedDB, under a top bar and per-tool toolbars.

## How we work

- Nate directs and designs: requests, rulings, art and the final eye. Claude engineers and architects, and owns the codebase.
- **Nate's call:** anything visual (build it, describe what changed, let him look), real Safari and iPhone checks, user-facing copy, taste, and anything public about himself. A value he tunes by eye lands verbatim as a `tune(nate)` commit and is never "corrected" or regenerated.
- **Claude's call:** engineering, structure, tests and refactors. Give a clear recommendation with its reason, not an open menu.
- User-facing text: read `docs/text/style-guide.md` and `docs/text/glossary.md` before writing or editing any string. US English, Oxford comma, no capitals for emphasis. Propose copy before landing it, except that stale or incorrect text and clear style-rule violations can be fixed directly and listed in the report; anything Nate worded himself is always proposed. The existing prose was AI-written, so all of it is fair game.
- The repo is public, so nothing private goes in: credentials and private IDs, email addresses, home-directory paths, personal circumstances, or private individuals by name (players and people who send feedback stay anonymous; a public creator credited as a source keeps the credit). Scrub before committing; a pushed commit is effectively permanent.
- Push only when asked. Work that changes the site (code, data, messages, assets, scripts) gets its own branch; bookkeeping (the check-in, to-do edits, docs-only fixes) can be committed straight to `main`.

## Standing rules

- No speculative abstractions. Flag a data gap as `// TODO: data gap — [field]`.
- SSR and hydration: paint a deterministic default first, then restore client state in `onMount`.
- The locale lives in the path (`/ja/planner`), so every internal URL goes through `$lib/i18n/paths`: `hrefTo` for a link or navigation, `routeOf` to ask which route a URL shows. `page.url.pathname` keeps the prefix. `src/lib/conventions.test.ts` checks.
- User-facing text lives in `messages/en.json` and renders through `m.<key>()`. ⚠️ A message called at module load freezes one locale for the whole prerender, so a module-level label table uses `labels()` from `$lib/i18n/labels` or getters. A sentence with bold words in it uses markup and `Msg.svelte`, never a split sentence. A date is formatted from its ISO day (`formatDay`, `$lib/i18n/dates`), never written as text. A placeholder the code recognizes by its English ("Lineup 1", `isMintedLabel`) stays English. After changing English, run `node scripts/generate-pseudo-locale.mjs` (`pseudo.test.ts` checks), and give a new message its line in each drafted locale (`COMPLETE` in `messages.test.ts` checks). Game names come from the game's data, never messages (`$lib/i18n/gameNames`).
- Page meta comes from one map, `src/lib/seo.ts`, rendered once by `SeoHead.svelte` in the root layout. Never give a page its own `<svelte:head>` title: `<svelte:head>` does not dedupe, so the page would ship two of every tag. A new route needs an entry in `seo.ts` and, unless that entry is `noindex` (a page showing only this browser's data), in `static/sitemap.xml`. `src/lib/conventions.test.ts` checks all of it.
- Errors have two surfaces that catch different things: `src/routes/+error.svelte` handles routing and load failures (chiefly 404, rendered outside the scene), and a `<svelte:boundary>` catches a throw during render. There are two boundaries, around the tool page (`(tools)/+layout.svelte`) and around the menu state's sections (`MenuState.svelte`), and both show `RenderCrash.svelte`. ⚠️ A throw anywhere else (the landing, the top bar, a dialog) still blanks the whole document.
- `/assets/*` is immutable and add-only. A redrawn asset ships under a new name (`-v2`), never as an overwrite.
- Mechanics are verified against the local gcsim checkout at `~/Code/gcsim` (tick cadences, scalings, targeting, in `internal/characters/{id}/`). Fetch it first.
- Terminology follows KQM (Keqing Mains) throughout.
- Node 26 (`.nvmrc`). Scripts import TypeScript modules through Node's native type stripping.

## Gates and verification

Before every commit: `npx vitest run`, `npm run check`, `npm run lint`, and `npm run build`. The production build is the real gate: never verify against dev alone. A lone tuned value or a tiny edit can skip them, and its commit says so; they always run before a merge or a push to `main`.

End-to-end tests: `npm run test:e2e:chrome` after every round, `npm run test:e2e` (both engines) before a merge. The rules for running and writing them are in `.claude/rules/e2e.md`.

The guard hook (`.claude/hooks/guard.mjs`, registered in `.claude/settings.json`) refuses a few commands and edits that have gone wrong before, and says why. When one of its rules stops being true, delete the rule.

**Tests.** A bug fix or a new mechanic in the engine or data layer (parser, sim, gauge, reactions, codecs, timing, notation edits, data conventions) ships with a Vitest test beside the module, named in the commit and in the report. No approval needed. The test checks behaviour, not internals, so it survives unrelated refactors. Where a right answer exists before the fix (gcsim, an in-game log, Nate's report), write the failing test first. A verified damage or buff figure becomes a regression fixture.

**Still proposed first:** a new e2e spec (each one adds browser time to every round and merge), and anything that would verify visual or rendering work. That work is built and shown to Nate, never scripted. Nothing Safari-facing is verified until Nate has looked at it in real Safari; Playwright's WebKit catches thrown errors, not rendering differences.

⚠️ A backgrounded browser tab freezes `requestAnimationFrame`, so anything smooth-scrolled or rAF-driven measures as broken there. Check tab focus before blaming the code.

**Never:** a committed one-off probe, or a coverage target. Answer what the source or the SvelteKit and Vite docs already say by reading them. Observe runtime state inline (`node -e`, `curl | grep`, `npm run build && grep build/`). If a file is unavoidable, it goes in `scratch/` (gitignored) and is deleted in the same turn.

## Commits and branches

- Conventional commit types (`feat` `fix` `refactor` `perf` `test` `docs` `chore` `revert`) plus three of ours: `tune` (hand-tuned values, not behaviour), `polish` (refining an existing surface, no new capability), and `experiment` (exploratory work, usually on an `experiment/` branch). The scope names the area: `(planner)`, `(data)`, `(builder)`, `(visualizers)`, `(sim)`, `(pages)`, `(text)` and so on.
- The subject names the change; the body says why, including what was tried and rejected.
- Never `git checkout` a file you have also hand-edited in the session: it silently throws away the hand edit.
- An agent worktree under `.claude/worktrees/` starts with no `node_modules`. Give it an APFS clone from the main checkout (`cp -cR`), never a symlink: Vite resolves a symlink outside `server.fs.allow`, so `vite dev` SSRs but never hydrates while every gate still passes. While worktrees exist, lint `src/` directly, because a lint from the main checkout scans them too.
- Feature branches merge with `--no-ff` and the message `Merge <branch> — <summary>`. The merge commit is the hash to cite later.

## Where to find things

- **Area rules**, each loading on its own when you read or edit a file its `paths:` match: `.claude/rules/` (`data` · `schema` · `sim` · `gauge` · `timeline` · `planner` · `builder` · `visualizers` · `ui` · `svelte` · `tool-chrome` · `scene` · `scripts` · `e2e`).
- **Character data and types:** `src/lib/data/characters/`, `src/lib/types/`. **Derived capabilities:** `src/lib/capabilities/deriveCapabilities.ts`.
- **Parser and sim:** `src/lib/utils/notationParser.ts` (the façade) and `src/lib/sim/`. **Timeline projections:** `src/lib/timeline/`, drawn by `src/lib/components/RotationTimeline.svelte`. **Rotation links (`?r=`):** `src/lib/utils/rotationUrl.ts`.
- **Translation:** `messages/*.json` (the text), `project.inlang/` (the project and compiler options), `src/lib/i18n/` (locales and paths). Plan: `docs/design/i18n-plan.md`; the ledger: `docs/text/ledger-plan.md`.
- **Profiles and documents (IndexedDB):** `src/lib/storage/`. **Settings and small local stores (localStorage):** `src/lib/stores.ts` (`siteSettings`; the roster stores there are the active profile's, held in IndexedDB).
- **Breakpoints:** `src/lib/breakpoints.ts` (the table) and `src/lib/media.svelte.ts`. **Design tokens and global styles:** `src/app.css`; judge on `/lab`, look things up on `/styleguide`. **The scene (WebGL night sky):** `src/lib/landing/`.
- **Audits, generators, writers:** `scripts/`. **Skills (step-by-step recipes):** `.claude/skills/`.
- **Community outreach** (posts, replies, drafts, and notes on each community): the private repo `critcalc-outreach`, checked out beside this one. It never goes in this repo; what the site depends on (term rulings, feature requests) lands here as usual.
- **Why something is the way it is:** the round records in `docs/rounds/` (`round-history.md` there is the digest of rounds before launch). **The current design of a surface:** `docs/design/`. **What's next:** `docs/todo.md`, the one to-do list.

House words: a **round** is one unit of work with its own branch and record. **The oracle** is gcsim, run through `scripts/gcsim-dump/`. **The corpus** is the full set of character JSONs. **Night, glass and paper** are the three materials (`.claude/rules/ui.md`). **The bench** is the planner's slot cards beside the timeline.

## Keeping these files tidy

- One home per fact. Everywhere else links to it.
- A trap about one spot in the code is a comment at that spot. A rule about an area goes in that area's `.claude/rules/` file. Only rules that apply everywhere go here.
- Instruction files speak in the present tense: no dates, commit hashes, round names, or notes about what something used to be. When a rule changes, rewrite it in place.
- A rule is one sentence, its reason, and where to read more. ⚠️ marks a genuine trap and nothing else. No capitals for emphasis.
- If a test, lint rule or hook can check a rule, it does, and the prose shrinks to one line naming the check.
- At the end of a round: its record goes in `docs/rounds/`, and only there. A rule file changes only if a standing rule changed. Memory gets only lessons about working together.
- Each of these files states its budget near the top, and `src/lib/conventions.test.ts` checks it. When one runs over, move detail out rather than raising the budget.
