---
paths:
  - 'e2e/**'
  - 'playwright.config.ts'
---

# End-to-end tests (Playwright)

Budget: about 6,000 characters. Rules in the present tense; the suite's history is `docs/rounds/e2e-rewrite-round.md`.

## Running

- **Before a merge:** `npm run test:e2e:essential` (about a minute). It builds the site itself, so don't also run `npm run build`.
- **During a round:** only the spec for the area that changed, in Chrome, and none for data or text work.
- **Before a risky merge:** the full suite, `npm run test:e2e` (Chrome and WebKit in one invocation, about 3.5 minutes). Risky means storage, navigation, shared layout, a dependency upgrade, or the suite itself.
- **After a push to `main`** (unless it changed only Markdown or `.claude/`): GitHub runs the full suite and an uncached lint (`.github/workflows/e2e.yml`). It runs beside the deploy, so read the result (`gh run list --workflow e2e.yml`): red means fix it or roll back. `WebGL: OUT_OF_MEMORY` in WebKit there is most likely the machine running short: the scene holds about 31 MB of textures at the suite's size. Rerun the failed job (`gh run rerun <id> --failed`); if it fails again, treat it as real. Chrome runs on Linux there and WebKit on Macs, which are scarce: a job canceled after 15 minutes with no steps never got a machine, so rerun it the same way.
- Say in the commit which set ran.
- A green run is one "N passed" line, and the exit code covers both engines.
- Pass `--project=` for a single spec (`npx playwright test e2e/x.spec.ts --project=webkit`), never pipe the output through `tail`, and never build or reformat while a run is serving `build/`. The guard hook refuses all three and says why.
- Each run builds and serves its own preview, so it cannot measure a stale server.
- The `chrome` project runs Playwright's headless shell (Chromium, not Nate's Chrome). Real-Chrome and real-Safari checks are manual.
- Variants: `test:e2e:chrome`, `test:e2e:webkit`, `test:e2e:ui`, `test:e2e:storm` (the cross-engine nav storm, tagged `@storm` and excluded from the default run; needs `--workers=1`, because concurrent headless browsers driving the WebGL scene starve each other's `requestAnimationFrame`), `test:e2e:report`.

## Writing a spec

New specs are proposed to Nate first (see the root `CLAUDE.md`). The traps, each documented at its site in `e2e/fixtures/critcalc.ts`:

- `addInitScript` re-runs on every navigation, including `reload()`, so the `seed` fixture fills only absent keys. Seeding unconditionally makes a reload-then-assert test measure the seed instead of the app.
- `hasText` matches `textContent`, not rendered text. A button that leads with a `<Mark>` SVG has whitespace first, so `/^Save/` never matches. The uppercase you see is CSS `text-transform`, a separate trap.
- A seeded test must arrive through `openTool` / `openSection`, which answer the returning-visitor dialog.
- A fact about the data (who heals, how many characters) is a Vitest check; a spec takes its counts from the fixture (`CHARACTER_COUNT`).

## The essential set

Two tags, chosen in `playwright.config.ts`: `@essential` runs in Chrome, `@save` in WebKit. A test earns `@essential` when its failure would lose a player's work, strand them, or break a link they were sent, and no other essential test would notice. `@save` is for work surviving a reload, where Safari has failed alone. Keep it near 16 tests: adding one means asking which one it replaces.
