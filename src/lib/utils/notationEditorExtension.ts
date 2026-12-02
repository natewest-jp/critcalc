/**
 * src/lib/utils/notationEditorExtension.ts
 *
 * CodeMirror extension bundle for the KQM rotation notation editor.
 *
 * Provides:
 *   - Syntax highlighting via a ViewPlugin that runs tokenizeNotation over the
 *     document and maps each TokenKind to a CSS mark class
 *   - Paste interception: normalizes line endings, superscripts, and separator spacing
 *   - Character name autocomplete
 *   - Editor theme: structural styles + token colors, injected by CodeMirror
 *   - History (undo/redo) and standard keybindings
 *
 * Usage:
 *   const extensions = buildNotationExtensions(onChange);
 */

import { notices } from '$lib/notices.svelte';
import {
	EditorView,
	ViewPlugin,
	Decoration,
	placeholder,
	type DecorationSet,
	type ViewUpdate,
	keymap,
	tooltips,
	hoverTooltip,
	WidgetType
} from '@codemirror/view';
import { EditorState, Prec, StateEffect, StateField, type Extension } from '@codemirror/state';
import { history, historyKeymap, defaultKeymap } from '@codemirror/commands';
import {
	autocompletion,
	completionKeymap,
	completionStatus,
	startCompletion,
	type CompletionContext,
	type CompletionResult
} from '@codemirror/autocomplete';
import { tokenizeNotation, MAX_NOTATION_CHARS, type Token, type TokenKind } from './tokenizer';
import { turnAt } from './notationKeys';
import { halfWidthChanges, halfWidthNotation } from './notationWidth';
import { flagNotation, flagSeverity, type NotationFlag } from './notationFlags';
import { seatsField } from './notationSeats';
import { get } from 'svelte/store';
import { travelerTwin, twinRoutes } from '$lib/travelerTwin.svelte';
import { getLocale } from '$lib/paraglide/runtime';
import { getLoadedCharacter } from '$lib/data/characterData';
import { characterName } from '$lib/i18n/gameNames';
import { abilityName } from '$lib/i18n/abilityNames';
import { tokenHint } from './notationKeys';
import {
	searchCharacterIndex,
	searchTwinNames,
	getIndexEntryByDisplayName
} from '$lib/data/characterLookup';
import {
	isForeignName,
	isImeKey,
	segmentHeadAt,
	suggestNotationNames
} from '$lib/i18n/notationNames';
import { elementPalette } from './elementColors';
import { resolveActionElement, type NormalActionKind } from './actionElement';
import type { Element } from '$lib/types/ability';
import type { WeaponType } from '$lib/types/weapon';
import type { NotationTint } from '$lib/timeline/notationTints';
import { m } from '$lib/paraglide/messages';

// ---------------------------------------------------------------------------
// Token → CSS class map
// ---------------------------------------------------------------------------

const TOKEN_CLASS: Partial<Record<TokenKind, string>> = {
	character: 'rp-tok-char',
	separator: 'rp-tok-sep',
	Q: 'rp-tok-Q',
	E: 'rp-tok-E',
	time: 'rp-tok-time',
	'unset-time': 'rp-tok-unset',
	optional: 'rp-tok-optional',
	label: 'rp-tok-label',
	'stack-assert': 'rp-tok-stack',
	// Planner-only metadata like a stack count, so the same subordinate register.
	'bar-length': 'rp-tok-stack',
	'or-alt': 'rp-tok-or-alt',
	unknown: 'rp-tok-unknown'
};

// ---------------------------------------------------------------------------
// Element-tint resolution (character-aware highlighting)
// ---------------------------------------------------------------------------

/**
 * Element color to tint an action token with, or null when the token is not an
 * *elemental* attack for the segment's character (a physical normal, a character
 * whose name doesn't resolve, a non-elemental action). E/Q always carry the
 * character's element; N/C/P go through `resolveActionElement` — the same
 * infusion rule the parser stamps onto action events and hits.
 *
 * Uses the palette's saturated `main` tone (the element's identity color, same
 * as the timeline bars) — the pale `hi` slot read too faint on the dark
 * composer.
 *
 * The character is resolved from the eager identity index (element + weapon),
 * which the editor can read synchronously per keystroke; it passes no infusion
 * to the shared rule (it does not run the parser's stance state machine).
 * ↻ 2026-09-24: this is now only the FALLBACK — the PARSE's answer
 * (`resolvedTints`, below) wins wherever it has one, which is what makes a
 * stance or granted infusion tint here the way the active row does. The guess
 * still covers the token being typed until the next parse lands, and any token
 * the parse did not take.
 */
function elementTintForToken(
	tok: Token,
	element: Element | null,
	weapon: WeaponType | null
): string | null {
	if (!element) return null;
	if (tok.kind === 'Q' || tok.kind === 'E') return elementPalette(element).main;
	// N/C/P are 'label' kind (bracket groups like `3[C]` are also 'label' but
	// carry a numeric/bracket prefix, so the exact patterns below skip them).
	if (tok.kind !== 'label') return null;
	const t = tok.text;
	const kind: NormalActionKind | null = /^N\d*$/.test(t)
		? 'normal'
		: /^s?C\d*$/.test(t)
			? 'charged'
			: /^[lh]?P$/.test(t)
				? 'plunge'
				: null;
	if (!kind) return null;
	const el = resolveActionElement(kind, t, weapon ?? undefined, element, undefined);
	return el ? elementPalette(el).main : null;
}

