import { describe, expect, it } from 'vitest';
import {
	adjustRepeat,
	adjustWait,
	backspace,
	keyContext,
	leaveGroup,
	pressNormal,
	pressRepeat,
	REPEAT_MAX,
	stepRepeat,
	stepCaret,
	switchTo,
	tokenHint,
	turnAt,
	typeAction,
	stepWait,
	WAIT_FIRST,
	WAIT_MAX,
	waitToken,
	type KeyEdit
} from './notationKeys';

/** Apply an edit; `|` in the result marks the caret. */
function apply(doc: string, e: KeyEdit | null): string {
	if (!e) return 'null';
	const next = doc.slice(0, e.from) + e.insert + doc.slice(e.to);
	return next.slice(0, e.caret) + '|' + next.slice(e.caret);
}
/** Split `a|b` into the text and the caret. */
function at(marked: string): [string, number] {
	const i = marked.indexOf('|');
	return [marked.replace('|', ''), i];
}
const run = (marked: string, f: (doc: string, pos: number) => KeyEdit | null) => {
	const [doc, pos] = at(marked);
	return apply(doc, f(doc, pos));
};

describe('seat keys switch to a character', () => {
	const to = (name: string) => (d: string, p: number) => switchTo(d, p, name);
	it('starts an empty rotation', () => {
		expect(run('|', to('Bennett'))).toBe('Bennett|');
	});
	it('switches at the end of a turn', () => {
		expect(run('Xiangling E Q|', to('Bennett'))).toBe('Xiangling E Q > Bennett|');
		expect(run('Xiangling E Q |', to('Bennett'))).toBe('Xiangling E Q > Bennett|');
	});
	it('hands the rest of the turn back when pressed mid-turn', () => {
		expect(run('Xiangling E| Q', to('Bennett'))).toBe('Xiangling E > Bennett| > Xiangling Q');
	});
	it('switches before the next turn, leaving it alone', () => {
		expect(run('Xiangling E| > Hu Tao Q', to('Bennett'))).toBe('Xiangling E > Bennett| > Hu Tao Q');
	});
	it('fills a turn left open after a >', () => {
		expect(run('Xiangling E > |', to('Bennett'))).toBe('Xiangling E > Bennett|');
	});
	it('goes in front of a name at a turn start', () => {
		expect(run('|Hu Tao E', to('Bennett'))).toBe('Bennett| > Hu Tao E');
	});
	it('closes a group before switching', () => {
		expect(run('Hu Tao 2[N1| C]', to('Bennett'))).toBe('Hu Tao 2[N1 C] > Bennett|');
	});
	it('does nothing for the character already in the turn', () => {
		expect(run('Bennett E|', to('Bennett'))).toBe('null');
	});
});

describe('action keys', () => {
	it('type a token with its spacing', () => {
		expect(run('Bennett|', (d, p) => typeAction(d, p, 'E'))).toBe('Bennett E|');
		expect(run('Bennett | Q', (d, p) => typeAction(d, p, 'E'))).toBe('Bennett E| Q');
		expect(run('Bennett 2[|]', (d, p) => typeAction(d, p, 'C'))).toBe('Bennett 2[C|]');
	});
	it('never split a word: a caret inside one types after it', () => {
		expect(run('Bennett h|E', (d, p) => typeAction(d, p, 'Q'))).toBe('Bennett hE Q|');
	});
});

describe('N pressed again raises the count', () => {
	const n = (d: string, p: number) => pressNormal(d, p, 5);
	it('types N1, then N2', () => {
		expect(run('Hu Tao E|', n)).toBe('Hu Tao E N1|');
		expect(run('Hu Tao E N1|', n)).toBe('Hu Tao E N2|');
		expect(run('Hu Tao E N|', n)).toBe('Hu Tao E N2|');
	});
	it('reads a concatenated run', () => {
		expect(run('Bennett QEN2|', n)).toBe('Bennett QEN3|');
	});
	it('starts a new chain at the end of this one', () => {
		expect(run('Hu Tao N5|', n)).toBe('Hu Tao N5 N1|');
		expect(run('Hu Tao N5|', (d, p) => pressNormal(d, p, 6))).toBe('Hu Tao N6|');
	});
	it('starts a new N after something else', () => {
		expect(run('Hu Tao N2 C|', n)).toBe('Hu Tao N2 C N1|');
	});
});

