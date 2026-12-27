/**
 * summonTicks.test.ts — the summon half of the elemental-application stream
 * (gauge round L5e-b).
 *
 * ⚓ WHY THIS EXISTS. L5e-b added 88 applications to the corpus — summon ticks
 * finally reaching the gauge — and the entire 1,509-test suite passed before and
 * after, because nothing asserted on summon-borne applications at all. A change
 * that large should not be able to land invisibly, and the oracle
 * (`audit-gcsim-reactions.mjs`) is not a gate: it needs a gcsim checkout and it
 * reports rather than fails.
 *
 * ⚠️ These assert on `ParsedRotation.applications` — a public field — rather
 * than on anything inside `$lib/sim`, so a refactor of the chain that preserves
 * behaviour keeps them green. Exact counts are used where the count IS the
 * mechanism (a gate that halves a series is only observable as a count), and the
 * derivation is written beside each one so a future reader can tell a real
 * regression from a data edit.
 *
 * ⚠️⚠️ TWO PATHS ARE DELIBERATELY UNTESTED because the corpus cannot reach them:
 * NO ticking summon declares `terminatesOn: 'swap'`, and NO ticking summon
 * carries `durationExtensions`. So the swap clamp and the live-uptime read in
 * `scheduleSummonTicks` have no observable case today. ⛔ Do not "cover" them
 * with a hand-built fixture summon — that would test the test's fixture, not the
 * corpus — but ⚠️ do add a case here the moment a character authors one.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation } from '$lib/utils/notationParser';
import type { CharacterData } from '$lib/types/character';

const modules = import.meta.glob('../data/characters/*.json', { eager: true });
const all: CharacterData[] = Object.values(modules).map(
	(m) => (m as { default: CharacterData }).default
);
const byName = new Map(all.map((c) => [c.displayName, c]));
const lookup = (name: string): CharacterData | null => byName.get(name) ?? null;

const parse = (notation: string) => parseNotation(notation, lookup, 8, {}, {}, undefined);

/** Applications a given character put on the target, in seconds. */
const appsOf = (notation: string, characterId: string): number[] =>
	(parse(notation).applications ?? [])
		.filter((a) => a.characterId === characterId)
		.map((a) => +(a.time / 60).toFixed(2));

/** The summon windows a rotation opens, in seconds. */
const summonWindows = (notation: string) =>
	parse(notation)
		.windows.filter((w) => w.kind === 'summon')
		.map((w) => ({ label: w.label, start: w.start / 60, end: w.end / 60 }));

describe('summon ticks feed the gauge', () => {
	it("applies Guoba's ticks even though Xiangling's E applies nothing itself", () => {
		// ⚓ The cleanest case in the corpus: Xiangling's E authors `application: []`
		// — MEASURED to apply no Pyro at the cast — so every application here comes
		// from the summon and nothing else can account for it. Guoba spawns at
		// +13f and ticks every 1.667s after a 1.883s first delay, `icdGate: 'none'`.
		const apps = appsOf('Xiangling E', 'xiangling');
		expect(apps).toEqual([2.1, 3.77, 5.43, 7.1]);

		// …and they all land inside the summon's own window.
		const [guoba] = summonWindows('Xiangling E');
		expect(guoba.label).toBe('Guoba');
		for (const t of apps) {
			expect(t).toBeGreaterThanOrEqual(guoba.start);
			expect(t).toBeLessThan(guoba.end);
		}
	});

	it('stops ticking when the summon ends, not when the rotation does', () => {
		// A 600s wait after a 10s summon must not produce 600s of ticks — the chain
		// is bounded by the summon, and `clock.drain()` runs the tail without
		// stretching the ruler. ⚓ This is the runaway-chain guard: a self-
		// rescheduling task that failed to check liveness would hang the parse
		// rather than fail an assertion, so a HANG here IS the signal.
		//
		// ⚠️ What this actually covers, measured by breaking it: the chain is
		// bounded TWICE — once before scheduling the next tick and once when that
		// tick fires — and either bound alone still terminates it. So removing
		// just one is NOT caught here, and that is redundancy rather than a
		// coverage gap; removing BOTH hangs this test, which is the state worth
		// catching. ⛔ Don't "simplify" by deleting one on the strength of the
		// suite staying green: the fire-time check is what a shrinking window
		// needs, and the corpus simply cannot express one yet (see the header).
		const apps = appsOf('Xiangling Q ~600s', 'xiangling');
		const [pyronado] = summonWindows('Xiangling Q ~600s');
		expect(pyronado.label).toBe('Pyronado');
		expect(apps.length).toBeLessThan(12);
		expect(Math.max(...apps)).toBeLessThan(pyronado.end);
	});

	it('is time-ordered', () => {
		// ⚠️ `applications` is documented as being in time order and OFFER order is
		// not: the cast pipeline advances the clock before the emitters run, so a
		// cast's own application is scheduled into the past and clamped, and
		// `Band.TICK` sorts ahead of `Band.LAND` at the clamped frame. The
		// projection sorts; this pins that it keeps doing so.
		const apps = (parse('Bennett Q E > Xiangling E Q > Fischl E Q').applications ?? []).map(
			(a) => a.time
		);
		expect(apps.length).toBeGreaterThan(10);
		for (let i = 1; i < apps.length; i++) expect(apps[i]).toBeGreaterThanOrEqual(apps[i - 1]);
	});
});