// ---------------------------------------------------------------------------
// Resolved tints — what the PARSE decided per token (notation-follows-chart)
// ---------------------------------------------------------------------------

/**
 * The timeline hands the editor the element the chart resolved for each token
 * (`$lib/timeline/notationTints`). ⚓ It WINS over the text-only guess above
 * wherever it has an answer, including `null` (physical / no hit), which clears
 * the guess rather than falling back to it.
 *
 * ⚠ `doc` is the text that was PARSED. A tint list for any other text is stale
 * and refused — the parse can land a beat after a keystroke, and a range from
 * the old text would color the wrong characters.
 */
export const setResolvedTints = StateEffect.define<{ doc: string; tints: NotationTint[] }>();

/**
 * The accepted tints, kept honest across edits until the next parse arrives:
 * every range is MAPPED through each change, and a range the change touched is
 * dropped — the token being typed falls back to the guess for the frame or so
 * until the parse catches up, and everything else keeps its color (no flash).
 */
type ResolvedTints = {
	tints: NotationTint[];
	/** A list for text the editor does not hold YET — held until it does. ⚠ The
	 *  timeline's effect and the editor's own `setValue` (a tab switch, a bench
	 *  edit) run in the same flush in no promised order, so the parse of the
	 *  incoming text can arrive a moment before the text itself. */
	pending: { doc: string; tints: NotationTint[] } | null;
};

const resolvedTints = StateField.define<ResolvedTints>({
	create: () => ({ tints: [], pending: null }),
	update(value, tr) {
		const doc = () => tr.state.doc.toString();
		for (const e of tr.effects) {
			if (!e.is(setResolvedTints)) continue;
			return e.value.doc === doc()
				? { tints: e.value.tints, pending: null }
				: { tints: value.tints, pending: e.value };
		}
		if (!tr.docChanged) return value;
		if (value.pending && value.pending.doc === doc())
			return { tints: value.pending.tints, pending: null };
		const tints: NotationTint[] = [];
		for (const t of value.tints) {
			if (tr.changes.touchesRange(t.from, t.to)) continue;
			tints.push({ ...t, from: tr.changes.mapPos(t.from, 1), to: tr.changes.mapPos(t.to, -1) });
		}
		return { tints, pending: value.pending };
	}
});

// ---------------------------------------------------------------------------
// The picked token — what the inspector is showing (inspector round, 2026-10-23)
// ---------------------------------------------------------------------------

/**
 * The source range of the cast the inspector has open, so the token that made
 * it wears the chart's selected ring too: the chart and the text point at each
 * other. `doc` travels for the tints' reason — a range for other text is
 * stale — and `null` clears it.
 */
export const setPickedRange = StateEffect.define<{
	doc: string;
	range: { from: number; to: number } | null;
}>();

const pickedMark = Decoration.mark({ class: 'rp-tok-picked' });

/** Mapped through edits like the tints; an edit that touches it drops it
 *  (the next parse re-resolves the pick, or the pick is gone). */
const pickedRange = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update(value, tr) {
		for (const e of tr.effects) {
			if (!e.is(setPickedRange)) continue;
			const r = e.value.range;
			if (!r || e.value.doc !== tr.state.doc.toString() || r.to <= r.from) return Decoration.none;
			return Decoration.set([pickedMark.range(r.from, r.to)]);
		}
		if (!tr.docChanged) return value;
		let touched = false;
		value.between(0, tr.startState.doc.length, (from, to) => {
			if (tr.changes.touchesRange(from, to)) touched = true;
		});
		return touched ? Decoration.none : value.map(tr.changes);
	},
	provide: (f) => EditorView.decorations.from(f)
});

// ---------------------------------------------------------------------------
// Syntax highlight plugin
// ---------------------------------------------------------------------------

/** Squiggle class per flag register — see notationFlags for what separates them.
 *  The warning one is the tokenizer's existing unrecognized-token treatment,
 *  reused rather than twinned: an unresolvable NAME and an unrecognized TOKEN
 *  are the same sentence to the reader ("this didn't parse"), so they must not
 *  arrive in two different colors. */
const FLAG_CLASS = {
	warning: 'rp-tok-unknown',
	provisional: 'rp-flag-approx'
} as const;

/**
 * True when the caret sits inside (or immediately after) a range — WE DO NOT
 * LINT THE WORD YOU ARE TYPING.
 *
 * Only the unresolvable-name flag needs this, and it needs it badly: a name is
 * typed one letter at a time and every prefix of it resolves to nobody, so
 * without the suppression the squiggle fires under the cursor for the whole
 * time the autocomplete popup is offering to finish the word. The approximation
 * flags ride short, complete tokens (`hE`, `sQ`) and are steady enough to show
 * as you type.
 */
function caretInside(view: EditorView, from: number, to: number): boolean {
	for (const range of view.state.selection.ranges) {
		if (range.head >= from && range.head <= to) return true;
	}
	return false;
}

