# The language button: a new mark, and hidden per language (2026-12-02)

Branch `polish/language-icon`.

## The mark

Nate redrew the language icon (`assets-src/tools/language.svg`), a translate mark in place of the
book, inlined in `TopBar.svelte` as the book was. It measured 0.73 luminous ink per height² against
the book's 0.50, and is as wide as it is tall, so the book's size (×1.10 of the disc) would have
outweighed Help beside it. Claude proposed ×0.90 (the book's 92% of parity) and a side bearing of 0;
Nate tuned the size to ×0.94.

## Hiding it

Nate asked whether a reader could hide the button once they had their language, and whether the
locale living in the path could strand them. It cannot: Settings always offers the language, and
nothing redirects by the browser's language. Claude recommended Nate's own second option, a hide per
language (`siteSettings.hideLangButtonIn`, in localStorage as a taste of this browser rather than a
profile's document), so a page in any other language shows the button again.

- **Each language's second line, in that language** (Nate: a Japanese reader on an English page
  would not read an English line). "and hide this button while reading in X" switches and hides;
  under the current language it hides in place. Shown only for a language whose pages show the
  button. Pointing at the second line lights the pair as one block (Nate: otherwise it was not
  clear the line switches too).
- **A notice** says where to get it back, in the target language (Claude's addition, approved).
- **Settings:** Show the language button in the top bar, and its note.
- **No flash:** `app.html` marks `<html>` before the first paint; `TopBar` keeps the mark in step.
- Rejected: remembering the language and redirecting to it, since shared links and search results
  would open in another language than they say, with a flash on every load of a static page.

Checked on the production build: the Chinese line from `/ja` lands on `/zh` with `<html>` marked
before the bar arrived, the button hidden, and the notice in Chinese; Settings shows it again;
hiding in place on `/ja` toasts in Japanese and survives a reload. Nate looked at it.

The full suite on both engines: 146 passed, with one flaky Chrome test that fails on `main` too
(the scene's image decode; queued in `docs/todo.md`).
