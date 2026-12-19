import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain .mjs script module, untyped
import { cleanText, patchOf, PREP_WINDOW_DAYS, releaseGate } from './yatta.mjs';

const at = (iso: string) => Date.parse(iso);

describe('the advance-source release gate', () => {
	// Yatta stamps 7.3's characters 2026-12-14T22:00Z, before patch day 2026-12-16.
	const release73 = at('2026-12-14T22:00:00Z');

	it('puts a release stamped before patch day in its own patch', () => {
		const p = patchOf(release73);
		expect(p.date.toISOString().slice(0, 10)).toBe('2026-12-16');
		expect(p.version).toBe('7.3');
	});

	it('names a patch season-dates.json lists without counting', () => {
		const p = patchOf(at('2026-11-02T22:00:00Z'));
		expect(p).toMatchObject({ version: '7.2', counted: false });
	});

	it("refuses a character until twelve days before its patch, the livestream's Friday", () => {
		expect(PREP_WINDOW_DAYS).toBe(12);
		expect(() => releaseGate(release73, at('2026-12-03T23:59:00Z'))).toThrow(
			/prepared from 2026-12-04/
		);
		expect(releaseGate(release73, at('2026-12-04T00:00:00Z')).version).toBe('7.3');
	});

	it('refuses a character with no release date', () => {
		expect(() => releaseGate(0)).toThrow(/unannounced/);
	});
});

describe("Yatta's kit text in genshin-db's form", () => {
	it('bolds a linked term, drops colour, and keeps the PC wording', () => {
		const raw =
			'#{LAYOUT_MOBILE#Tap}{LAYOUT_PC#Press}{LAYOUT_PS#Press}: the <color=#FFD780FF>{LINK#N1}Detection Core{/LINK}</color> and <color=#FFD780FF>Plain</color>\\nnext';
		expect(cleanText(raw)).toBe('Press: the **Detection Core** and Plain\nnext');
	});
});