const notationHighlight = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;

		constructor(view: EditorView) {
			this.decorations = this.build(view);
		}

		update(update: ViewUpdate) {
			// ⚠ selectionSet MATTERS, not just docChanged: the name-flag suppression
			// above reads the caret, so moving off a half-typed name has to be able
			// to bring its squiggle back (and moving onto one, take it away).
			if (
				update.docChanged ||
				update.selectionSet ||
				// ✕ or Clear can free a seat without touching the text (§8.1).
				update.startState.field(seatsField, false) !== update.state.field(seatsField, false) ||
				update.startState.field(resolvedTints).tints !== update.state.field(resolvedTints).tints
			)
				this.decorations = this.build(update.view);
		}

		build(view: EditorView): DecorationSet {
			const doc = view.state.doc.toString();
			const tokens = tokenizeNotation(doc);
			// Flags keyed by their exact source range, so a token can pick up its
			// own without a scan. A bracket-inner flag (`2[hE]`) has no top-level
			// token to attach to and is emitted as its own nested mark below.
			const flags = new Map<string, NotationFlag>();
			// The profile's twin only where the other one is a what-if (a real
			// profile's own rotation). Read per build: a profile switch opens
			// another document, which rebuilds.
			const profileTwin = twinRoutes() ? get(travelerTwin) : null;
			for (const flag of flagNotation(
				doc,
				view.state.field(seatsField, false)?.seats,
				profileTwin
			)) {
				if (flag.reason === 'unknown-character' && caretInside(view, flag.from, flag.to)) continue;
				flags.set(`${flag.from}:${flag.to}`, flag);
			}

			// ⛔ NOT a RangeSetBuilder any more. It requires ranges added in source
			// order and cannot take a mark NESTED inside one already added — which
			// is exactly what a flag inside a bracket repeat group is. Decoration.set
			// with sort:true accepts both.
			const ranges: ReturnType<Decoration['range']>[] = [];
			// The parse's answers, keyed like the flags. Consumed as tokens claim
			// them; what is left sits inside a bracket group (below).
			const resolved = new Map<string, Element | null>();
			for (const t of view.state.field(resolvedTints).tints)
				resolved.set(`${t.from}:${t.to}`, t.element);
			// Segment's caster element/weapon — reset at each character token, which
			// always opens a segment, and carried across its action tokens.
			let curElement: Element | null = null;
			let curWeapon: WeaponType | null = null;
			for (const tok of tokens) {
				if (tok.kind === 'character') {
					const entry = getIndexEntryByDisplayName(tok.text);
					curElement = entry?.element ?? null;
					curWeapon = entry?.weapon ?? null;
				}
				const cls = TOKEN_CLASS[tok.kind];
				if (!cls) continue;
				const key = `${tok.from}:${tok.to}`;
				const flag = flags.get(key);
				flags.delete(key);
				let tint: string | null;
				if (resolved.has(key)) {
					const el = resolved.get(key) ?? null;
					resolved.delete(key);
					tint = el ? elementPalette(el).main : null;
				} else tint = elementTintForToken(tok, curElement, curWeapon);
				const attributes: Record<string, string> = {};
				// Element-bearing tokens keep their structural class (padding/weight)
				// and override just the color inline with the caster's bright tint.
				if (tint) attributes.style = `color:${tint}`;
				if (flag) attributes.title = flag.message;
				const className = flag ? `${cls} ${FLAG_CLASS[flagSeverity(flag.reason)]}` : cls;
				ranges.push(
					Decoration.mark(
						Object.keys(attributes).length ? { class: className, attributes } : { class: className }
					).range(tok.from, tok.to)
				);
			}
			// A resolved tint that matched no top-level token is an input INSIDE a
			// bracket group (`3[N1 C]`) — the group is one token to the tokenizer,
			// so these color its inner tokens as nested marks, which the text-only
			// guess never could.
			for (const [key, el] of resolved) {
				if (!el) continue;
				const [from, to] = key.split(':').map(Number);
				ranges.push(
					Decoration.mark({ attributes: { style: `color:${elementPalette(el).main}` } }).range(
						from,
						to
					)
				);
			}
			// Whatever is left never matched a top-level token: a cast inside a
			// bracket group. It nests inside that group's own mark.
			for (const flag of flags.values()) {
				ranges.push(
					Decoration.mark({
						class: FLAG_CLASS[flagSeverity(flag.reason)],
						attributes: { title: flag.message }
					}).range(flag.from, flag.to)
				);
			}
			return Decoration.set(ranges, true);
		}
	},
	{ decorations: (v) => v.decorations }
);

// ---------------------------------------------------------------------------
// The turn you are in, and the faces (the key row's round, ⚓ Nate 2026-12-01)
// ---------------------------------------------------------------------------

/** 🎛️ How strongly the current turn's band carries its character's element,
 *  as a percent mixed into transparent. */
const TURN_WASH = 12;
/** 🎛️ The band's corner radius, px (tune(nate) 2026-12-02: 1, was 3). */
const TURN_RADIUS = 1;
/** 🎛️ A name's gloss: its size, px; how far it drops toward the name, px
 *  (⚓ Nate 2026-12-01: 1, to hug it); and its ink, % of --muted. */
const GLOSS_SIZE = 9;
const GLOSS_DROP = 1;
const GLOSS_INK = 70;

const turnBand = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;
		constructor(view: EditorView) {
			this.decorations = this.build(view);
		}
		update(u: ViewUpdate) {
			if (u.docChanged || u.selectionSet || u.focusChanged) this.decorations = this.build(u.view);
		}
		build(view: EditorView): DecorationSet {
			const doc = view.state.doc.toString();
			const sel = view.state.selection.main;
			const pos = !view.hasFocus && sel.empty && sel.head === 0 ? doc.length : sel.head;
			// Before the box has focus its caret rests at 0, where the key row
			// types at the end instead (NotationKeys' `restsAtStart`), so the band
			// reads the end too, and the lit seat key and the band agree.
			const turn = turnAt(doc, pos);
			const element = turn ? getIndexEntryByDisplayName(turn.name)?.element : null;
			if (!turn || !element) return Decoration.none;
			return Decoration.set([
				Decoration.mark({
					class: 'rp-turn',
					attributes: { style: `--rp-turn:${elementPalette(element).main}` }
				}).range(turn.from, turn.to)
			]);
		}
	},
	{ decorations: (v) => v.decorations }
);