describe('the authored ICD gate decides how much of a series applies', () => {
	it("applies EVERY tick when the series declares icdGate: 'none'", () => {
		// Pyronado: spawns +56f, `firstTickDelay: 0`, interval 1.217s over a 10s
		// life = 9 ticks, all of which apply because the series is authored
		// `icdGate: 'none'` — matching gcsim, which applies on all 9.
		// ⚠️ The 10th application is the burst's own hit (`application[]` frame 18);
		// its two later entries are eaten by the cast's own ICD counter.
		const apps = appsOf('Xiangling Q', 'xiangling');
		expect(apps.length).toBe(10);
		// The nine tick applications are evenly spaced at the authored interval.
		const ticks = apps.filter((t) => t >= 0.93);
		expect(ticks.length).toBe(9);
		for (let i = 1; i < ticks.length; i++) expect(ticks[i] - ticks[i - 1]).toBeCloseTo(1.22, 1);
	});

	it('applies only part of a series when the gate is absent (standard ICD)', () => {
		// Kuki's Grass Ring authors no gate, so it takes standard ICD. Eight ticks
		// at 1.5s fit its 12s life; standard ICD (3 hits / 2.5s) lets four through.
		// ⚓ THE CONTRAST IS THE POINT — same shape as Pyronado above, different
		// outcome, and the only difference is the authored gate.
		const apps = appsOf('Kuki Shinobu E', 'kuki_shinobu');
		const [ring] = summonWindows('Kuki Shinobu E');
		expect(ring.label).toBe('Grass Ring of Sanctification');
		// One cast application plus a THINNED tick series: fewer than the eight
		// ticks the lane draws, and more than none.
		const ticks = apps.filter((t) => t > ring.start);
		expect(ticks.length).toBeGreaterThan(0);
		expect(ticks.length).toBeLessThan(8);
		expect(ticks.length).toBe(4);
	});

	it('⚓ one clock never runs two windows — a shared LABEL is not a shared counter', () => {
		// 🐛 Promoted from a real bug (summon-conditions round, 2026-09-19). Emilie's
		// burst Level 3 Case wears the E Case's label so that it STOWS it, and a
		// tick series' ICD clock was keyed by label — so the E Case's 120f
		// first-only window and the volley's standard one alternated on a single
		// counter. The volley's first hit then applied nothing, because the E Case
		// had ticked 39f before it. gcsim has them on ICDTagEmilieLumidouce and
		// ICDTagElementalBurst: the first Level 3 hit applies.
		const notation = 'Emilie E Q';
		const cases = summonWindows(notation).filter((w) => w.label === 'Lumidouce Case');
		// E Case · the burst's Level 3 Case · the Case the burst leaves behind.
		expect(cases.length).toBe(3);
		const level3 = cases[1];
		// The volley's first hit lands 30f after the Case spawns (`firstTickDelay`).
		const firstVolley = +(level3.start + 0.5).toFixed(2);
		expect(appsOf(notation, 'emilie')).toContain(firstVolley);
	});
});

describe('a recast truncates the running chain', () => {
	it('does not double Oz when the burst replaces the skill-spawned one', () => {
		// Fischl's E and Q both leave an Oz, and both declare
		// `terminatesOn: 'recast'` — so the burst REPLACES the skill's rather than
		// running beside it. ⚓ The chain stops via a generation stamp; nothing
		// cancels the scheduled task.
		const eOnly = appsOf('Fischl E', 'fischl');
		const eThenQ = appsOf('Fischl E Q', 'fischl');

		// Two windows, but the first is truncated to the second's spawn.
		const wins = summonWindows('Fischl E Q');
		expect(wins.length).toBe(2);
		expect(wins[0].end).toBeCloseTo(wins[1].start, 5);

		// ⚓ The load-bearing assertion: adding the burst adds its own cast
		// application, and NOT a second Oz's worth of ticks.
		const tickCount = (apps: number[], from: number) => apps.filter((t) => t > from).length;
		expect(tickCount(eThenQ, wins[1].start)).toBe(tickCount(eOnly, wins[0].start));
	});
});

