/**
 * src/lib/utils/notationKeys.ts
 *
 * THE KEY ROW'S EDITS (design: docs/design/planner-key-row.md).
 *
 * The planner's key row types notation for someone who would rather tap than
 * type it. Every key is one edit to the text, worked out here from the text
 * and the caret alone, so the row and its tests share one truth:
 *
 *  - a seat key SWITCHES TO that character (` > Bennett`), so the row has no
 *    `>` key; pressed mid-turn it hands the rest of the turn back
 *    (`A E > B > A Q`), and ⌫ on that name undoes both halves;
 *  - N pressed right after an N raises its count (N1 → N2), up to the chain;
 *  - Repeat types a CLOSED pair (`2[]`, caret inside), so the box never holds
 *    a half-typed bracket; its count steps with − and +, Done steps out;
 *  - ⌫ removes a whole token, never a letter; ◀ ▶ step the caret by token.
 *
 * Pure: text in, `KeyEdit` out. The kit facts (casts, chain length) are the
 * caller's to look up. ⚠ A repeat group reaches the tokenizer as ONE `label`
 * token (`2[N1 C]`); `keyTokens` opens it into its parts, the way
 * `expandBrackets` does, so every key can reach inside one.
 */

import { tokenizeNotation, type Token, type TokenKind } from './tokenizer';

/** One key's edit: replace `from..to` with `insert`, then put the caret at
 *  `caret` (measured in the NEW text). */
export type KeyEdit = { from: number; to: number; insert: string; caret: number };

/** A token as the row sees it: the tokenizer's, plus a repeat group's two
 *  ends (`open` is `2[`, `close` is `]` or `]x3`). */
export type KeyToken = {
	from: number;
	to: number;
	kind: TokenKind | 'open' | 'close';
	text: string;
};

/** A repeat group: `2[N1 C]`, `[N2 D]x3` or a bare `[C]`. */
export type RepeatGroup = {
	from: number;
	to: number;
	/** Just inside the `[` and at the `]`. */
	innerFrom: number;
	innerTo: number;
	/** 1 when the group writes no count. A range (`2-4[…]`) reads its lower bound. */
	count: number;
	/** Where the count is written, if it is: the prefix's digits or the suffix's. */
	countAt: { from: number; to: number } | null;
};

/** 🎛️ The wait key's first value (⚓ Nate 2026-11-30), its − + step, and the
 *  longest wait − + reach, in seconds. The shortest is one step. */
export const WAIT_FIRST = 0.5;
export const WAIT_STEP = 0.5;
export const WAIT_MAX = 30;

/** A wait's token: `~1.5s`. */
export const waitToken = (seconds: number) => `~${seconds}s`;

/**
 * − or + on a wait's seconds, by WAIT_STEP, within one step and WAIT_MAX.
 * Null at either limit. Shared by a wait in the text and the key's own value
 * before it is typed (⚓ Nate 2026-12-01: − + set what the key will type).
 */
export function stepWait(seconds: number, dir: 1 | -1): number | null {
	const next = Math.round((seconds + dir * WAIT_STEP) * 10) / 10;
	return next < WAIT_STEP || next > WAIT_MAX ? null : next;
}
/** 🎛️ A new repeat's count. − stops here too: `1[…]` repeats nothing. */
export const REPEAT_FIRST = 2;
/** 🎛️ The most repeats − + reach. */
export const REPEAT_MAX = 20;

/**
 * − or + on a repeat count, within REPEAT_FIRST and REPEAT_MAX. Null at
 * either limit. Shared by a group in the text and the key's own count before
 * it is typed (⚓ Nate 2026-12-01: the wait's two ways, for Repeat too).
 */
export function stepRepeat(count: number, dir: 1 | -1): number | null {
	const next = count + dir;
	return next < REPEAT_FIRST || next > REPEAT_MAX ? null : next;
}
/** The chain length when the kit's own is not known yet. */
export const DEFAULT_CHAIN = 5;

const GROUP_RE = /^(\d+(?:-\d+)?)?\[([^\]]*)\](?:x(\d+))?$/;