/**
 * A name's gloss (⚓ Nate 2026-12-01, in place of a face): on a page in another
 * language, the game's name for the character sits small over the notation's,
 * so 班尼特 reads over Bennett. Drawn by CSS from `data-gloss` (`.rp-gloss`),
 * so the text and the caret are untouched; the box's line height
 * (`--rp-notation-lh`, RotationTimeline) makes the room.
 */
const nameGlosses = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;
		constructor(view: EditorView) {
			this.decorations = this.build(view);
		}
		update(u: ViewUpdate) {
			if (u.docChanged) this.decorations = this.build(u.view);
		}
		build(view: EditorView): DecorationSet {
			if (getLocale().startsWith('en')) return Decoration.none;
			const glosses: ReturnType<Decoration['range']>[] = [];
			for (const t of tokenizeNotation(view.state.doc.toString())) {
				if (t.kind !== 'character') continue;
				const id = getIndexEntryByDisplayName(t.text)?.id;
				const gloss = id ? characterName(id) : null;
				if (!gloss || gloss === t.text) continue;
				glosses.push(
					Decoration.mark({ class: 'rp-gloss', attributes: { 'data-gloss': gloss } }).range(
						t.from,
						t.to
					)
				);
			}
			return Decoration.set(glosses);
		}
	},
	{ decorations: (v) => v.decorations }
);

// ---------------------------------------------------------------------------
// Hints and the key row's preview (the key row's round, ⚓ Nate 2026-12-01)
// ---------------------------------------------------------------------------

/**
 * A token, named in the page's language on hover: a skill or burst by the
 * game's own name for it, and an attack, a wait or a repeat by the key row's
 * word (a name has its gloss). The notation stays KQM; the hint is how a
 * player who reads Chinese or Japanese finds their way in it. A flagged
 * token keeps its flag's own title instead.
 */
const tokenHints = hoverTooltip((view, pos) => {
	const doc = view.state.doc.toString();
	const hint = tokenHint(doc, pos);
	if (!hint) return null;
	const profileTwin = twinRoutes() ? get(travelerTwin) : null;
	const seats = view.state.field(seatsField, false)?.seats;
	if (flagNotation(doc, seats, profileTwin).some((f) => f.from <= hint.from && hint.to <= f.to))
		return null;
	const entry = hint.name ? getIndexEntryByDisplayName(hint.name) : null;
	let word: string | null = null;
	let detail: string | null = null;
	switch (hint.kind) {
		// A name has its gloss over it instead.
		case 'skill':
		case 'burst': {
			const data = entry ? getLoadedCharacter(entry.id) : null;
			const ability = data?.abilities.find((a) => a.abilityType === hint.kind);
			if (entry && ability) word = abilityName(entry.id, ability.name);
			if (hint.hold) detail = m.planner_key_hold_e();
			break;
		}
		case 'normal':
			word = m.planner_key_normal();
			break;
		case 'charged':
			word = m.planner_key_charged();
			break;
		case 'plunge':
			word = m.planner_key_plunge();
			break;
		case 'dash':
			word = m.planner_key_dash();
			break;
		case 'wait':
			word = m.planner_key_wait();
			break;
		case 'repeat':
			word = m.planner_key_repeat();
			break;
	}
	if (!word) return null;
	return {
		pos: hint.from,
		end: hint.to,
		above: true,
		create() {
			const dom = document.createElement('div');
			dom.className = 'rp-hint';
			const w = document.createElement('span');
			w.className = 'rp-hint-word';
			w.textContent = word;
			dom.append(w);
			if (detail) {
				const d = document.createElement('span');
				d.className = 'rp-hint-detail';
				d.textContent = detail;
				dom.append(d);
			}
			return { dom };
		}
	};
});

/**
 * What a key would do, shown while the pointer rests on it (desk only): the
 * text it would type, ghosted at its place, and what it would replace, faded.
 * Any edit or caret move drops it; the key row asks again.
 */
export const setKeyPreview = StateEffect.define<{
	from: number;
	to: number;
	insert: string;
} | null>();

class GhostText extends WidgetType {
	constructor(readonly text: string) {
		super();
	}
	eq(other: GhostText) {
		return other.text === this.text;
	}
	toDOM() {
		const span = document.createElement('span');
		span.className = 'rp-ghost';
		span.textContent = this.text;
		return span;
	}
}

const keyPreview = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update(value, tr) {
		for (const e of tr.effects) {
			if (!e.is(setKeyPreview)) continue;
			const p = e.value;
			if (!p) return Decoration.none;
			const parts: ReturnType<Decoration['range']>[] = [];
			if (p.to > p.from) parts.push(Decoration.mark({ class: 'rp-ghost-out' }).range(p.from, p.to));
			if (p.insert)
				parts.push(Decoration.widget({ widget: new GhostText(p.insert), side: 1 }).range(p.to));
			return Decoration.set(parts, true);
		}
		return tr.docChanged || tr.selection ? Decoration.none : value;
	},
	provide: (f) => EditorView.decorations.from(f)
});

