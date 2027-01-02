# The gates split, 2027-01-02

Branches `fix/escape-during-fade`, then `chore/gates-split` on top of it. Nate watched an e2e run live and asked whether the suite could split into essential safeguards before a merge and a deeper set run now and then, because a run slows the laptop enough that other work has to stop. The split below is Claude's proposal; Nate approved it whole.

## What was measured

One run of each gate: Vitest 35 s, check 12 s, lint 45 s, build 31 s, e2e on both engines 191 s plus its own build. WebKit was 75% of the e2e work (662 of 883 worker-seconds) for the same tests.

About 220 commits between 2026-10-29 and 2027-01-02 mention e2e. Their messages and the round records show flakes, one false error message, and one outdated character count, and no broken feature. A failure fixed before its commit may not have been written down. Before that, the suite did catch a page crash (`genshin-night-palette.md`), and a skipped run let an outdated count reach `main` (`summon-tick-stacks-round.md`).

## What changed

- **The essential set** (`npm run test:e2e:essential`): 15 tests in Chrome and the three save-and-reload tests in WebKit, 16 distinct tests, with three workers instead of five. 61 s with its build, where the full run took about 3 min 40 s.
- **No e2e after every round.** Only the spec for the area that changed; none for data or text.
- **The full suite on GitHub** after every push to `main` (`.github/workflows/e2e.yml`), on a macOS runner, the system the suite is written on. It runs beside the deploy, not before it. Accepted tradeoff: a less common breakage can be live for some minutes.
- **The full suite on the laptop** only before a risky merge. `.claude/rules/e2e.md` lists them.
- **Data checks moved to Vitest** (`builder/lib/facets.test.ts`, "the real roster"): who heals, stacked facets, constellation gates, Stellar links, and the empty uncurated bucket. Two browser tests merged into one. The hand-kept roster and Traveler counts are gone; the fixture counts the index, and `characterIndex.test.ts` already holds the index to the character files.
- **Lint caches** by file content: 45 s the first time, 2.5 s when nothing changed. A type-aware rule can miss a problem caused by another file, so GitHub lints without a cache.
- **One build before a merge, not two:** the e2e run's own build is the build gate.

## Getting the workflow green

The workflow's first run on GitHub failed before any test: the build ran out of memory at the runner's default 2 GB heap (reproduced locally at 2 GB; 3 GB passes). The workflow now sets 4 GB, the laptop's default. The second run passed every Chrome test, but WebKit ran the machine out of graphics memory with two browsers at once (2 failed, 6 passed on retry, 21 minutes). Each browser now has its own machine, WebKit three, one browser at a time. The third run is green in 8 minutes (147 passed), with one WebKit test hitting the same memory error and passing on its retry.

A push of only Markdown or `.claude/` skips the workflow. All of `docs/` can't be skipped, because the build reads the character roles sheet there.

**Is the scene heavy?** Measured by counting its WebGL textures (4 bytes a pixel; the canvas and its copies, and the decoded images kept for a lost context, are extra):

| Screen                         | Plates  | Textures on the landing | On a tool |
| ------------------------------ | ------- | ----------------------- | --------- |
| The e2e suite, 1600×1000 at 1x | 3200 px | 25 MB                   | 31 MB     |
| Mac, 1600×1000 at 2x           | 6400 px | 98 MB                   | 122 MB    |
| Large screen, 2560×1440 at 2x  | 6400 px | 98 MB                   | 154 MB    |
| Phone, 390×844 at 3x           | 6400 px | 98 MB                   | 103 MB    |

Chrome and WebKit agree. So one page's scene does not explain the runner's error. Not tested: whether memory from earlier pages is slow to be released there.

**Phones load 4300 px at most** (`PHONE_PLATE_MAX` in `sceneGL.ts`; `polish/phone-scene-tier`). The phone row above is a full-screen phone: most iPhones in Safari already asked for 4300, while the Plus and Pro Max, most recent Pixels, and the site opened from a home screen icon got 6400. On those, 98 MB of textures become 44 and 222 KB of plates become 127. A new middle size was considered and dropped, since 4300 already looks the same: at 440×956 no pixel moved more than 11 levels of 255. Nate compared them and found them indistinguishable.