function groupOf(tok: Token): RepeatGroup | null {
	if (tok.kind !== 'label') return null;
	const m = tok.text.match(GROUP_RE);
	if (!m) return null;
	const open = tok.text.indexOf('[');
	const close = tok.text.lastIndexOf(']');
	let count = 1;
	let countAt: RepeatGroup['countAt'] = null;
	if (m[1]) {
		count = parseInt(m[1].split('-')[0]);
		countAt = { from: tok.from, to: tok.from + m[1].length };
	} else if (m[3]) {
		count = parseInt(m[3]);
		countAt = { from: tok.from + close + 2, to: tok.to };
	}
	return {
		from: tok.from,
		to: tok.to,
		innerFrom: tok.from + open + 1,
		innerTo: tok.from + close,
		count,
		countAt
	};
}

/** Every repeat group in the text. */
export function repeatGroups(doc: string): RepeatGroup[] {
	return tokenizeNotation(doc)
		.map(groupOf)
		.filter((g): g is RepeatGroup => g !== null);
}

/** The text's tokens with every repeat group opened into its parts. */
export function keyTokens(doc: string): KeyToken[] {
	const out: KeyToken[] = [];
	for (const tok of tokenizeNotation(doc)) {
		const g = groupOf(tok);
		if (!g) {
			out.push(tok);
			continue;
		}
		out.push({ from: g.from, to: g.innerFrom, kind: 'open', text: doc.slice(g.from, g.innerFrom) });
		// Re-tokenized behind a stand-in name, so the first action is not read
		// as a character, and shifted back onto the source.
		const inner = doc.slice(g.innerFrom, g.innerTo);
		const shift = g.innerFrom - 2;
		for (const t of tokenizeNotation('_ ' + inner).slice(1))
			out.push({ ...t, from: t.from + shift, to: t.to + shift });
		out.push({ from: g.innerTo, to: g.to, kind: 'close', text: doc.slice(g.innerTo, g.to) });
	}
	return out;
}

/** The group the caret is inside (between `[` and `]`, ends included). */
export function groupAround(doc: string, pos: number): RepeatGroup | null {
	return repeatGroups(doc).find((g) => g.innerFrom <= pos && pos <= g.innerTo) ?? null;
}

/** The group the caret is inside, or the one it sits just after. */
export function groupAt(doc: string, pos: number): RepeatGroup | null {
	return repeatGroups(doc).find((g) => g.innerFrom <= pos && pos <= g.to) ?? null;
}

/** A caret inside a word moves to the word's end, so no key splits a token. */
function settle(tokens: KeyToken[], pos: number): number {
	const inside = tokens.find(
		(t) => t.from < pos && pos < t.to && t.kind !== 'open' && t.kind !== 'close'
	);
	return inside ? inside.to : pos;
}

export type KeyContext = {
	/** The character whose turn the caret is in (the head before it), else null. */
	name: string | null;
	/** The head AFTER the caret when there is none before it (the caret
	 *  stands at a turn's start, in front of its name). */
	nextName: string | null;
	/** The repeat group the caret is inside, if any. */
	group: RepeatGroup | null;
	/** The wait token ending at the caret: its seconds, or null for `~?s`. */
	wait: { seconds: number | null } | null;
	/** The normal attack ending at the caret: its count (a bare N is 1). */
	normal: number | null;
};

/** What the caret is next to, for the row to light its keys by. */
export function keyContext(doc: string, pos: number): KeyContext {
	const tokens = keyTokens(doc);
	pos = settle(tokens, Math.min(pos, doc.length));
	const segStart = tokens.findLast((t) => t.kind === 'separator' && t.to <= pos)?.to ?? 0;
	const segEnd = tokens.find((t) => t.kind === 'separator' && t.from >= pos)?.from ?? doc.length;
	const name =
		tokens.findLast((t) => t.kind === 'character' && t.from >= segStart && t.to <= pos)?.text ??
		null;
	const nextName = name
		? null
		: (tokens.find((t) => t.kind === 'character' && t.from >= pos && t.to <= segEnd)?.text ?? null);
	const ending = tokens.find((t) => t.to === pos && t.from < pos);
	const wait =
		ending?.kind === 'time'
			? { seconds: parseFloat(ending.text.slice(1)) }
			: ending?.kind === 'unset-time'
				? { seconds: null }
				: null;
	const n = ending?.text.match(/^N(\d)?$/);
	return {
		name,
		nextName,
		group: groupAround(doc, pos),
		wait,
		normal: n ? (n[1] ? parseInt(n[1]) : 1) : null
	};
}

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);