// ---------------------------------------------------------------------------
// Paste handler
// ---------------------------------------------------------------------------

// Superscript digit characters used as KQM footnote markers (⁰¹²³⁴⁵⁶⁷⁸⁹)
const SUPERSCRIPT_RE = /[\u00B2\u00B3\u00B9\u2070\u2074-\u2079]+/g;

/**
 * Minimal paste normalization:
 *   1. Strip superscript footnote markers (¹²³…) common in KQM documents
 *   2. Collapse line breaks to spaces (pasting multi-line from a guide)
 *   3. Ensure spaces around '>' so segments split cleanly
 * after making full-width notation ASCII (`halfWidthNotation`), so a line
 * written in Japanese input pastes as plain notation.
 */
function normalizePaste(raw: string): string {
	return halfWidthNotation(raw)
		.replace(SUPERSCRIPT_RE, '')
		.replace(/[\r\n]+/g, ' ')
		.replace(/\s*>\s*/g, ' > ')
		.trim();
}

const pasteHandler = EditorView.domEventHandlers({
	paste(event, view) {
		event.preventDefault();
		const raw = event.clipboardData?.getData('text') ?? '';
		const normalized = normalizePaste(raw);
		const sel = view.state.selection.main;
		view.dispatch({
			changes: { from: sel.from, to: sel.to, insert: normalized },
			selection: { anchor: sel.from + normalized.length },
			// Named, so the read-only filter refuses it like any other input,
			// and the editor can offer the notation names for what it brought.
			userEvent: 'input.paste'
		});
		return true;
	}
});

/**
 * Full-width notation typed in Japanese input (Ｅ, ＞, the ideographic space)
 * becomes ASCII as it lands (`notationWidth.ts`), in the same transaction, so
 * one ⌘Z undoes both. Never during a composition: rewriting the IME's
 * provisional text breaks it. `imeGuard` folds what a composition commits.
 */
const halfWidthOnInput = EditorState.transactionFilter.of((tr) => {
	if (!tr.docChanged || !tr.isUserEvent('input.type') || tr.isUserEvent('input.type.compose'))
		return tr;
	const changes = halfWidthChanges(tr.newDoc.toString());
	return changes.length ? [tr, { changes, sequential: true }] : tr;
});

/** Fold the document's full-width notation now, as one input edit. */
function foldHalfWidth(view: EditorView): void {
	const changes = halfWidthChanges(view.state.doc.toString());
	if (changes.length) view.dispatch({ changes, userEvent: 'input.type' });
}

// ---------------------------------------------------------------------------
// Character name autocomplete
// Mirrors the old textarea logic: only completes the first token in a segment
// (before any whitespace), requires ≥2 characters typed. A name in another
// language goes to foreignNameCompletion, which has its own rules.
// ---------------------------------------------------------------------------

function characterCompletionSource(context: CompletionContext): CompletionResult | null {
	// The first word of the caret's segment; null once past it.
	const head = segmentHeadAt(context.state.doc.toString(), context.pos);
	if (!head) return null;
	if (isForeignName(head.text)) return foreignNameCompletion(context, head);
	const trimmed = head.text;
	if (trimmed.length < 2) return null;

	// A Traveler's twin names (`Anemo Lumine`) are offered only when typed.
	const names = [
		...searchCharacterIndex(trimmed).map((c) => c.displayName),
		...searchTwinNames(trimmed)
	];
	if (names.length === 0) return null;

	return {
		from: head.from,
		options: names.map((name) => ({
			label: name,
			// Append a space so the user can immediately type the first action token
			apply: name + ' '
		})),
		// Keep the completion open while typing non-whitespace
		validFor: /^\S*$/
	};
}

/**
 * A name typed in another language (胡桃, フリーナ), offered as the name
 * notation uses (`$lib/i18n/notationNames`). The list shows the notation name
 * with the typed language's beside it, and picking it replaces the word; the
 * word is never replaced unasked.
 *
 * ⚠️ AN IME COMPOSES BEFORE IT COMMITS. While a Japanese player composes, the
 * document holds the provisional text, and CodeMirror asks this source on
 * every keystroke of it. Answering then would flash suggestions for kana the
 * player is still converting, so nothing is offered until `compositionend`,
 * which asks again (`imeGuard`). English keeps answering mid-composition: an
 * Android keyboard composes every Latin word.
 */
function foreignNameCompletion(
	context: CompletionContext,
	head: { from: number; text: string }
): CompletionResult | null {
	if (context.view?.compositionStarted) return null;
	const found = suggestNotationNames(head.text);
	if (found.length === 0) return null;
	// Replace the whole word, past the caret too, and don't double a space
	// that is already there.
	const doc = context.state.doc;
	let to = context.pos;
	while (to < doc.length && !/[\s>]/.test(doc.sliceString(to, to + 1))) to++;
	const spaced = /\s/.test(doc.sliceString(to, to + 1));
	const section = m.planner_name_in_notation();
	return {
		from: head.from,
		to,
		options: found.map((s) => ({
			label: s.notation,
			detail: s.native,
			apply: s.notation + (spaced ? '' : ' '),
			section
		})),
		// The match is ours (the typed word is not the label's start), so
		// CodeMirror neither filters nor reorders, and asks again per keystroke.
		filter: false
	};
}