// ── A summon its owner's OTHER cast ends (2026-09-19) ────────────────────────
//
// `Summon.terminatesOn: 'skill' | 'burst'`. Mavuika's Ring is gone the instant
// she casts her burst (gcsim `Burst()` → `enterBike()`); we kept its whole
// schedule and applied Pyro at 4 / 8 / 12s from an entity the game had deleted.
describe("a summon ends on its owner's other cast", () => {
	it("⚓ Mavuika's Ring stops at the burst — window, markers and applications agree", () => {
		const r = parse('Mavuika E ~5s Q ~8s');
		const burst = r.events.find((e) => e.kind === 'cast' && e.ability === 'burst')!;
		const ring = r.windows.find((w) => w.kind === 'summon' && w.characterId === 'mavuika');
		if (!ring || ring.kind !== 'summon') throw new Error('no Ring');
		// Cut at the cast's START — nothing of the burst has to exist yet.
		expect(ring.end).toBe(burst.time);
		expect(ring.naturalEnd).toBeGreaterThan(ring.end);
		const ticks = ring.ticks ?? [];
		expect(ticks.length).toBeGreaterThanOrEqual(2);
		expect(ticks.every((t) => t < burst.time)).toBe(true);
		// ⚓ Both readers: no entity application after the Ring is gone.
		const apps = (r.applications ?? [])
			.filter((a) => a.characterId === 'mavuika')
			.map((a) => a.time);
		for (const t of ticks) expect(apps).toContain(t);
		// After the Ring is gone the only Pyro of hers is the burst's own hit —
		// it was one application per 2s for the rest of the Ring's 12.4s.
		expect(apps.filter((t) => t > ring.end)).toHaveLength(1);
	});

	it('the burst alone, and a Ring cast AFTER it, are untouched', () => {
		const alone = parse('Mavuika E ~13s').windows.find((w) => w.kind === 'summon')!;
		expect(alone.kind === 'summon' && alone.end).toBe(
			alone.kind === 'summon' ? alone.naturalEnd : -1
		);
		const after = parse('Mavuika Q E ~13s').windows.find((w) => w.kind === 'summon')!;
		expect(after.kind === 'summon' && after.end).toBe(
			after.kind === 'summon' ? after.naturalEnd : -1
		);
	});

	it("Gorou's burst destroys the War Banner, and the next E raises a fresh one", () => {
		const wins = parse('Gorou E ~3s Q ~10s E').windows.filter(
			(w) => w.kind === 'summon' && w.label === "General's War Banner"
		);
		expect(wins).toHaveLength(2);
		const q = parse('Gorou E ~3s Q ~10s E').events.find(
			(e) => e.kind === 'cast' && e.ability === 'burst'
		)!;
		expect(wins[0].end).toBe(q.time);
		expect(wins[1].kind === 'summon' && wins[1].end).toBe(
			wins[1].kind === 'summon' ? wins[1].naturalEnd : -1
		);
	});
});