/** Type `text` at `pos` as its own token: a space each side unless the
 *  neighbour is already a space, a bracket, or the text's edge. */
function put(doc: string, pos: number, text: string, caretOffset = text.length): KeyEdit {
	const before = doc[pos - 1];
	const after = doc[pos];
	const lead = pos === 0 || isSpace(before) || before === '[' ? '' : ' ';
	const trail = isSpace(after) || after === ']' ? '' : ' ';
	return {
		from: pos,
		to: pos,
		insert: lead + text + trail,
		caret: pos + lead.length + caretOffset
	};
}

/** An action key (E, Q, C, P, D, a wait): typed as its own token. */
export function typeAction(doc: string, pos: number, token: string): KeyEdit {
	pos = settle(keyTokens(doc), pos);
	return put(doc, pos, token);
}

/** N: right after an N it raises the count, else it types `N1`. At the end
 *  of the chain (`chain` hits) the next press starts a new one. */
export function pressNormal(doc: string, pos: number, chain: number): KeyEdit {
	const tokens = keyTokens(doc);
	pos = settle(tokens, pos);
	const ending = tokens.find((t) => t.to === pos && t.from < pos);
	const m = ending?.text.match(/^N(\d)?$/);
	if (ending && m) {
		const k = m[1] ? parseInt(m[1]) : 1;
		if (k < chain) {
			const insert = `N${k + 1}`;
			return { from: ending.from, to: ending.to, insert, caret: ending.from + insert.length };
		}
	}
	return put(doc, pos, 'N1');
}

/** − or + on the wait ending at the caret (`stepWait`). `~?s` steps to
 *  WAIT_STEP on +. Null at a limit, or with no wait at the caret. */
export function adjustWait(doc: string, pos: number, dir: 1 | -1): KeyEdit | null {
	const tokens = keyTokens(doc);
	pos = settle(tokens, pos);
	const t = tokens.find((x) => x.to === pos && (x.kind === 'time' || x.kind === 'unset-time'));
	if (!t) return null;
	let next: number;
	if (t.kind === 'unset-time') {
		if (dir < 0) return null;
		next = WAIT_STEP;
	} else {
		const stepped = stepWait(parseFloat(t.text.slice(1)), dir);
		if (stepped === null) return null;
		next = stepped;
	}
	const insert = waitToken(next);
	return { from: t.from, to: t.to, insert, caret: t.from + insert.length };
}

/**
 * Repeat. With a selection inside one turn it wraps the selection
 * (`2[N1 C]`); without one it types an empty pair with the caret inside.
 * Null inside a group (groups do not nest) or where no turn has begun.
 */
export function pressRepeat(
	doc: string,
	from: number,
	to: number,
	count = REPEAT_FIRST
): KeyEdit | null {
	const tokens = keyTokens(doc);
	from = settle(tokens, from);
	to = settle(tokens, to);
	if (groupAround(doc, from) || groupAround(doc, to)) return null;
	if (!keyContext(doc, from).name) return null;
	const open = `${count}[`;
	if (from < to) {
		const inner = doc.slice(from, to).trim();
		// Only actions: a selection reaching a `>`, a name or a group is not one
		// turn's run of actions, and a group cannot hold another.
		const crosses = tokens.some(
			(t) =>
				t.from < to &&
				t.to > from &&
				(t.kind === 'separator' || t.kind === 'character' || t.kind === 'open')
		);
		if (crosses || !inner) return null;
		const lead = from + (doc.slice(from, to).length - doc.slice(from, to).trimStart().length);
		const end = lead + inner.length;
		const insert = `${open}${inner}]`;
		return { from: lead, to: end, insert, caret: lead + insert.length };
	}
	return put(doc, from, `${open}]`, open.length);
}

/** − or + on the count of the group the caret is in (or just after).
 *  Null at a limit (`stepRepeat`). */
export function adjustRepeat(doc: string, pos: number, dir: 1 | -1): KeyEdit | null {
	const g = groupAt(doc, pos);
	if (!g) return null;
	const next = stepRepeat(g.count, dir);
	if (next === null) return null;
	// A suffix count is rewritten where it stands; no count gains a prefix.
	const at = g.countAt ?? { from: g.from, to: g.from };
	const insert = g.countAt ? String(next) : `${next}`;
	const shift = insert.length - (at.to - at.from);
	return { from: at.from, to: at.to, insert, caret: pos >= at.to ? pos + shift : pos };
}