describe('the wait key', () => {
	it('types half a second', () => {
		expect(run('Bennett E|', (d, p) => typeAction(d, p, waitToken(WAIT_FIRST)))).toBe(
			'Bennett E ~0.5s|'
		);
	});
	it("types the key's own value, set before typing", () => {
		const two = stepWait(stepWait(stepWait(WAIT_FIRST, 1)!, 1)!, 1)!;
		expect(run('Bennett E|', (d, p) => typeAction(d, p, waitToken(two)))).toBe('Bennett E ~2s|');
	});
	it('stops at one step and at WAIT_MAX, for the key and the text alike', () => {
		expect(stepWait(WAIT_FIRST, -1)).toBeNull();
		expect(stepWait(WAIT_MAX, 1)).toBeNull();
		expect(stepWait(WAIT_MAX - 0.5, 1)).toBe(WAIT_MAX);
		expect(run(`Bennett E ~${WAIT_MAX}s|`, (d, p) => adjustWait(d, p, 1))).toBe('null');
	});
	it('steps by half a second', () => {
		expect(run('Bennett E ~1s|', (d, p) => adjustWait(d, p, 1))).toBe('Bennett E ~1.5s|');
		expect(run('Bennett E ~1s|', (d, p) => adjustWait(d, p, -1))).toBe('Bennett E ~0.5s|');
		expect(run('Bennett E ~0.5s|', (d, p) => adjustWait(d, p, -1))).toBe('null');
	});
	it('gives an unset wait a value on +', () => {
		expect(run('Bennett E ~?s|', (d, p) => adjustWait(d, p, 1))).toBe('Bennett E ~0.5s|');
		expect(run('Bennett E ~?s|', (d, p) => adjustWait(d, p, -1))).toBe('null');
	});
	it('is read by the context', () => {
		const [d, p] = at('Bennett E ~1.5s|');
		expect(keyContext(d, p).wait).toEqual({ seconds: 1.5 });
	});
});

describe('repeat', () => {
	const rep = (marked: string) => {
		const [d, p] = at(marked);
		return apply(d, pressRepeat(d, p, p));
	};
	it('types a closed pair with the caret inside', () => {
		expect(rep('Hu Tao E|')).toBe('Hu Tao E 2[|]');
	});
	it('wraps a selection within one turn', () => {
		const doc = 'Hu Tao E N2 C > Bennett Q';
		const from = doc.indexOf('N2');
		const to = doc.indexOf(' >');
		expect(apply(doc, pressRepeat(doc, from, to))).toBe('Hu Tao E 2[N2 C]| > Bennett Q');
	});
	it('refuses a selection across a switch, a nested group, or no turn', () => {
		const doc = 'Hu Tao E > Bennett Q';
		expect(pressRepeat(doc, 7, doc.length)).toBeNull();
		expect(rep('Hu Tao 2[N1|]')).toBe('null');
		expect(rep('|')).toBe('null');
	});
	it('steps the count, written first or last', () => {
		expect(run('Hu Tao 2[N1 C|]', (d, p) => adjustRepeat(d, p, 1))).toBe('Hu Tao 3[N1 C|]');
		expect(run('Hu Tao 2[N1 C]|', (d, p) => adjustRepeat(d, p, -1))).toBe('null');
		expect(run('Hu Tao [N2 D]x3|', (d, p) => adjustRepeat(d, p, -1))).toBe('Hu Tao [N2 D]x2|');
		expect(run('Hu Tao 9[C]|', (d, p) => adjustRepeat(d, p, 1))).toBe('Hu Tao 10[C]|');
		expect(run('Hu Tao [C|]', (d, p) => adjustRepeat(d, p, 1))).toBe('Hu Tao 2[C|]');
	});
	it("opens with the key's own count, set before typing", () => {
		expect(run('Hu Tao N1|', (d, p) => pressRepeat(d, p, p, 4))).toBe('Hu Tao N1 4[|]');
	});
	it('stops at two and at REPEAT_MAX, for the key and the text alike', () => {
		expect(stepRepeat(2, -1)).toBeNull();
		expect(stepRepeat(REPEAT_MAX, 1)).toBeNull();
		expect(stepRepeat(3, 1)).toBe(4);
		expect(run(`Hu Tao ${REPEAT_MAX}[C]|`, (d, p) => adjustRepeat(d, p, 1))).toBe('null');
	});
	it('steps out with Done', () => {
		expect(run('Hu Tao 2[N1 C|] Q', leaveGroup)).toBe('Hu Tao 2[N1 C]| Q');
	});
	it('reads the group around the caret', () => {
		const [d, p] = at('Hu Tao 3[N1| C]');
		expect(keyContext(d, p).group?.count).toBe(3);
		expect(keyContext(d, p).name).toBe('Hu Tao');
	});
});