// ── A tick series whose CADENCE is conditional (2026-08-18) ──────────────────
//
// ⚓ Two authors, two gate kinds. Aino's burst ticks at 0.7s instead of 1.5s
// under Moonsign: Ascendant Gleam (`teamFaction`, a TEAM fact); Ororon's ticks
// at 0.75s instead of 1s at C4 (`constellation`, a per-character fact). Both are
// authored as TWO series with mutually exclusive conditions, which is what makes
// the ICD group and the tick cap able to change with the rate.
describe('a conditional cadence — the faster-tick class', () => {
	const parseAt = (notation: string, cons: Record<string, number> = {}) =>
		parseNotation(notation, lookup, 8, cons, {}, undefined);
	const ticksOf = (notation: string, label: string, cons: Record<string, number> = {}) =>
		parseAt(notation, cons)
			.windows.filter((w) => w.kind === 'summon' && w.label === label)
			.flatMap((w) => (w as { ticks?: number[] }).ticks ?? []);
	const appsAt = (notation: string, characterId: string, cons: Record<string, number> = {}) =>
		parseAt(notation, cons)
			.applications.filter((a) => a.characterId === characterId)
			.map((a) => +(a.time / 60).toFixed(2));

	it('⚓ Aino ticks 10 times without a Moonsign partner and 21 times with one', () => {
		// The TEAM decides the cadence, and nothing else about the rotation changes.
		// ⚠️ Kaeya is not Moonsign; Nefer is. gcsim's `GetMoonsignLevel() >= 2` is
		// two members, and Aino counts as one of them.
		expect(ticksOf('Aino Q > Kaeya N5 N5 N5', 'Cool Your Jets Ducky')).toHaveLength(10);
		expect(ticksOf('Aino Q > Nefer N5 N5 N5', 'Cool Your Jets Ducky')).toHaveLength(21);
	});

	it('⚓⚓ the markers and the applications read ONE answer', () => {
		// ⚠️⚠️ THE BUG THIS EXISTS FOR. `summonTickSeries` drops only a DEFINITIVE
		// false, so a pair of gated series whose condition is UNRESOLVABLE does not
		// abstain — it fires BOTH. Measured before the fix: Aino drew 10 markers and
		// applied 12, from two cadences running at once. The counts below are only
		// consistent while both readers get the same condition context.
		const slow = appsAt('Aino Q > Kaeya N5 N5 N5', 'aino');
		const fast = appsAt('Aino Q > Nefer N5 N5 N5', 'aino');
		// 10 ticks on the standard window apply every third; 21 ticks at 42f apply
		// whenever the 108f timer has lapsed, i.e. every 126f.
		expect(slow).toEqual([2.22, 5.22, 8.22, 11.22, 14.22]);
		expect(fast).toEqual([2.22, 4.32, 6.42, 8.52, 10.62, 12.72, 14.82]);
	});

	it('⚓ the ICD GROUP travels with the rate, not just the interval', () => {
		// Ascendant Gleam swaps `ICDGroupDefault` (150f / every 3) for
		// `ICDGroupAinoBurstMoonHit` (108f / every 4). At 21 ticks under the OLD
		// group the applications would fall every 150f; they fall every 126f.
		const fast = appsAt('Aino Q > Nefer N5 N5 N5', 'aino');
		const gaps = fast.slice(1).map((t, i) => +(t - fast[i]).toFixed(2));
		expect(new Set(gaps)).toEqual(new Set([2.1]));
	});

	it('⚓ Ororon takes his faster cadence from a CONSTELLATION, not the team', () => {
		// 9 ticks at 1s; 11 at 0.8s ("rotates 25% faster" is a RATE — see the
		// curator note, which records the 0.05s we deliberately differ from gcsim by).
		expect(ticksOf('Ororon Q > Kaeya N5 N5', 'Supersonic Oculus')).toHaveLength(9);
		expect(ticksOf('Ororon Q > Kaeya N5 N5', 'Supersonic Oculus', { ororon: 4 })).toHaveLength(11);
		// ⚠️ And his gate does NOT travel with it — the group is a property of the
		// attack rather than of the rate, so applications stay 3s apart either way.
		// ⚠️ 3.2s apart, not 3.0: the 180f timer lets the FIRST tick at or after it
		// through, and at a 0.8s cadence that lands on the fourth. ⛔ A gate does not
		// impose its own period on a series — it filters the series' own instants.
		expect(appsAt('Ororon Q > Kaeya N5 N5', 'ororon', { ororon: 4 })).toEqual([0.6, 0.8, 4, 7.2]);
	});

	it('⚓ Aino’s C2 fires off a TEAMMATE’s hit, on the duck’s own lane', () => {
		// The coordinated attack: hosted on the burst's summon, so the summon's
		// liveness is the window and its markers land where the kit says the water
		// ball comes from. ⚠️ `source: 'others'` is the off-field half — her own
		// swings must not fire it.
		const base = ticksOf('Aino Q > Kaeya N5 N5 N5', 'Cool Your Jets Ducky').length;
		const withC2 = ticksOf('Aino Q > Kaeya N5 N5 N5', 'Cool Your Jets Ducky', { aino: 2 }).length;
		expect(withC2).toBeGreaterThan(base);
		// Aino alone, swinging herself: her own hits are excluded, so nothing extra.
		expect(ticksOf('Aino Q N5 N5 N5', 'Cool Your Jets Ducky', { aino: 2 })).toHaveLength(
			ticksOf('Aino Q N5 N5 N5', 'Cool Your Jets Ducky').length
		);
	});
});