/** Done: the caret steps out past the group's end. */
export function leaveGroup(doc: string, pos: number): KeyEdit | null {
	const g = groupAround(doc, pos);
	return g ? { from: pos, to: pos, insert: '', caret: g.to } : null;
}

/**
 * A seat key: switch to `name` at the caret.
 *  - at the end of a turn → ` > Name`;
 *  - in the middle of A's turn → ` > Name > A`, so the rest stays A's;
 *  - at a turn's start (nothing yet, or in front of the next name) → `Name`
 *    (and ` > ` before that next name).
 * Inside a group the switch happens after it. Null when the caret's turn is
 * already that character's.
 */
export function switchTo(doc: string, pos: number, name: string): KeyEdit | null {
	const g = groupAround(doc, pos);
	if (g) pos = g.to;
	const tokens = keyTokens(doc);
	pos = settle(tokens, pos);
	const ctx = keyContext(doc, pos);
	if ((ctx.name ?? ctx.nextName) === name) return null;
	const nextSep = tokens.find((t) => t.kind === 'separator' && t.from >= pos);
	const segEnd = nextSep?.from ?? doc.length;
	const restOfTurn = tokens.some((t) => t.from >= pos && t.to <= segEnd);
	// The space either side of the caret, which the switch replaces.
	let from = pos;
	while (from > 0 && isSpace(doc[from - 1])) from--;
	let to = pos;
	while (to < doc.length && isSpace(doc[to])) to++;
	const left = from > 0 ? ' ' : '';
	const right = to < doc.length ? ' ' : '';
	if (ctx.name) {
		const tail = restOfTurn ? ` > ${ctx.name}` : '';
		const insert = `${left}> ${name}${tail}${right}`;
		return { from, to, insert, caret: from + left.length + 2 + name.length };
	}
	// A turn's start. A dangling `>` before it keeps its space after.
	const lead = from > 0 ? ' ' : '';
	const tail = ctx.nextName ? ' >' : '';
	const insert = `${lead}${name}${tail}${right}`;
	return { from, to, insert, caret: from + lead.length + name.length };
}

/**
 * ⌫: the selection, else the whole token before the caret.
 *  - a name goes with the `>` before it, and when the next turn is the
 *    previous character's again (what a mid-turn switch writes), that join
 *    goes too: `A E > B > A Q` → `A E Q`;
 *  - right after a group, the whole group; just inside an empty one, the
 *    pair; just inside a full one, the brackets (its actions stay).
 */
export function backspace(doc: string, from: number, to: number): KeyEdit | null {
	if (from < to) return { from, to, insert: '', caret: from };
	const tokens = keyTokens(doc);
	const pos = settle(tokens, from);
	const g = groupAround(doc, pos);
	if (g && pos === g.innerFrom) {
		const inner = doc.slice(g.innerFrom, g.innerTo).trim();
		if (!inner) return removeSpan(doc, g.from, g.to);
		return { from: g.from, to: g.to, insert: inner, caret: g.from };
	}
	const t = tokens.findLast((x) => x.to <= pos && x.kind !== 'open');
	if (!t) return null;
	if (t.kind === 'close') {
		const whole = groupAt(doc, t.to);
		return whole ? removeSpan(doc, whole.from, whole.to) : null;
	}
	if (t.kind === 'character') {
		const i = tokens.indexOf(t);
		const sep = tokens[i - 1]?.kind === 'separator' ? tokens[i - 1] : null;
		const prevHead = sep ? tokens.slice(0, i - 1).findLast((x) => x.kind === 'character') : null;
		let end = t.to;
		// The hand-back a mid-turn switch wrote: `> A` where A had the turn before.
		const n1 = tokens[i + 1];
		const n2 = tokens[i + 2];
		if (
			prevHead &&
			n1?.kind === 'separator' &&
			n2?.kind === 'character' &&
			n2.text === prevHead.text
		)
			end = n2.to;
		else if (!sep && n1?.kind === 'separator') end = n1.to; // the first name and its join
		return removeSpan(doc, sep ? sep.from : t.from, end);
	}
	return removeSpan(doc, t.from, t.to);
}