/**
 * The composer's half of the IME rule above. On `compositionend` the
 * committed text's full-width notation is folded, and the source is asked
 * again, since its answer during the composition was nothing. A key
 * the IME owns (Enter or Tab confirming a conversion) is kept from the
 * completion keymap, so confirming 胡桃 never also accepts Hu Tao. The key is
 * not prevented, so the IME still gets it.
 */
function imeGuard(): Extension {
	let endedAt = -Infinity;
	return [
		EditorView.domEventHandlers({
			compositionend(_event, view) {
				endedAt = Date.now();
				// Later, so CodeMirror has read the committed text first (Safari
				// fires this before the final change lands).
				setTimeout(() => {
					if (view.compositionStarted) return;
					// What the composition committed, in full-width forms (Ｅ, ＞).
					foldHalfWidth(view);
					const head = segmentHeadAt(view.state.doc.toString(), view.state.selection.main.head);
					if (head && isForeignName(head.text) && !view.compositionStarted) startCompletion(view);
				}, 20);
				return false;
			}
		}),
		Prec.highest(
			EditorView.domEventHandlers({
				keydown(event, view) {
					if (event.key !== 'Enter' && event.key !== 'Tab') return false;
					if (completionStatus(view.state) !== 'active') return false;
					return isImeKey(event, view.compositionStarted, Date.now() - endedAt);
				}
			})
		)
	];
}

// ---------------------------------------------------------------------------
// Editor theme
// All styles injected directly by CodeMirror so they bypass Svelte scoping.
// Structural styles mirror the old .rp-notation textarea exactly.
// ---------------------------------------------------------------------------

/** The NOTIONAL ground the editor's dimmed tokens mix against.
 *
 *  ↻ 2026-08-11: the composer stopped painting a ground of its own. It used to
 *  be `mix(#000 40%, --rp-chart-bg)` — the chart well sunk a step darker — back
 *  when it sat inside an opaque panel; it is a translucent .field on the bare
 *  scene now (⚓ Nate). So this is a REFERENCE rather than a paint, the same
 *  role --rp-chart-bg plays for the bars: the dimmed tokens still need a known
 *  ground because an alpha TEXT color renders display-dependently on P3 (the
 *  alpha-compositing law, brightness round 2026-07-31), and a field of
 *  --fill-rest over the dimmed scene composites to within ~15 levels of this.
 *  ⚠ If the field's fill ever moves far from the chart ground, re-ground these
 *  — the tokens will go muddy long before anything errors. */
// ↻ 2026-12-01: a ground that paints itself under the box says so through
// `--rp-composer-ground` (the phone's open dock, opaque slate): mixed toward the
// chart's dark well there, the separators came out darker than the dock and
// vanished (⚓ Nate, on his phone).
const COMPOSER_BG = 'var(--rp-composer-ground, var(--rp-chart-bg, #15151c))';
/** A dimmed rung of the context's secondary voice, on the composer ground.
 *  ↻ 2026-08-05 (archetype consistency pass): these were `rgba(255,255,255,α)`
 *  and a literal cool near-white (#e8e8f0) — the last of the pre-archetype
 *  palette inside the planner. The composer sat in a parchment-on-navy frame
 *  rendering its text in cool white, which read as a different application.
 *  The alphas map 1:1 onto mixes of --muted so the token hierarchy is
 *  unchanged; only the hue allegiance moved. */
const dim = (pct: number) => `color-mix(in srgb, var(--muted) ${pct}%, ${COMPOSER_BG})`;

