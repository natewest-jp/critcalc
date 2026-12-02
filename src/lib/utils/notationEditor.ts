/**
 * src/lib/utils/notationEditor.ts
 *
 * The only entry point that pulls CodeMirror into the bundle. RotationTimeline
 * loads this module with a dynamic import from its mountEditor action, which
 * keeps the ~287KB of @codemirror/@lezer code (two-thirds of the planner
 * chunk, and the dominant parse/compile share of its navigation mount block —
 * see docs/archive/perf-audit-2026-07-10.md F2) in its own lazy chunk, off the
 * planner's navigation and cold-load critical path.
 *
 * Do not import this module (or notationEditorExtension) statically from
 * anything the planner page reaches at mount — that would fold CodeMirror
 * straight back into the route chunk.
 */

import { drawSelection, EditorView } from '@codemirror/view';
import { EditorState, type Text } from '@codemirror/state';
import { rotationTabs } from '$lib/rotationTabs.svelte';
import { undo, redo, undoDepth, redoDepth, isolateHistory } from '@codemirror/commands';
import {
	buildNotationExtensions,
	setKeyPreview,
	setPickedRange,
	setResolvedTints
} from './notationEditorExtension';
import { sameSeats, seatsExtension, seatsField, setSeats } from './notationSeats';
import { emptySeating, makeSeating, type Seating } from './notationEdit';
import type { NotationTint } from '$lib/timeline/notationTints';
import { foreignHeads, headsLanguage, type HeadReplacement } from '$lib/i18n/notationNames';
import { convertShorthand, readsAsShorthand } from '$lib/i18n/shorthandZh';
import { getLocale } from '$lib/paraglide/runtime';
import { notices } from '$lib/notices.svelte';
import { m } from '$lib/paraglide/messages';

export interface NotationEditor {
	/** Replace the document — text, and the party's seats when given (no-op
	 *  when both already match). Lands as ONE minimal, UNDOABLE transaction —
	 *  see setValue's note. */
	setValue(value: string, seating?: Seating): void;
	getValue(): string;
	/** Show another DOCUMENT (a planner tab) — see showDocument's note. */
	showDocument(key: string, value: string, seating?: Seating): void;
	/** Run the editor's own history commands. Exposed so the composer can put
	 *  buttons beside the box for the same thing ⌘Z already does. */
	undo(): void;
	redo(): void;
	/** Whether there is anything to undo / redo right now. */
	canUndo(): boolean;
	canRedo(): boolean;
	/** Hand over what the parse resolved per token for the text `doc` — see
	 *  `setResolvedTints`. Refused when `doc` is no longer the editor's text. */
	setTints(doc: string, tints: NotationTint[]): void;
	/** Mark the source range of the inspector's pick (`null` clears it) —
	 *  see `setPickedRange`. */
	setPicked(doc: string, range: { from: number; to: number } | null): void;
	/** Type `text` at the caret, as a keystroke would (one undoable edit,
	 *  caret after it). The phone dock's key row. */
	insert(text: string): void;
	/** A key-row edit (`notationKeys`): replace `from..to` with `insert` and
	 *  put the caret at `caret`, as one undoable edit. An empty edit only
	 *  moves the caret. */
	applyKey(edit: { from: number; to: number; insert: string; caret: number }): void;
	/** Show what a key-row edit would do, ghosted, without doing it (`null`
	 *  clears it). Not an edit: no history, and any edit drops it. The box
	 *  holds its height while a preview shows (`holdForPreview`). */
	preview(edit: { from: number; to: number; insert: string } | null): void;
	/** The main selection, for the key row (⌫ and Repeat act on it). */
	selection(): { from: number; to: number };
	/** Whether the box has focus. A key pressed before the box was ever
	 *  clicked types at the end, not at the caret's resting place, 0. */
	hasFocus(): boolean;
	destroy(): void;
}