describe("Lumi's strike sequence (Lumi round, 2026-10-17)", () => {
	// ⚓ Each case replays one of Nate's live combat logs (2026-10-14,
	// `assets-src/ingame-logs/2026-10-14/linnea-*.PNG`; docs/rounds/summon-tick-gaps-round.md
	// §1.5) — the strike instants and the Geo applications, held to the log's
	// run-to-run jitter (±0.06s per gap, so 0.1s) once the log's clock is aligned
	// to the cast. The two E logs open 0.136s apart (1.753 / 1.889s), so the
	// alignment may move up to 0.15s.
	// ⚠️ A strike's TYPE is not public IR, but the gaps say it: a Heavy is the
	// strike 108f after a Pound and applies nothing.
	const fromCast = (notation: string, kind: 'skill' | 'burst') => {
		const r = parse(notation);
		const cast = r.events.find(
			(e) => e.kind === 'cast' && e.characterId === 'linnea' && e.ability === kind
		)!;
		const s = (t: number) => (t - cast.time) / 60;
		return {
			strikes: r.windows
				.filter((w) => w.kind === 'summon' && w.label === 'Lumi')
				.flatMap((w) => (w as { ticks?: number[] }).ticks ?? [])
				.map(s),
			apps: r.applications.filter((a) => a.characterId === 'linnea').map((a) => s(a.time))
		};
	};
	const matchLog = (
		got: { strikes: number[]; apps: number[] },
		log: { strikes: number[]; apps: number[] }
	) => {
		expect(got.strikes).toHaveLength(log.strikes.length);
		expect(got.apps).toHaveLength(log.apps.length);
		// The log's clock starts at an unknown instant near the cast, so the
		// offset is FITTED (the mean residual over the strikes) and bounded by the
		// spread of the runs; every instant must then sit within the jitter.
		const offset =
			got.strikes.reduce((sum, t, i) => sum + t - log.strikes[i], 0) / got.strikes.length;
		expect(Math.abs(offset)).toBeLessThan(0.15);
		for (const k of ['strikes', 'apps'] as const)
			got[k].forEach((t, i) => expect(Math.abs(t - offset - log[k][i])).toBeLessThan(0.1));
	};

	it('on a Hydro aura: opens on a Pound, then Heavy · Pound · Pound (the E log)', () => {
		// Furina's Salon keeps Hydro on the target, as the log's dummy aura did.
		matchLog(fromCast('Furina E > Linnea E ~25s', 'skill'), {
			strikes: [
				1.753, 3.613, 4.663, 7.033, 8.864, 9.914, 12.223, 13.963, 15.013, 17.353, 19.093, 20.144,
				22.543, 24.313, 25.363
			],
			// Every one a Lunar-Crystallize in the log. ⚠️ 17.684 is the Pound's SECOND
			// hit, and its Moondrifts are what let the Heavy at 19.093 strike.
			apps: [1.753, 4.663, 7.363, 10.183, 15.013, 17.684, 20.504, 25.363]
		});
	});

	it('with no aura: Pounds only, 144f apart, both hits on one standard counter', () => {
		matchLog(fromCast('Linnea E ~25s', 'skill'), {
			// The eleventh Pound is inside her 25s only because she appears 62f in.
			strikes: [1.889, 4.35, 6.69, 9.089, 11.46, 13.86, 16.289, 18.629, 20.999, 23.37, 25.829],
			// Pairs 3, 6 and 9 apply nothing; 2, 5 and 8 apply on their second hit.
			apps: [1.889, 4.649, 9.089, 11.822, 16.289, 19.019, 23.37]
		});
	});

	it('from a burst with Lumi absent: first strike 214f after the cast (the Q log)', () => {
		// The screenshot ends at 19.559s; the rest of the run is off the page.
		const got = fromCast('Furina E > Linnea Q ~25s', 'burst');
		matchLog(
			{ strikes: got.strikes.slice(0, 10), apps: got.apps.slice(0, 6) },
			{
				strikes: [3.569, 5.4, 6.42, 8.82, 10.65, 11.64, 13.979, 15.839, 16.859, 19.169],
				apps: [3.569, 6.42, 9.18, 11.969, 16.859, 19.559]
			}
		);
	});

	it("a burst before the skill's Lumi spawns replaces her — no window ends before it starts", () => {
		// The Q lands 15f after the E; the E's Lumi would have appeared at 62f.
		const lumi = summonWindows('Linnea E Q').filter((w) => w.label === 'Lumi');
		expect(lumi).toHaveLength(1);
		expect(lumi[0].end).toBeGreaterThan(lumi[0].start);
	});

	// ⚓ Continuous Tapping (Million Ton Crush round, 2026-12-03): five presses
	// (four do not trigger it, the 2026-10-14 log), then Ultimate Power's one
	// Crush and Standard Power's Pounds. The presses and the Crush are merged
	// gcsim's (44 + 3×16 + 31 = 123f); the log, 124f, is the independent check.
	it('five presses: Million Ton Crush, then Pounds 322f apart (the Ultimate Power log)', () => {
		matchLog(fromCast('Linnea E E E E E ~25s', 'skill'), {
			// 2.07 is the Crush, which applies nothing; every Pound's first hit
			// applies, its second (21f later, inside the 2.5s window) does not.
			strikes: [2.07, 4.349, 9.779, 15.119, 20.519, 25.829],
			apps: [4.35, 9.779, 15.119, 20.52, 25.829]
		});
	});

	it('a press before Lumi appears cancels her: one Lumi, from the last press', () => {
		// The second press is 44f after the first; the first's Lumi would have
		// appeared at 62f, and must not stand from there to the second's.
		const lumi = summonWindows('Linnea E E').filter((w) => w.label === 'Lumi');
		expect(lumi).toHaveLength(1);
		expect(lumi[0].start).toBeCloseTo((44 + 34) / 60, 6);
	});

	// gcsim `scheduleSummonLumiSuperUnlessRecast`: 0.3s after the press's own
	// animation, 44f for the first press and 16f for a later one.
	it.each([
		['one press', 'Linnea E', 44 + 18],
		['two presses', 'Linnea E E', 44 + 16 + 18],
		['four presses', 'Linnea E E E E', 76 + 16 + 18]
	])('%s: Lumi appears 0.3s after the last press ends', (_, notation, at) => {
		const [lumi] = summonWindows(notation).filter((w) => w.label === 'Lumi');
		expect(lumi.start).toBeCloseTo(at / 60, 6);
	});

	it('she first strikes 47f after she appears, 109f after a single press (the E logs)', () => {
		const first = (notation: string) => fromCast(notation, 'skill').strikes[0] * 60;
		expect(first('Linnea E ~5s')).toBeCloseTo(109, 6);
		expect(first('Linnea E E ~5s')).toBeCloseTo(44 + 34 + 47, 6);
	});

	it('a burst after the taps re-summons Lumi in Standard Power and keeps the Crush', () => {
		// The Q waits out the fifth press's 124f (92 + 124 = 216f). The Crush is at
		// 123f. The old Lumi stops at the press (gcsim's skillSrc), so nothing strikes
		// until the deploy delay (Q + 214f), then every 322f, with no Heavy.
		const { strikes } = fromCast('Linnea E E E E E Q ~25s', 'skill');
		const q = 216;
		const f = (frames: number) => frames / 60;
		expect(strikes[0]).toBeCloseTo(f(123), 6);
		expect(strikes.slice(1, 4)).toEqual([q + 214, q + 214 + 322, q + 214 + 644].map(f));
	});

	it("C1's Field Catalog is granted by the first press only (gcsim c1OnSkill)", () => {
		const r = parseNotation('Linnea E E E Q', lookup, 8, { linnea: 1 }, {}, undefined);
		const q = r.events.find((e) => e.kind === 'cast' && e.ability === 'burst');
		expect(q && q.kind === 'cast' ? q.stackContext?.get('fieldCatalog') : undefined).toBe(6);
	});

	// gcsim `SetCD(skill, 18s)` at the first press; the later taps leave it alone.
	const skillCasts = (notation: string) =>
		parse(notation).events.filter((e) => e.kind === 'cast' && e.ability === 'skill');
	it.each([
		['one press', 'Linnea E'],
		['two presses', 'Linnea E E'],
		['five presses', 'Linnea E E E E E']
	])('%s: the 18s cooldown starts at the first press', (_, notation) => {
		const [first] = skillCasts(notation);
		expect(first.kind === 'cast' && first.readyAt! - first.time).toBe(18 * 60);
	});

	it('a sixth press waits for that cooldown', () => {
		const casts = skillCasts('Linnea E E E E E E');
		expect(casts[5].time - casts[0].time).toBe(18 * 60);
	});

	it('a press after Lumi has appeared is a new skill, not a tap', () => {
		const [a, b] = skillCasts('Linnea E ~1s E');
		expect(b.time - a.time).toBe(18 * 60);
	});
});