describe('⌫ removes a whole token', () => {
	const bs = (marked: string) => {
		const [d, p] = at(marked);
		return apply(d, backspace(d, p, p));
	};
	it('removes the token before the caret, never a letter', () => {
		expect(bs('Bennett E hE|')).toBe('Bennett E|');
		expect(bs('Bennett E ~1.5s|')).toBe('Bennett E|');
		expect(bs('Bennett QEN2|')).toBe('Bennett QE|');
		expect(bs('Bennett E| Q')).toBe('Bennett| Q');
	});
	it('removes a switch with its >', () => {
		expect(bs('Xiangling E > Bennett|')).toBe('Xiangling E|');
		expect(bs('Xiangling E >|')).toBe('Xiangling E|');
	});
	it('undoes a mid-turn switch in one press', () => {
		expect(bs('Xiangling E > Bennett| > Xiangling Q')).toBe('Xiangling E| Q');
	});
	it('removes the first name with its join', () => {
		expect(bs('Bennett| > Hu Tao E')).toBe('|Hu Tao E');
	});
	it('takes a group whole, an empty pair, or just the brackets', () => {
		expect(bs('Hu Tao E 2[N1 C]|')).toBe('Hu Tao E|');
		expect(bs('Hu Tao E 2[|]')).toBe('Hu Tao E|');
		expect(bs('Hu Tao E 2[|N1 C]')).toBe('Hu Tao E |N1 C');
		expect(bs('Hu Tao E 2[N1 C|]')).toBe('Hu Tao E 2[N1|]');
	});
	it('removes a selection as it is', () => {
		expect(apply('Bennett E Q', backspace('Bennett E Q', 7, 9))).toBe('Bennett| Q');
	});
	it('does nothing at the start', () => {
		expect(bs('|Bennett')).toBe('null');
	});
});

describe('◀ ▶ step by token', () => {
	const doc = 'Hu Tao E 2[N1 C] > Bennett Q';
	it('stops at each token end and just inside a group', () => {
		const stops: number[] = [];
		for (let p = 0; p < doc.length; ) stops.push((p = stepCaret(doc, p, 1)));
		const marks = stops.map((s) => doc.slice(0, s));
		expect(marks).toEqual([
			'Hu Tao',
			'Hu Tao E',
			'Hu Tao E 2[',
			'Hu Tao E 2[N1',
			'Hu Tao E 2[N1 C',
			'Hu Tao E 2[N1 C]',
			'Hu Tao E 2[N1 C] >',
			'Hu Tao E 2[N1 C] > Bennett',
			doc
		]);
		expect(stepCaret(doc, doc.length, -1)).toBe(doc.indexOf(' Q'));
		expect(stepCaret(doc, 3, -1)).toBe(0);
	});
});

describe("the box's band marks the caret's turn", () => {
	/** The band's text, or null. */
	const band = (marked: string) => {
		const [doc, pos] = at(marked);
		const t = turnAt(doc, pos);
		return t ? `${t.name}: ${doc.slice(t.from, t.to)}` : null;
	};
	it('covers the turn the caret is in, from its name to its last action', () => {
		expect(band('Aino E Q| > Ineffa E')).toBe('Aino: Aino E Q');
		expect(band('Aino E Q > Ineffa E|')).toBe('Ineffa: Ineffa E');
		expect(band('Aino E| Q > Ineffa E')).toBe('Aino: Aino E Q');
	});
	it('takes a repeat group whole', () => {
		expect(band('Aino E > Ineffa 2[N1 C]|')).toBe('Ineffa: Ineffa 2[N1 C]');
	});
	it('a caret past a `>` is in the turn after it', () => {
		expect(band('Aino E > |Ineffa E')).toBe('Ineffa: Ineffa E');
	});
	it('marks nothing with one turn, or in a turn with no name yet', () => {
		expect(band('Aino E Q|')).toBeNull();
		expect(band('Aino E > |')).toBeNull();
	});
});

describe("the box's hint names a token by kind", () => {
	const kind = (marked: string) => {
		const [doc, pos] = at(marked);
		const h = tokenHint(doc, pos);
		return h ? `${h.kind}${h.hold ? ' hold' : ''} ${h.name}` : null;
	};
	it('names the turn for an action', () => {
		expect(kind('Aino |E > Bennett Q')).toBe('skill Aino');
		expect(kind('Aino E > Bennett |Q')).toBe('burst Bennett');
		expect(kind('Bennett |hE')).toBe('skill hold Bennett');
	});
	it('reads attacks, waits and a name', () => {
		expect(kind('Aino |N3')).toBe('normal Aino');
		expect(kind('Aino |C')).toBe('charged Aino');
		expect(kind('Aino |D')).toBe('dash Aino');
		expect(kind('Aino |~1s')).toBe('wait Aino');
		expect(kind('|Aino E')).toBe('character Aino');
	});
	it('reaches inside a repeat group, whose brackets are the repeat', () => {
		expect(kind('Aino |2[N1 C]')).toBe('repeat Aino');
		expect(kind('Aino 2[N1 |C]')).toBe('charged Aino');
	});
	it('has nothing for a separator', () => {
		expect(kind('Aino E |> Bennett')).toBeNull();
	});
});