/** Remove `from..to` with the space in front of it. At the text's start or
 *  just inside a `[`, the space after it goes instead. Two words left
 *  touching keep one space between them. */
function removeSpan(doc: string, from: number, to: number): KeyEdit {
	let a = from;
	while (a > 0 && isSpace(doc[a - 1])) a--;
	let b = to;
	if (a === 0 || doc[a - 1] === '[') while (b < doc.length && isSpace(doc[b])) b++;
	const touching =
		a > 0 && doc[a - 1] !== '[' && b < doc.length && !isSpace(doc[b]) && doc[b] !== ']';
	return { from: a, to: b, insert: touching ? ' ' : '', caret: a };
}

/** ◀ ▶: the caret's next stop, a token's end (or just inside a `[`). */
export function stepCaret(doc: string, pos: number, dir: 1 | -1): number {
	const stops = new Set<number>([0, doc.length]);
	for (const t of keyTokens(doc)) stops.add(t.to);
	const sorted = [...stops].sort((a, b) => a - b);
	return dir < 0
		? (sorted.findLast((s) => s < pos) ?? 0)
		: (sorted.find((s) => s > pos) ?? doc.length);
}

/**
 * The turn the caret is in, for the box's band: the run of tokens between two
 * `>`, and the name that heads it. Null with fewer than two turns (a band
 * says WHICH turn, and one turn needs no saying) or when the turn names
 * nobody yet. A caret on a `>`'s far side is in the turn after it.
 */
export function turnAt(
	doc: string,
	pos: number
): { from: number; to: number; name: string } | null {
	const tokens = tokenizeNotation(doc);
	const seps = tokens.filter((t) => t.kind === 'separator');
	if (!seps.length) return null;
	const start = seps.findLast((t) => t.to <= pos)?.to ?? 0;
	const end = seps.find((t) => t.from >= pos)?.from ?? doc.length;
	const run = tokens.filter((t) => t.kind !== 'separator' && t.from >= start && t.to <= end);
	const head = run.find((t) => t.kind === 'character');
	if (!run.length || !head) return null;
	return { from: run[0].from, to: run[run.length - 1].to, name: head.text };
}

/** What a token is, for the box's hint in the page's language. */
export type TokenHint = {
	from: number;
	to: number;
	text: string;
	kind:
		| 'character'
		| 'skill'
		| 'burst'
		| 'normal'
		| 'charged'
		| 'plunge'
		| 'dash'
		| 'wait'
		| 'repeat';
	/** The turn's character (the name itself, for a name). */
	name: string | null;
	/** A held skill (`hE`, `h1E`). */
	hold: boolean;
};

/**
 * The token under `pos` (the hover's place), named by kind. A repeat group's
 * brackets and count are its `repeat`; the actions inside it are themselves.
 * Null for anything the row has no word for (a `>`, `J`, a label).
 */
export function tokenHint(doc: string, pos: number): TokenHint | null {
	const tokens = keyTokens(doc);
	const tok = tokens.find((t) => t.from <= pos && pos < t.to);
	if (!tok) return null;
	const segStart = tokens.findLast((t) => t.kind === 'separator' && t.to <= tok.from)?.to ?? 0;
	const name =
		tokens.findLast((t) => t.kind === 'character' && t.from >= segStart && t.to <= tok.to)?.text ??
		null;
	const hint = (kind: TokenHint['kind'], hold = false): TokenHint => ({
		from: tok.from,
		to: tok.to,
		text: tok.text,
		kind,
		name,
		hold
	});
	if (tok.kind === 'character') return hint('character');
	if (tok.kind === 'open' || tok.kind === 'close') return hint('repeat');
	if (tok.kind === 'time' || tok.kind === 'unset-time') return hint('wait');
	const t = tok.text;
	if (/^[htp]?\d?E$/.test(t)) return hint('skill', t.startsWith('h'));
	if (/^s?Q$/.test(t)) return hint('burst');
	if (/^N\d?$/.test(t)) return hint('normal');
	if (t === 'C' || t === 'A') return hint('charged');
	if (t === 'P') return hint('plunge');
	if (t === 'D') return hint('dash');
	return null;
}