describe("Nilou's Tranquility Aura — applies, never hits (2026-10-17)", () => {
	// ⚓ Nate's live log (C1, a Dendro aura): Hydro every 2.0s from the Water
	// Wheel, TEN applications over 18s, and no damage line. gcsim: a 30f attempt
	// behind a 114f first-only window.
	const run = (c: number) => {
		const r = parseNotation(
			'Nahida E > Nilou E E E E ~20s',
			lookup,
			8,
			{ nilou: c },
			{},
			undefined
		);
		const ww = r.events.find(
			(e) =>
				e.kind === 'cast' &&
				(e as { abilityId?: string }).abilityId === 'nilou__skill__whirling_steps_3'
		)!;
		const aura = r.windows.find((w) => w.kind === 'summon' && w.label === 'Tranquility Aura')!;
		const apps = r.applications
			.filter((a) => a.characterId === 'nilou' && a.time >= ww.time + 41 && a.time !== ww.time + 43)
			.map((a) => a.time - ww.time);
		return { apps, aura };
	};

	it('every 120f from the aura, ten at C1 and seven at C0', () => {
		expect(run(1).apps).toEqual(Array.from({ length: 10 }, (_, k) => 41 + 120 * k));
		expect(run(0).apps).toEqual(Array.from({ length: 7 }, (_, k) => 41 + 120 * k));
	});

	it('draws no markers — it lands no hit', () => {
		expect((run(1).aura as { ticks?: number[] }).ticks).toBeUndefined();
	});
});