const notationTheme = EditorView.theme({
	// The current turn: its element, faint, behind its run of tokens. Cloned
	// per line, so a turn that wraps keeps its ends on every line.
	'.rp-turn': {
		background: `color-mix(in srgb, var(--rp-turn) ${TURN_WASH}%, transparent)`,
		borderRadius: `${TURN_RADIUS}px`,
		boxDecorationBreak: 'clone',
		WebkitBoxDecorationBreak: 'clone'
	},
	// A token's hint: the word in the page's language, a detail beneath.
	'.cm-tooltip:has(> .rp-hint)': {
		minWidth: '0',
		padding: '4px 8px'
	},
	'.rp-hint': {
		display: 'flex',
		flexDirection: 'column',
		gap: '2px',
		fontFamily: 'var(--font-body)',
		fontSize: 'var(--fs-sm)',
		color: 'var(--text)',
		whiteSpace: 'nowrap'
	},
	'.rp-hint-detail': {
		color: 'var(--muted)'
	},
	// The key row's preview: what a key would type, ghosted; what it would
	// replace, faded.
	'.rp-ghost': {
		color: 'color-mix(in srgb, var(--text) 45%, transparent)',
		whiteSpace: 'pre'
	},
	'.rp-ghost-out': {
		opacity: '0.35'
	},
	// A name's gloss, centred over it in the line's upper leading.
	'.rp-gloss': {
		position: 'relative'
	},
	'.rp-gloss::before': {
		content: 'attr(data-gloss)',
		position: 'absolute',
		left: '50%',
		bottom: `calc(100% - ${GLOSS_DROP}px)`,
		transform: 'translateX(-50%)',
		fontFamily: 'var(--font-body)',
		fontSize: `${GLOSS_SIZE}px`,
		lineHeight: '1',
		color: `color-mix(in srgb, var(--muted) ${GLOSS_INK}%, transparent)`,
		whiteSpace: 'nowrap',
		pointerEvents: 'none'
	},
	// Container — the notation field, ⚓ styled as the filter rail's search box
	// (2026-08-11): --fill-rest over an inset 1px ring, full width, sitting
	// directly on the scene with no panel around it. That is `.field` in
	// app.css, transcribed rather than imported because CodeMirror's theme has
	// to inject its own CSS.
	// ⛔ It is NOT a bordered box any more: `border` → `box-shadow` inset, which
	// is what .field uses so the ring traces the input rather than adding a
	// layout edge. The three-state border (Nate 2026-07-19: resting line, hover
	// accent 50%, focused back to resting) survives as the ring's color.
	// ⚠ Metrics are mirrored by .rp-notation-placeholder in
	// RotationTimeline.svelte (the pre-chunk-load stand-in) — keep in lockstep,
	// or the editor visibly jumps when the lazy chunk lands.
	'&': {
		background: 'var(--fill-rest)',
		border: 'none',
		boxShadow: 'inset 0 0 0 1px var(--border)',
		borderRadius: 'var(--r-sm)',
		fontSize: '13px',
		fontFamily: 'var(--font-mono)',
		// ⚠ One knob for the editor, its pre-load stand-in and the one-line
		// box's padding (RotationTimeline): a name's gloss needs the room.
		lineHeight: 'var(--rp-notation-lh, 1.6)',
		color: 'var(--text)',
		width: '100%',
		boxSizing: 'border-box',
		cursor: 'text',
		transition: 'box-shadow var(--t-snap), background var(--t-snap)'
	},
	'&:hover': {
		boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent)'
	},
	'&.cm-focused, &.cm-focused:hover': {
		outline: 'none',
		boxShadow: 'inset 0 0 0 1px var(--border)'
	},
	'.cm-placeholder': {
		color: dim(55)
	},
	// Inner scroller / content
	'.cm-scroller': {
		fontFamily: 'inherit',
		lineHeight: 'inherit',
		overflow: 'auto'
	},
	'.cm-content': {
		padding: '10px 12px',
		caretColor: 'var(--text)'
	},
	'.cm-line': { padding: '0' },
	'.cm-cursor, .cm-dropCursor': {
		borderLeftColor: 'var(--text)',
		borderLeftWidth: '2px'
	},
	'&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
		{
			background: 'color-mix(in srgb, var(--accent) 24%, transparent)'
		},

	// Autocomplete tooltip — raised surface with the shared hairline register
	'.cm-tooltip': {
		background: 'var(--surface-raised)',
		border: 'none',
		borderRadius: '6px',
		boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
		padding: '2px 0',
		marginTop: '2px',
		minWidth: '200px'
	},
	'.cm-tooltip-autocomplete > ul': {
		fontFamily: 'inherit',
		fontSize: '0.8rem',
		maxHeight: '200px'
	},
	'.cm-tooltip-autocomplete > ul > li': {
		padding: '5px 10px',
		color: 'var(--text)'
	},
	'.cm-tooltip-autocomplete > ul > li[aria-selected="true"]': {
		background: 'color-mix(in srgb, var(--accent) 16%, transparent)',
		color: 'var(--text)'
	},
	// A name typed in another language (foreignNameCompletion): the notation
	// name, then the typed language's in the secondary voice, upright (the
	// base theme's italic slants kana and kanji into a fake oblique), under a
	// small header saying what is offered. The knobs: --rp-suggest-native-gap
	// (name to name) and --rp-suggest-head-size (the header's size).
	'.cm-completionDetail': {
		marginLeft: 'var(--rp-suggest-native-gap, 0.75em)',
		fontStyle: 'normal',
		color: 'var(--muted)'
	},
	// Both classes: the base theme's own rule names both, and a theme rule
	// only outranks it at equal specificity.
	'.cm-tooltip.cm-tooltip-autocomplete > ul > completion-section': {
		padding: '4px 10px 3px',
		borderBottom: '1px solid var(--border)',
		color: 'var(--muted)',
		opacity: '1',
		fontSize: 'var(--rp-suggest-head-size, 0.72rem)',
		lineHeight: '1.3'
	},

	// Token highlight classes.
	// paddingRight on action tokens gives visual breathing room between
	// concatenated tokens (e.g. QEN1N2) without inserting actual spaces.
	// character: no padding — always followed by a real space.
	// separator: symmetric padding — may appear with no spaces either side.
	'.rp-tok-char': { color: 'var(--text)', fontWeight: '500' },
	'.rp-tok-sep': { color: dim(30), padding: '0 3px' },
	// E/Q — and any elemental/infused N/C/P — are tinted the CASTER'S element
	// (bright shade), applied inline per token by the highlight plugin
	// (elementTintForToken). These class colors are only the fallback for a
	// segment whose character name doesn't resolve. That fallback used to be the
	// controller-gold (E) / coral (Q) pair; those two tokens are retired (Nate
	// 2026-07-27) and the fallback now speaks --el-none-main, the palette's
	// "element unknown" gray. That is the honest reading: we don't know the
	// element, so we imply none. E and Q stay distinguishable by their glyph.
	'.rp-tok-Q': { color: 'var(--el-none-main)', paddingRight: '2px' },
	'.rp-tok-E': { color: 'var(--el-none-main)', paddingRight: '2px' },
	'.rp-tok-time': { color: 'var(--muted)', paddingRight: '2px' },
	// ~?s is a time token with unknown value — an honest data gap, not an error.
	// Same family as .rp-tok-time, subordinated (dimmed), so it never borrows
	// the warning register.
	'.rp-tok-unset': { color: dim(52), paddingRight: '2px' },
	'.rp-tok-optional': { color: dim(50), paddingRight: '2px' },
	'.rp-tok-label': { color: 'var(--muted)', paddingRight: '2px' },
	// stack-assert and bar-length (the braces): neutral gray and upright (Nate
	// 2026-11-08), visually subordinate to action tokens since both are metadata
	// (no timeline event of their own). Time (~Xs) and
	// stacks are held to the same non-infused gray so element tint stays the sole
	// signal of "this hits with an element" (Nate 2026-07-22).
	'.rp-tok-stack': {
		color: dim(70),
		paddingRight: '2px',
		fontSize: '0.92em'
	},
	'.rp-tok-or-alt': { color: dim(50), paddingRight: '2px' },
	// Unknown tokens speak --ui-warning (Nate 2026-07-27). They used to speak
	// dire, but only because a separate error red sat too close to the Q coral
	// — that constraint died with the coral's retirement, and an unrecognized
	// token is a UI STATE (your input didn't parse), not a game-model fact, so
	// dire was always the wrong register for it. Pure tint, not a white-lift:
	// mixing toward white desaturates it (Nate veto on the dire version); the
	// squiggle doubles the signal. This squiggle is the ONLY unrecognized-token
	// surface (the old "Unrecognized:" chip row below the editor was deleted as
	// redundant).
	'.rp-tok-unknown': {
		color: 'var(--ui-warning)',
		paddingRight: '2px',
		textDecorationLine: 'underline',
		textDecorationStyle: 'wavy',
		textDecorationColor: 'var(--ui-warning)',
		textUnderlineOffset: '3px'
	},
	// ── THE SECOND SQUIGGLE: an APPROXIMATED cast (notationFlags) ────────────
	// The token parsed perfectly; the character simply cannot perform it, so the
	// bar is drawn from a stand-in — an `hE` on a character with no hold variant,
	// an `sQ` with no short burst, a fifth character with nowhere to sit.
	//
	// ⚠ IT DOES NOT TAKE THE INK, and that is the whole difference from the
	// warning above. --ui-provisional is "this is approximate", not "you did
	// something" — and the token's color is already carrying real information
	// (the caster's element tint), which recoloring would destroy to say
	// something quieter. So: the underline alone. The two registers are a
	// measured pair (ΔE .122; see the UI-state block in app.css), which is what
	// lets one amber squiggle be told from the other at this size.
	'.rp-flag-approx': {
		textDecorationLine: 'underline',
		textDecorationStyle: 'wavy',
		textDecorationColor: 'var(--ui-provisional)',
		textUnderlineOffset: '3px'
	},
	// The inspector's pick: the chart's selected ring, around the token. Paint
	// only (an inset shadow), so the text never reflows when a pick lands.
	'.rp-tok-picked': {
		borderRadius: '2px',
		boxShadow: 'inset 0 0 0 1px var(--accent)',
		backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)'
	}
});