export function createNotationEditor(
	parent: HTMLElement,
	initialValue: string,
	/** The text, and the seats it now fills (§8.1), after a change the USER
	 *  made — typing, ⌘Z, Redo. Not called for setValue/showDocument. */
	onChange: (value: string, seating: Seating) => void,
	/** Which document `initialValue` is — the planner's document id. */
	initialKey: string,
	/** Where the caret is, on every move or edit — the dock's key row reads
	 *  the segment it sits in. */
	onCursor?: (pos: number) => void,
	/** The party's seating for `initialValue`. */
	initialSeats: Seating = emptySeating()
): NotationEditor {
	// Guard flag: true while an external value change is being dispatched into
	// CodeMirror so the updateListener's onChange doesn't fire re-entrantly
	// during Svelte's reactive flush (which can confuse the signal system and
	// leave the timeline frozen until the next unrelated state change).
	let externalUpdate = false;

	const extensions = [
		// The text reaches the caller through the listener below, WITH its seats.
		// The empty-state hint comes from the seats (notationSeats.seatHint).
		...buildNotationExtensions(() => {}, null),
		// The caret is CodeMirror's own, drawn as an element (`.cm-cursor`), not
		// the browser's: the phone's native caret grew to the full line height
		// that a name's gloss makes room for, and the drawn one keeps the text's
		// height on every engine (Nate, on an iPhone).
		drawSelection(),
		// ⚓ A document another tab holds is read-only (notices round): what the
		// PERSON does (typing, a paste, a drop, ⌘Z) is refused, and the store's
		// own writes (a load, a bench edit replayed) are not user events.
		EditorState.changeFilter.of(
			(tr) =>
				!tr.docChanged ||
				!['input', 'delete', 'undo', 'redo', 'move'].some((e) => tr.isUserEvent(e)) ||
				rotationTabs.canEdit()
		),
		EditorView.updateListener.of((u) => {
			if (onCursor && (u.selectionSet || u.docChanged)) onCursor(u.state.selection.main.head);
			const seats = u.state.field(seatsField);
			if (externalUpdate) return;
			if (u.docChanged || seats !== u.startState.field(seatsField))
				onChange(u.state.doc.toString(), seats);
			if (u.transactions.some((tr) => tr.isUserEvent('input.paste')))
				queueMicrotask(() => offerNotationNames(true));
		})
	];

	// ⚓ NAMES IN ANOTHER LANGUAGE, ALL AT ONCE (Nate 2026-11-25). A paste or a
	// loaded rotation whose segments start with whole game names in Japanese or
	// Chinese (胡桃 E > 鍾離 E) is offered one action that writes them all as
	// their notation names. Offered, never done: the toast's button is the edit,
	// one undoable transaction. A prefix, a bare twin (空 is seven Travelers) or
	// an unknown word stays, for the squiggle. A loaded document is offered once
	// per text, so going back to it does not ask again.
	//
	// ⚓ Chinese shorthand (雷神E→夜兰EQ, Nate 2026-11-26) is offered a whole
	// conversion instead, since a name swap would leave its A and Z misread
	// (`$lib/i18n/shorthandZh`).
	const offered = new Set<string>();
	function offerNotationNames(pasted: boolean) {
		const doc = view.state.doc.toString();
		if (!rotationTabs.canEdit()) return;
		const shorthand = readsAsShorthand(doc);
		const heads = shorthand ? [] : foreignHeads(doc);
		if (!shorthand && heads.length === 0) return;
		const key = currentKey;
		const seen = `${key}\n${doc}`;
		if (!pasted && offered.has(seen)) return;
		offered.add(seen);
		if (shorthand) offerShorthand(key);
		else offerNames(key, heads);
	}
	function offerShorthand(key: string) {
		notices.toast('info', m.planner_rotation_in_chinese_shorthand(), {
			actions: [
				{
					label: m.planner_convert_to_notation(),
					run: () => {
						// ⚠️ As with the names below: only this document, as it is now.
						if (key !== currentKey || !rotationTabs.canEdit()) return;
						const converted = convertShorthand(view.state.doc.toString());
						if (converted.changes.length === 0) return;
						view.dispatch({ changes: converted.changes, userEvent: 'input.replace' });
						if (converted.dropped > 0)
							notices.toast('info', m.planner_shorthand_left_out({ count: converted.dropped }));
					}
				}
			]
		});
	}
	function offerNames(key: string, heads: HeadReplacement[]) {
		const message =
			headsLanguage(heads, getLocale()) === 'zh'
				? m.planner_names_in_chinese_in_this_rotation()
				: m.planner_names_in_japanese_in_this_rotation();
		notices.toast('info', message, {
			actions: [
				{
					label: m.planner_use_notation_names(),
					run: () => {
						// ⚠️ Only on the document it was offered for, and on its text
						// as it is now: the player may have switched or typed since.
						if (key !== currentKey || !rotationTabs.canEdit()) return;
						const heads = foreignHeads(view.state.doc.toString());
						if (heads.length === 0) return;
						view.dispatch({
							changes: heads.map((h) => ({ from: h.from, to: h.to, insert: h.notation })),
							userEvent: 'input.replace'
						});
					}
				}
			]
		});
	}
	/** ⚓ One document's state: its text and ITS seats, both in its history. */
	const stateFor = (doc: string, seating: Seating) =>
		EditorState.create({ doc, extensions: [extensions, seatsExtension(seating)] });
	const view = new EditorView({ state: stateFor(initialValue, initialSeats), parent });
	const hold = holdForPreview(view);

	// ⚓ ONE HISTORY PER DOCUMENT (2026-09-30). The editor is shared by every
	// planner tab, and an EditorState is what owns the undo stack — so each tab
	// parks its whole state here while another is shown. 🐛 Before this a tab
	// switch reached the editor through setValue, i.e. as an UNDOABLE edit, and
	// Undo on a tab with no history of its own undid the switch: the tab's text
	// became the last tab's. A closed tab's entry is never read again; six tabs'
	// worth of small states is not worth a pruning protocol.
	let currentKey = initialKey;
	const parked = new Map<string, EditorState>();
	offerNotationNames(false);

	return {
		/**
		 * ⚠ THIS IS THE UNDO PATH, not just a mirror. Since single truth every
		 * team edit is a notation rewrite (rotationTabs writes the string, Svelte
		 * hands it down, this replays it) — so a swap or a cleared slot becomes a
		 * CodeMirror TRANSACTION here, which is the only reason ⌘Z can reach it.
		 * A plain `dispatch` goes into the history by default; do NOT add
		 * `addToHistory.of(false)`.
		 *
		 * The change is MINIMAL (common prefix/suffix trimmed) rather than a
		 * whole-document replace. Deleting one segment out of four then reads as
		 * an edit to that segment: the caret maps through it instead of being
		 * dumped at the end of a brand-new document, and undo restores the text
		 * without also restoring a stale selection.
		 */
		setValue(value: string, seats?: Seating) {
			const current = view.state.doc.toString();
			// ⚓ Text and seats in ONE transaction, so one ⌘Z undoes a swap or a ✕
			// whole. Seats given = the caller decided them (the extender stands
			// aside); absent = the rule seats whatever the new text names.
			const nextSeats: Seating | null = seats ? makeSeating(seats.seats, seats.placed) : null;
			const seatsMove = !!nextSeats && !sameSeats(nextSeats, view.state.field(seatsField));
			if (value === current) {
				if (!seatsMove) return;
				externalUpdate = true;
				try {
					view.dispatch({ effects: setSeats.of(nextSeats!) });
				} finally {
					externalUpdate = false;
				}
				return;
			}
			let from = 0;
			while (from < current.length && from < value.length && current[from] === value[from]) from++;
			let end = current.length;
			let newEnd = value.length;
			while (end > from && newEnd > from && current[end - 1] === value[newEnd - 1]) {
				end--;
				newEnd--;
			}
			externalUpdate = true;
			try {
				view.dispatch({
					changes: { from, to: end, insert: value.slice(from, newEnd) },
					...(nextSeats ? { effects: setSeats.of(nextSeats) } : {})
				});
			} finally {
				externalUpdate = false;
			}
		},
		getValue() {
			return view.state.doc.toString();
		},
		/**
		 * Swap in `key`'s document: its parked state (history, selection) when
		 * it has one, else a fresh state with no history. `view.setState` is not
		 * a transaction, so the swap itself is never undoable. A parked text that
		 * no longer matches `value` (the tab was written while away) is
		 * reconciled through setValue — a real edit to that document, so it IS
		 * undoable there.
		 */
		showDocument(key: string, value: string, seats?: Seating) {
			if (key === currentKey) {
				this.setValue(value, seats);
				return;
			}
			parked.set(currentKey, view.state);
			currentKey = key;
			const next = parked.get(key);
			parked.delete(key);
			view.setState(next ?? stateFor(value, seats ?? emptySeating()));
			this.setValue(value, seats);
			offerNotationNames(false);
		},
		undo() {
			undo(view);
			view.focus();
		},
		redo() {
			redo(view);
			view.focus();
		},
		canUndo() {
			return undoDepth(view.state) > 0;
		},
		canRedo() {
			return redoDepth(view.state) > 0;
		},
		setTints(doc: string, tints: NotationTint[]) {
			// ⚠ Not a history event: a color is not an edit.
			view.dispatch({ effects: setResolvedTints.of({ doc, tints }) });
		},
		setPicked(doc: string, range: { from: number; to: number } | null) {
			// ⚠ Not a history event either: a pick is not an edit.
			view.dispatch({ effects: setPickedRange.of({ doc, range }) });
		},
		insert(text: string) {
			view.dispatch({
				...view.state.replaceSelection(text),
				scrollIntoView: true,
				userEvent: 'input.type'
			});
		},
		applyKey(edit) {
			const changes =
				edit.from === edit.to && !edit.insert
					? undefined
					: { from: edit.from, to: edit.to, insert: edit.insert };
			view.dispatch({
				changes,
				selection: { anchor: edit.caret },
				// One press, one undo step: typing groups quick keystrokes, a key does not.
				annotations: changes ? isolateHistory.of('full') : undefined,
				scrollIntoView: true,
				// ⚠ `input`, not `input.type`: typing opens the name completions, and
				// a key that has just written `Bennett` left the menu offering him.
				// The read-only filter still refuses it (it asks for `input`).
				userEvent: changes ? (edit.insert ? 'input' : 'delete') : 'select'
			});
			// On a desk the press never took focus (see NotationKeys), but the box
			// may not have had it either: give it the caret so it shows.
			if (!view.hasFocus) view.focus();
		},
		preview(edit) {
			if (edit) hold.start();
			view.dispatch({ effects: setKeyPreview.of(edit) });
			if (edit) hold.reveal();
			else hold.end();
		},
		selection() {
			const { from, to } = view.state.selection.main;
			return { from, to };
		},
		hasFocus() {
			return view.hasFocus;
		},
		destroy() {
			view.destroy();
		}
	};
}