describe('Kokomi A1 Tamakushi Casket: the burst refreshes a live Bake-Kurage (2026-11-06)', () => {
	// gcsim `kokomi/burst.go` queues `a1` 46f after the burst; `asc.go` a1 SETS the
	// jellyfish's status to 12 s remaining if it is still out. The tick task keeps
	// its phase. gcsim (E at f1, Q at f264): 7 ticks without the burst, 9 with it.
	const KK = 'sangonomiya_kokomi';
	const run = (n: string) => {
		const r = parse(n);
		const jelly = r.windows.find((w) => w.kind === 'summon' && w.characterId === KK)!;
		const ticks = r.applications
			.filter((a) => a.characterId === KK && a.castKind === 'skill')
			.map((a) => a.time);
		return { end: jelly.end, ticks };
	};
	/** The markers the lane draws (finalize's walk), as instants. */
	const markers = (n: string) =>
		(
			parse(n).windows.find((w) => w.kind === 'summon' && w.characterId === KK) as {
				ticks?: { time: number }[] | number[];
			}
		).ticks?.map((t) => (typeof t === 'number' ? t : t.time));

	it('without a burst the jellyfish lives its 12.5 s and ticks 7 times', () => {
		// gcsim `skill.go`: a tick at the hitmark (24f), then the repeating task
		// queued at hitmark + 126, then every 120f (2026-11-08; was 6f early).
		expect(run('Kokomi E')).toEqual({ end: 774, ticks: [24, 150, 270, 390, 510, 630, 750] });
	});

	it('⚓ a burst while it is out sets 12 s remaining at Q + 46f, and the 2 s phase holds', () => {
		// Q at 263f → refresh at 309f → end 309 + 720 = 1029f; ticks go on at 870, 990.
		expect(run('Kokomi E ~3.37s Q')).toEqual({
			end: 1029,
			ticks: [24, 150, 270, 390, 510, 630, 750, 870, 990]
		});
	});

	it("⚓⚓ the lane's markers and the gauge's ticks read one answer", () => {
		for (const n of ['Kokomi E', 'Kokomi E ~3.37s Q']) expect(markers(n)).toEqual(run(n).ticks);
	});

	it('a burst after it has gone, or whose 46f lands after its end, refreshes nothing', () => {
		expect(run('Kokomi E ~11.5s Q').end).toBe(774);
		expect(run('Kokomi E ~14s Q').end).toBe(774);
	});
});

describe('summon ticks land on the frame gcsim deals their damage (2026-11-08)', () => {
	// ⚓ A tick's instant is when its hit lands, not when gcsim's tick task runs:
	// `QueueAttack(ai, pattern, delay, …)` lands `delay` frames after the task.
	// Read from the Go, then checked against `audit-gcsim-frames.mjs` §5a.
	const markers = (notation: string, characterId: string) =>
		parse(notation)
			.windows.filter((w) => w.kind === 'summon' && w.characterId === characterId)
			.flatMap((w) => (w as { ticks?: number[] }).ticks ?? []);

	it("Gorou's Crystal Collapse lands 1f after its 90f task (`gorou/burst.go`)", () => {
		expect(markers('Gorou Q', 'gorou')).toEqual([122, 212, 302, 392, 482]);
	});

	it("Kuki's ring hits 2f after its bell task; the heal is the task's own frame (`kuki/skill.go`)", () => {
		const damage = [115, 205, 295, 385, 475, 565, 655, 745];
		const heal = damage.map((t) => t - 2);
		expect(markers('Kuki Shinobu E', 'kuki_shinobu')).toEqual(
			[...damage, ...heal].sort((a, b) => a - b)
		);
	});

	it("Yae's Sesshou Sakura strikes 1f after its 176f task (`yaemiko/kitsune.go`)", () => {
		expect(markers('Yae Miko E', 'yae_miko')).toEqual([121, 297, 473, 649, 825, 1001, 1177, 1353]);
	});

	it("Mizuki's snacks burst at the end of their 0.3 s pickup lock (`mizuki/snack.go`)", () => {
		// Spawned every 90f from the burst's hitmark (93f); a snack can't be picked
		// up for 18f, and the Munen Shockwave (or the heal) is the pickup.
		const at = [201, 291, 381, 471, 561, 651, 741, 831];
		expect(markers('Mizuki Q', 'yumemizuki_mizuki')).toEqual(at);
	});

	it("Ineffa's Birgitta discharges every 119f (`ineffa/skill.go`)", () => {
		expect(markers('Ineffa E', 'ineffa')).toEqual([
			110, 229, 348, 467, 586, 705, 824, 943, 1062, 1181
		]);
	});
});

