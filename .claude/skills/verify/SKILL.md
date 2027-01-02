---
name: verify
description: Build, serve, and drive critcalc in headless Chrome to verify changes at the browser surface. Use when a change needs runtime verification (tools are client-rendered; curl can't exercise them).
---

# Verifying critcalc changes

> ⚠️ **Read CLAUDE.md § Gates and verification first.** Driving a browser is the
> LAST resort, not the first: run `npm run test` / `check` / `lint` / `build`,
> and answer from source or docs where you can. Visual/rendering judgments are
> Nate's eyes, not a script's, and nothing Safari-facing counts as verified
> until he has looked at it in real Safari.

## The suite comes first

Browser-surface checks live in **`e2e/`** and run as `npm run test:e2e`
(Chrome + WebKit). It builds and serves its own preview each run, so it cannot
measure a stale server. Start here — if a behavior you care about is already
covered, run the suite instead of writing anything.

```bash
npm run test:e2e:essential           # the merge gate: 16 tests, ~1 min, builds the site itself
npm run test:e2e                     # everything, chrome + webkit, ~3.5 min; GitHub runs it after a push
npx playwright test e2e/marks.spec.ts --project=chrome   # one spec
npm run test:e2e:ui                  # pick and step through tests interactively
npm run test:e2e:storm               # the slow cross-engine nav storm (opt-in)
```

**Adding a spec needs Nate's approval** (it is a promotion — see the policy).
When approved, extend `e2e/` using `e2e/fixtures/critcalc.ts`; the traps are
listed in `.claude/rules/e2e.md`. `scripts/probe-*.mjs` is a retired pattern, so
don't add one. The one survivor, `probe-ink-centering.mjs`, is a measuring
instrument (it reports numbers), not a pass/fail check.

## One-off investigation

For a question the suite doesn't answer and that doesn't warrant a spec, drive
Playwright inline — `node -e "..."` against a running preview — then report and
move on. Nothing to commit, nothing to clean up.

```bash
npm run build                      # prebuild regenerates newfit + character index
npm run preview -- --port 4998 --strictPort   # serve production build (background)
```

**Proving a CSS refactor changes nothing.** Snapshot `getComputedStyle` of
every element on every route (key each element by its tag, classes and index
path; skip `svelte-*` hashes), at a desk and a phone width, before and after,
and diff. Seed `Math.random` with `addInitScript` first: the Planner's sample
otherwise makes two runs of the same build differ. Take the no-JavaScript paint
too (`javaScriptEnabled: false`), since that is what a CSS scope change moves.
The script goes in `scratch/` and is deleted after.

Verify against the production build. `npm run dev` is for looking while you
work, never the check itself.

## Headless Chrome handle

```js
import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true }); // system Chrome, no download
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://localhost:4998/planner', { waitUntil: 'networkidle' });
```

## Headless WebKit (Safari-class bugs)

Safari-only behavior reproduces in Playwright's real WebKit build (a worked
example: `docs/rounds/scene-occlusion-perf.md`):

```bash
npx playwright install webkit   # one-time per machine (shared cache in ~/Library/Caches/ms-playwright)
```

```js
import { webkit } from 'playwright';
const browser = await webkit.launch({ headless: true });
const page = await browser.newPage({
	viewport: { width: 1600, height: 1000 },
	deviceScaleFactor: 2 // retina — paint/raster costs scale 4×; use it for perf work
});
```

Perf probes that worked:

- **Main-thread stall detector:** rAF loop logging gaps >45ms — WebKit stalls
  show up as one gap per scroll-gesture start.
- **Animation-load bisect:** `document.getAnimations().length`, then
  `document.getAnimations().forEach(a => a.cancel())` and re-measure — if
  stalls vanish, live animations are the cause (paused/display:none animations
  still count; only cancel/`animation-name: none` removes them).
- **Who-writes-scrollLeft:** shadow `scrollLeft` with an instance
  `Object.defineProperty` accessor to count programmatic writes onto an
  actively-scrolled element (user/CDP scrolling bypasses the JS setter).
- True trackpad momentum phases can NOT be synthesized headlessly — the stall
  _trigger_ reproduces with plain `mouse.wheel` streams, but final judgment on
  momentum feel needs a real trackpad.
- **Fade-integrity probe:** rAF loop
  sampling `getComputedStyle(page).opacity` per frame after a nav click, plus
  timestamped >20ms gap logging. A clean paint-gated fade = first painted
  frame at opacity ~0, then a monotonic full-range ramp; truncation shows as a
  first-nonzero sample already mid-ramp, and stutter as gaps INSIDE the fade
  window. Key diagnostic move: if blocks move WHEN the fade start moves, the
  fade itself is causing them (WebKit layerization/raster at transition start
  — fixed by `will-change` pre-promotion + freezing at opacity 0.001, not 0).
- **Seed planner state before perf probes:** `page.addInitScript` writing
  `critcalc:rotationTabs` into a FRESH context, which the first load migrates
  into IndexedDB once (the e2e `seed` fixture does this) — an empty planner misses whole block classes,
  so seed a saved 4-character rotation.
- **CPU attribution (Chrome only):** CDP `Profiler.start/stop` around the nav
  click (samplingInterval 100µs), then aggregate self/total time per node —
  or bucket samples by 100ms wall-clock windows via `timeDeltas` to attribute
  post-mount blocks. WebKit has no CDP; infer from Chrome + gap timelines.
- **Headless Firefox is functional-only.** Playwright's headless FF renders in
  software (no WebRender compositor): every fade/animation shows 130-260ms rAF
  gaps even on trivial pages. Use it for behavior/DOM assertions; judge FF
  smoothness on real, headed Firefox only.

## Driving the rotation planner

- **Type notation:** `await page.click('.cm-content')` then `page.keyboard.type('Furina E Q > Bennett E Q', { delay: 30 })` — CodeMirror, not a textarea.
- **Slotted names:** `document.querySelectorAll('.sp-char-name')` → the bench cards' character names (desk width only; the narrow form's cards carry no name).
- **Autocomplete popup:** `.cm-tooltip-autocomplete li`.
- **Network watch:** `page.on('request', ...)` — character payloads fetch as `/_app/immutable/chunks/*.js` on first reference (lazy loading, 2026-07-06).
- **Persistence probe:** reload the page — the notation comes back from IndexedDB (the storage session autosaves; `critcalc:rotationTabs` is only the migration's input).
- Screenshot the timeline to confirm bars/summon rows/team-buffs render; panel names alone don't prove the Gantt built.

## Gotchas

- An avatar image that 404s is a real failure: `getAvatar` asks only for files
  in the generated manifest, and `hasAvatar` guards the rest with initials.
- `npm run lint` passes clean on `main`, so treat any lint failure as caused by
  the change under test.
- Kill the preview server by port: `lsof -ti:4998 | xargs kill`. **Always
  restart preview after a rebuild** — a server that survives an in-place
  rebuild can keep serving mixed old/new files: pages load (HTML 200) but
  hashed chunks 404, hydration dies silently, and every probe measures an
  unhydrated page, which gives convincingly wrong numbers. Symptom to watch:
  `pageerror: Importing a module script failed`.