/**
 * THE BOX HOLDS ITS HEIGHT WHILE A KEY IS PREVIEWED (⚓ Nate 2026-12-02). A
 * ghost that wraps onto a new line would grow the box, and the box grows UP
 * (the composer is pinned to the screen's foot), so the key row rose out from
 * under the pointer, the preview ended, the box shrank, the key came back,
 * and the row flickered every frame. While a preview shows, the scroller
 * keeps the height it had without one, and a ghost past its edge scrolls the
 * box by a line instead. Ending the preview gives the height and the scroll
 * back. A real edit (a press, a keystroke) still grows the box: the hold is
 * taken again at the new height.
 */
function holdForPreview(view: EditorView) {
	const box = view.scrollDOM;
	let held: { doc: Text; scrollTop: number } | null = null;
	const release = () => {
		if (!held) return;
		box.style.maxHeight = '';
		box.style.overflowY = '';
		box.scrollTop = held.scrollTop;
		held = null;
	};
	return {
		/** Before a ghost is drawn: hold the height the box has without one. */
		start() {
			if (held && held.doc === view.state.doc) return;
			release();
			held = { doc: view.state.doc, scrollTop: box.scrollTop };
			box.style.maxHeight = `${box.getBoundingClientRect().height}px`;
			// Hidden, not auto: a scrollbar appearing would narrow the text and
			// rewrap it. Script can still scroll it.
			box.style.overflowY = 'hidden';
		},
		/** After it is drawn: scroll the ghost into the held box. */
		reveal() {
			if (!held) return;
			box.scrollTop = held.scrollTop;
			const ghost = box.querySelector('.rp-ghost') ?? box.querySelector('.rp-ghost-out');
			if (!ghost) return;
			const rects = ghost.getClientRects();
			const last = rects[rects.length - 1];
			const frame = box.getBoundingClientRect();
			// The text's own bottom pad stays in view under the ghost's line.
			const pad = parseFloat(getComputedStyle(view.contentDOM).paddingBottom) || 0;
			const over = last ? last.bottom + pad - frame.bottom : 0;
			if (over > 0) box.scrollTop += over;
		},
		end: release
	};
}