describe("Navia's Cannon Fire Support runs gcsim's 42/48/42 gap cycle (2026-11-08)", () => {
	// gcsim `navia/burst.go`: the support starts 154f after the cast, each shell
	// lands 9f after its task, and the gap after the 2nd, 5th, 8th … shell is 48f
	// (`tick%3 == 2`), every other gap 42f. 17 shells while `i <= 720`.
	const NV = 'navia';
	const at = [163, 205, 253, 295, 337, 385, 427, 469, 517, 559, 601, 649, 691, 733, 781, 823, 865];
	const markers = () =>
		parse('Navia Q')
			.windows.filter((w) => w.kind === 'summon' && w.characterId === NV)
			.flatMap((w) => (w as { ticks?: number[] }).ticks ?? []);
	/** Every shell the gauge was offered, applied or not, read off the hit stream. */
	const gauge = () =>
		parse('Navia Q')
			.applications.filter((a) => a.characterId === NV && a.castKind === 'burst')
			.map((a) => a.time);

	it('the lane draws the 17 shells on their instants', () => {
		expect(markers()).toEqual(at);
	});

	it('⚓ the gauge applies on the same instants (a subset, by its ICD group)', () => {
		const applied = gauge().filter((t) => t > 104);
		expect(applied.length).toBeGreaterThan(0);
		for (const t of applied) expect(at).toContain(t);
	});
});

describe("Amber's Fiery Rain is gcsim's three arrow loops on one counter (2026-11-08)", () => {
	// gcsim `amber/burst.go`: from burstStart (72f), arrows every 12f, 24f and 36f,
	// each loop `i <= 120`: 10 + 5 + 3 = 18 arrows on 10 distinct frames, all on
	// ICDGroupAmber (60f, every 3rd). gcsim applies 7 of the 18.
	const AM = 'amber';
	it('the lane draws the ten distinct instants, the 2 s end included', () => {
		const ticks = parse('Amber Q')
			.windows.filter((w) => w.kind === 'summon' && w.characterId === AM)
			.flatMap((w) => (w as { ticks?: number[] }).ticks ?? []);
		expect(ticks).toEqual([84, 96, 108, 120, 132, 144, 156, 168, 180, 192]);
	});

	it('⚓ the 18 arrows spend one counter: 7 apply, as in gcsim', () => {
		const applied = parse('Amber Q').applications.filter(
			(a) => a.characterId === AM && a.castKind === 'burst'
		);
		expect(applied.map((a) => a.time)).toEqual([84, 108, 120, 144, 156, 180, 192]);
	});
});

describe("Durin's dragons tick on gcsim's fractional cadence (2026-11-08)", () => {
	// gcsim `durin/burst.go` queues tick i at ceil(first + 58.8·i) (White) or
	// ceil(first + 73.6·i) (Dark, then 9f travel). Five intervals are whole frames
	// (294f, 368f), so the ceil'd gaps repeat every five ticks.
	const DU = 'durin';
	const markers = (n: string) =>
		parse(n)
			.windows.filter((w) => w.kind === 'summon' && w.characterId === DU)
			.flatMap((w) => (w as { ticks?: number[] }).ticks ?? []);
	it('the Dragon of White Flame: 20 ticks, gaps 58/59/59/59/59', () => {
		expect(markers('Durin Q')).toEqual([
			156, 214, 273, 332, 391, 450, 508, 567, 626, 685, 744, 802, 861, 920, 979, 1038, 1096, 1155,
			1214, 1273
		]);
	});

	it('the Dragon of Dark Decay: 16 ticks, gaps 73/74/74/73/74, from its spawn', () => {
		// The dumper's Dark burst is cast at f0, so its instants less the 97f spawn.
		const gcsim = [
			185, 258, 332, 406, 479, 553, 626, 700, 774, 847, 921, 994, 1068, 1142, 1215, 1289
		];
		const r = parse('Durin E N Q');
		const dark = r.windows.find(
			(w) => w.kind === 'summon' && w.characterId === DU && w.label === 'Dragon of Dark Decay'
		)!;
		const ticks = (dark as { ticks?: number[] }).ticks ?? [];
		expect(ticks.map((t) => t - dark.start)).toEqual(gcsim.map((t) => t - 97));
	});
});
