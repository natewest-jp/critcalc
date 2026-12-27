# A character that won't load says so (2026-12-27)

Branch `fix/stale-tab-character-load`. After the Linnea deploy, Nate typed `Linnea E` on the live site and got her slot with no swap and no actions. Her data was fine. The planner downloads a character's file on first use, a deploy renames each file that changed, and the old name answers 404, so a tab opened before the deploy could not load her and said nothing. Reproduced on the live site by answering her file with a 404.

## What it does now

- **The site was updated** (the file is a 404): a banner, "critcalc has been updated. Reload the page to load Linnea.", with Reload. The button saves the last edits first. It never reloads by itself, which could interrupt an edit.
- **The connection failed** (anything else): one quiet retry after a second, then "Linnea couldn't be loaded. Check your connection and try again." An edit to the rotation or the connection coming back tries again, and the banner leaves once she loads.
- Both are warnings that can be put away, on every surface that loads a character: the planner, the Builder's card, and the coverage page. The copy is Nate's approval of Claude's draft; the Japanese and Chinese lines are Claude's.

## Why the files are fetched now

They were `import()`ed as code chunks. Chromium and WebKit both remember a failed import for the life of the page, so a second try fails even when the file is back (tested), and the error doesn't say whether the file was missing or the network was. `loadCharacter` fetches the JSON by its hashed URL (`?url`) instead. Linnea's file is 10.9 KB compressed, against 10.6 KB as a chunk. `loadCharacter` no longer rejects.

## Found on the way

On a phone, the planner's character strip covered any banner under the toolbar, words and button both. That included "Open in another tab" and "Couldn't save your changes". The toolbar's layer now goes above the strip while a banner shows (`ToolStack.svelte`).

## Left

- A tab opened before this deploy still runs the old code, so it stays silent until it is reloaded.
- Other code chunks loaded on demand (a dialog, a Help chapter) can go missing the same way. Help chapters already say so, with the connection wording.