// ---------------------------------------------------------------------------
// Public: assemble the full extension list
// ---------------------------------------------------------------------------

/**
 * Returns the complete CodeMirror extension array for the notation editor.
 *
 * @param onChange  Called with the new doc string on every content change.
 */
export function buildNotationExtensions(
	onChange: (value: string) => void,
	/** The empty-state hint; `null` when the caller draws its own (the
	 *  planner's names the seated team — notationSeats.seatHint). */
	hint: string | null = m.planner_type_a_rotation_in_kqm_notation()
): Extension[] {
	return [
		history(),
		keymap.of([...defaultKeymap, ...historyKeymap, ...completionKeymap]),
		EditorView.lineWrapping,
		resolvedTints,
		pickedRange,
		notationHighlight,
		turnBand,
		nameGlosses,
		tokenHints,
		keyPreview,
		pasteHandler,
		halfWidthOnInput,
		autocompletion({ override: [characterCompletionSource] }),
		imeGuard(),
		// Tooltips (the autocomplete popup) portal to <body>: inside the editor
		// they'd be trapped in .tool-main's stacking context, underneath the
		// dire border's raised edge treatment (z2) — the popup opens downward
		// from the composer straight into the ember field and drowns there.
		// Body-level, .cm-tooltip's own z-index wins. (This module is lazy,
		// client-only — document is safe here.)
		tooltips({ position: 'fixed', parent: document.body }),
		// Empty-state invitation: shows what to type and models the syntax.
		...(hint === null ? [] : [placeholder(hint)]),
		notationTheme,
		// Hard ceiling on document length. Highlighting, linting and parsing all
		// run synchronously per keystroke, and a few hundred bytes of legal-but-
		// hostile notation can expand into millions of IR events — a freeze with
		// no exception to catch (docs/rounds/parser-hardening-2026-08-14.md).
		//
		// Rejecting the whole transaction (rather than truncating it) is the
		// deliberate choice: a silently shortened paste is a DIFFERENT rotation
		// than the one the user pasted. Nothing legitimate comes close to the cap,
		// so the case this fires on is always a paste of something else.
		// ↻ Said, not silent (notices round): a refused paste did nothing at all.
		EditorState.changeFilter.of((tr) => {
			if (tr.newDoc.length <= MAX_NOTATION_CHARS) return true;
			notices.toast('warning', m.planner_that_s_longer_than_a_rotation_can_be_so());
			return false;
		}),
		EditorView.updateListener.of((update) => {
			if (update.docChanged) onChange(update.state.doc.toString());
		})
	];
}