## The flaky wishlist test was a real bug

"Wishlisting persists and narrows the roster view" failed 4 of 40 repeated runs: Escape left the Roster open. The character details window had just closed, and its Escape listener sits on the window until its fade ends, so it took the key. Five dialogs had the pattern and all five now ignore keys once they are fading (the trap is in `src/lib/motion.ts`). After: 40 of 40. "Under No repeats, a pick of another team's member takes two clicks" passed 40 of 40 in the same run, so its flake is still unexplained and stays on the to-do list.

## Open

- So far: the run on `5cdec50f` was green with one WebKit retry (memory). The run on `fe67d619` was green with two (memory, and the swap-mode exit test, cause not looked into), after a rerun of one job that never got a machine.
- After about 10 workflow runs with WebKit on Linux, count the red ones that no broken feature caused: a hang on closing, a memory error, or the instrument picker test. More than one: WebKit nightly on Macs, and Chrome after every push.
- The run on `fae0fda7`: no Chrome result at first, because its job waited 15 minutes for a machine and was canceled (rerun). WebKit was green with two retries: the swap-mode exit test again, and "a reload keeps its own rotation editable". The log shows the memory error twice. The Chrome rerun passed, 73 of 73.
- WebKit jobs canceled for want of a Mac, before the move: one on `fe67d619`, and two of three in Chrome's Linux trial below.

## Chrome moves to Linux

Nate asked whether GitHub was worth it, with jobs waiting for machines and a rerun doubling the delay. The waits were all for Macs: in two pushes running, one of the four jobs was canceled after 15 minutes without one, and another waited 10. So the Chrome job runs on `ubuntu-latest` (`chore/e2e-chrome-linux`; Claude's proposal, Nate approved), and WebKit stays on macOS, the nearest to Safari.

The trial run: Chrome had a machine within seconds and finished in 5 min 20 s with lint, 74 passed, no retries. In the same run one WebKit job passed and two were canceled without a Mac, so needing three Macs instead of four does not settle WebKit's waits.

## WebKit moves to Linux too, on a newer Playwright

Nate asked to try it at once rather than after 10 runs (`chore/e2e-webkit-linux`). Same three jobs, one browser each.

- **Playwright 1.61.1, three runs, all red.** Machines came within seconds and there was no memory error, but in 5 of 9 WebKit jobs the browser hung when Playwright closed it after the last test, and the 30 s limit failed the job. Killing it ended the job within half a second each time, so it was stuck, not slow. That rules out microsoft/playwright#44304, which prints the same message.
- The instrument picker test also failed twice in one of those runs: its button never counted as stable. Slow drawing is a guess, not confirmed.
- **Playwright 1.66.1, two runs, both green:** 75 WebKit and 74 Chrome tests, no retries, about 7 minutes each. Why the newer version cures the hang was not looked into.
- On the laptop, 1.66.1 passes the full suite: 149 passed in 3.9 minutes.
- The first regular run, on `0d72c4af`: green in just over 6 minutes, 75 WebKit and 74 Chrome, no retries. It is the first of the 10 to count (§ Open).

Given up: Macs are nearer to what Safari runs on. Playwright's WebKit isn't Safari on either, and the `@save` tests still run in it on the laptop before a merge.

## A test for the saved wish history

`e2e/tracker.spec.ts` (branch `test/tracker-history`): import a made-up export, reload, add a later export that overlaps it, reload. It covers what Vitest can't: the browser's own unzipping and database, and the page that joins the tested parts. With five copies running at once it took about 5 s each in Chrome and 11 to 14 s in WebKit, and passed 5 of 5 in both.

- **Full suite only.** Claude first proposed it for the essential set. Nate pointed out that most histories are also kept by Paimon.moe and in the player's own export, so a failure is rarely a real loss.
- **The ICD timeline's handoff to the Gauge explorer left the essential set** (Nate: not essential). It stays in the full suite. The set is now 14 tests in Chrome and the three in WebKit, 15 distinct.
- The file comes from the writer behind Help's Tracker shots, which now compresses its parts as a real spreadsheet does.
