// Wish odds — how many pulls a number of COPIES takes.
//
// Model of record: docs/library/game/wish-mechanics.md (pity tables from
// GGanalysis / large-sample community analysis; featured rules from official
// banner details). Every target — a 5★ character's constellations, a featured
// 4★'s constellations, a charted weapon's refinements — is the same chain:
// a pity counter, a guarantee flag and a copy count, stepped one pull at a
// time. Deliberate simplifications, each measured against GGanalysis
// (docs/rounds/wish-odds-pass-2026-10-04.md §1):
//   - Capturing Radiance has two readings. With the counter unknown, every
//     50/50 is the OFFICIAL consolidated 55%, independent per 5★. With it
//     known, OneBST's counter model (docs/library/game/
//     capturing-radiance.md) runs as part of the chain.
//   - A 5★ pushing a 4★ to the next pull is left out (+1 pull at 4★ C6).
//   - Which of the three featured 4★s you get splits evenly (⚓ Nate).

export type BannerId = 'character' | 'fourStar' | 'weapon';

export type BannerDef = {
	id: BannerId;
	/** Flat rate before soft pity */
	base: number;
	/** First pull (1-indexed, counting from the last drop of this rarity) of the ramp */
	softStart: number;
	/** Per-pull probability increase during the ramp */
	ramp: number;
	/** Pull at which a drop is certain (empirical table, not marketing copy) */
	hard: number;
	/** P(the drop is featured) when the guarantee is NOT held */
	featured: number;
	/** P(a featured drop is YOUR target) — the 4★ trio splits three ways */
	pick: number;
};

export const BANNERS: Record<BannerId, BannerDef> = {
	// 0.6% flat through 73, +6%/pull from 74, certain at 90; consolidated 55%
	// featured (official, incl. Capturing Radiance)
	character: {
		id: 'character',
		base: 0.006,
		softStart: 74,
		ramp: 0.06,
		hard: 90,
		featured: 0.55,
		pick: 1
	},
	// 5.1% through 8, 56.1% on the 9th, certain on the 10th; 50% one of the
	// three featured, losing guarantees the next. ⚠️ The featured three are NOT
	// in the banner's off-rate pool (wiki Wish Pool, e.g. Surging Ballad
	// 2026-09-23), so a lost 50/50 never yields one — no off-banner path.
	fourStar: {
		id: 'fourStar',
		base: 0.051,
		softStart: 9,
		ramp: 0.51,
		hard: 10,
		featured: 0.5,
		pick: 1 / 3
	},
	// 0.7% flat through 62, +7%/pull from 63, certain at 77 (official ceiling
	// says "within 80" — the ramp saturates first); charted weapon = 75%
	// featured pair × 50% split = 37.5%; 1 fate point since 5.0
	weapon: {
		id: 'weapon',
		base: 0.007,
		softStart: 63,
		ramp: 0.07,
		hard: 77,
		featured: 0.375,
		pick: 1
	}
};

/** P(a drop of this banner's rarity on this pull), where `pull` counts from the last one (1-indexed). */
export function rateAt(banner: BannerDef, pull: number): number {
	if (pull >= banner.hard) return 1;
	if (pull < banner.softStart) return banner.base;
	return Math.min(1, banner.base + (pull - banner.softStart + 1) * banner.ramp);
}

/**
 * pmf over "which of MY NEXT pulls lands the next drop", starting from
 * `pity` pulls already accumulated (0 ≤ pity < hard). Index 0 is unused;
 * pmf[k] = P(next drop on my k-th pull from now). Sums to 1.
 */
export function dropPmf(banner: BannerDef, pity = 0): number[] {
	const startAt = clampPity(banner, pity);
	const out: number[] = [0];
	let alive = 1;
	for (let k = 1; startAt + k <= banner.hard; k++) {
		const p = rateAt(banner, startAt + k);
		out.push(alive * p);
		alive *= 1 - p;
	}
	return out;
}

/**
 * Closed form for ONE copy of a pick-1 target (5★ character, charted weapon):
 * featured on the first drop at the banner's rate, else certain on the
 * second, pity restarting at 0 for it. Kept as the cross-check on
 * `copiesCdfs`, which must agree with it exactly.
 */
export function featuredPmf(
	banner: BannerDef,
	pity = 0,
	guaranteed = false,
	counter: CounterReading | null = null
): number[] {
	const first = dropPmf(banner, pity);
	if (guaranteed) return first;
	const second = dropPmf(banner, 0);
	const win = featuredChance(banner, counter);
	const out = new Array<number>(first.length + second.length - 1).fill(0);
	for (let i = 1; i < first.length; i++) {
		out[i] += win * first[i];
		for (let j = 1; j < second.length; j++) {
			out[i + j] += (1 - win) * first[i] * second[j];
		}
	}
	return out;
}

// ── Capturing Radiance's counter ────────────────────────────────────────────
// OneBST's model, as revised in December 2026 (docs/library/game/
// capturing-radiance.md §2): a hidden counter, set to 3 when 5.0 went live. A
// lost 50/50 adds 3, a won one takes 2 off (not below 0), a Radiance sets it
// back to 3, and only 50/50s move it.

/** Where the counter is full. The model lets it pass 9, where nothing more changes, so 9 stands for "9 or more". */
export const COUNTER_FULL = 9;
export type RadianceCounter = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const COUNTERS: readonly RadianceCounter[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** P(a 50/50 triggers Capturing Radiance) at each counter value: OneBST's fit to over a million 50/50s. */
export const RADIANCE_CHANCE: readonly number[] = [0, 0, 0, 0, 0, 0, 0.01, 0.05, 0.25, 1];
/** Where a Radiance leaves the counter, and where 5.0 started every account's. */
export const RADIANCE_RESET: RadianceCounter = 3;
const LOSS_ADDS = 3;
const WIN_TAKES = 2;

/**
 * The chance the counter is at each value, 0 to 9, summing to 1. A win at 6,
 * 7, or 8 may have been a Radiance, which a wish history doesn't record, and
 * the two leave the counter in different places. So a counter read from a
 * history or from answers is a spread, and often all on one value.
 */
export type CounterSpread = readonly number[];
/** The counter as the model takes it: a value, or a spread over the values. */
export type CounterReading = RadianceCounter | CounterSpread;

export function spreadOf(reading: CounterReading): CounterSpread {
	return typeof reading === 'number' ? COUNTERS.map((k) => (k === reading ? 1 : 0)) : reading;
}

/** The value a spread puts most on (the lower on a tie, which promises less). */
export function likeliest(spread: CounterSpread): RadianceCounter {
	return spread.indexOf(Math.max(...spread)) as RadianceCounter;
}

/** How much of a spread one value must hold to be read as the counter. */
export const COUNTER_SURE = 0.9;
export const isSure = (spread: CounterSpread): boolean => Math.max(...spread) >= COUNTER_SURE;

/**
 * P(a non-guaranteed drop of this banner is featured): the banner's flat rate,
 * or, for the character banner with a known counter, the counter's. A
 * Radiance makes the drop featured; otherwise it is a plain 50/50.
 */
export function featuredChance(banner: BannerDef, counter: CounterReading | null = null): number {
	if (banner.id !== 'character' || counter === null) return banner.featured;
	const r = radianceChance(counter);
	return r + (1 - r) / 2;
}

/** P(the next 50/50 is a Radiance). */
export function radianceChance(counter: CounterReading): number {
	if (typeof counter === 'number') return RADIANCE_CHANCE[counter];
	return counter.reduce((s, w, k) => s + w * RADIANCE_CHANCE[k], 0);
}

/** The counter after a 50/50: a Radiance resets it, a plain win takes 2 off, a loss adds 3. */
export function nextCounter(
	counter: RadianceCounter,
	outcome: 'radiance' | 'won' | 'lost'
): RadianceCounter {
	if (outcome === 'radiance') return RADIANCE_RESET;
	if (outcome === 'won') return Math.max(0, counter - WIN_TAKES) as RadianceCounter;
	return Math.min(COUNTER_FULL, counter + LOSS_ADDS) as RadianceCounter;
}

/** One 50/50 forward: where a spread goes when it was a Radiance, won plainly, or lost. Not normalized. */
export function rollSpread(spread: CounterSpread, outcome: 'radiance' | 'won' | 'lost'): number[] {
	const out = COUNTERS.map(() => 0);
	spread.forEach((w, k) => {
		const r = RADIANCE_CHANCE[k];
		out[nextCounter(k as RadianceCounter, outcome)] +=
			w * (outcome === 'radiance' ? r : (1 - r) / 2);
	});
	return out;
}

/** The counter over a long run of 50/50s: what to expect of an account nothing is known about. */
export const SETTLED_SPREAD: CounterSpread = (() => {
	let p = spreadOf(RADIANCE_RESET);
	for (let n = 0; n < 500; n++) {
		const [a, b, c] = (['radiance', 'won', 'lost'] as const).map((o) => rollSpread(p, o));
		p = COUNTERS.map((k) => a[k] + b[k] + c[k]);
	}
	return p;
})();

export function clampPity(banner: BannerDef, pity: number): number {
	return Math.min(Math.max(0, Math.round(pity)), banner.hard - 1);
}

/** Tail mass left past the last pull computed — the 4★ chain never ends on its own. */
const TAIL = 1e-6;
/** Hard stop for the walk: past every target's 99.9999th percentile (5★ C6 worst case is 1260). */
const MAX_PULLS = 4000;

/**
 * Cumulative chances for 1…`need` more copies. `out[j][n]` = P(at least j
 * copies within n pulls); `out[0]` is unused, every array starts at 0 pulls.
 *
 * One forward walk over the pulls. What it carries is the guarantee, the
 * Radiance counter when known, and the copies so far (capped at `need`), as
 * of each 5★; pity is the pulls since it. Stops once the last copy is certain
 * to within `TAIL`, or exactly at the walk's end for the finite 5★ chains.
 */
export function copiesCdfs(
	banner: BannerDef,
	need: number,
	pity = 0,
	guaranteed = false,
	counter: CounterReading | null = null
): number[][] {
	return walkCopies(banner, need, pity, guaranteed, counter).cdfs;
}

/**
 * How the last copy came: the guarantee (or the Fate Point), a likely
 * Radiance (a 50/50 rolled at a full counter), or won otherwise. A win at 6
 * to 8 may have been a Radiance too, and counts as won, as everywhere in the
 * Tracker (docs/design/wish-history-plan.md §2).
 */
export type Outcome = 'guarantee' | 'won' | 'radiance';

/**
 * `copiesCdfs`, and the chance the last copy lands on each pull split by how
 * it came. The three sum to the last copy's pmf; index 0 is unused.
 */
export function walkCopies(
	banner: BannerDef,
	need: number,
	pity = 0,
	guaranteed = false,
	counter: CounterReading | null = null
): { cdfs: number[][]; last: Record<Outcome, number[]> } {
	const C = need + 1; // copies 0…need
	// The Radiance counter is part of the state only when it is known
	// (and only on the character banner); otherwise one flat-rate slot.
	const radiance = banner.id === 'character' && counter !== null;
	const K = radiance ? COUNTERS.length : 1;
	// One block of (guarantee, counter, copies) per 5★ is all the walk carries:
	// `reset[n]` is the mass whose last 5★ came on pull n, so what lands a 5★ on
	// pull n is each earlier block times the chance of a gap that long.
	const at = (g: number, k: number, c: number) => (g * K + k) * C + c;
	const size = 2 * K * C;
	const first = new Float64Array(size);
	const start = radiance ? spreadOf(counter) : [1];
	start.forEach((w, k) => {
		first[at(guaranteed ? 1 : 0, k, 0)] = w;
	});
	const firstGap = dropPmf(banner, pity);
	const gap = dropPmf(banner);
	const reset: Float64Array[] = [first];

	// What each 50/50 does from counter k: its chances, and where it leaves k.
	const { featured, pick } = banner;
	const rolls = Array.from({ length: K }, (_, i) => {
		const k = i as RadianceCounter;
		const rad = radiance ? RADIANCE_CHANCE[k] : 0;
		return {
			rad,
			coin: (1 - rad) / 2,
			win: radiance ? featuredChance(banner, k) : featured * pick,
			paint: (radiance && k === COUNTER_FULL ? 'radiance' : 'won') as Outcome,
			toRadiance: radiance ? nextCounter(k, 'radiance') : 0,
			toWon: radiance ? nextCounter(k, 'won') : 0,
			toLost: radiance ? nextCounter(k, 'lost') : 0
		};
	});

	const out: number[][] = Array.from({ length: C }, () => [0]);
	const last: Record<Outcome, number[]> = { guarantee: [0], won: [0], radiance: [0] };
	/** Mass by copies so far. */
	const atC = new Float64Array(C);
	atC[0] = 1;
	const hit = new Float64Array(size);

	for (let n = 1; n <= MAX_PULLS; n++) {
		hit.fill(0);
		if (n < firstGap.length) for (let i = 0; i < size; i++) hit[i] = first[i] * firstGap[n];
		for (let j = 1; j < gap.length && j < n; j++) {
			const from = reset[n - j];
			const f = gap[j];
			for (let i = 0; i < size; i++) hit[i] += from[i] * f;
		}

		const next = new Float64Array(size);
		const done: Record<Outcome, number> = { guarantee: 0, won: 0, radiance: 0 };
		const move = (g: number, k: number, from: number, to: number, m: number) => {
			next[at(g, k, to)] += m;
			atC[from] -= m;
			atC[to] += m;
		};
		for (let k = 0; k < K; k++) {
			const roll = rolls[k];
			// a goal that is reached stays reached, so c = need is never walked on
			for (let c = 0; c < need; c++) {
				const held = hit[at(1, k, c)];
				if (held > 0) {
					// a guarantee: featured for certain, and the counter stays put
					if (c === need - 1) done.guarantee += held * pick;
					move(0, k, c, c + 1, held * pick);
					if (pick < 1) move(0, k, c, c, held * (1 - pick));
				}
				const m = hit[at(0, k, c)];
				if (m === 0) continue;
				if (c === need - 1) done[roll.paint] += m * roll.win;
				if (radiance) {
					// a 50/50 under the counter model (pick is 1 on this banner)
					if (roll.rad > 0) move(0, roll.toRadiance, c, c + 1, m * roll.rad);
					if (roll.coin > 0) {
						move(0, roll.toWon, c, c + 1, m * roll.coin);
						move(1, roll.toLost, c, c, m * roll.coin);
					}
				} else {
					move(0, 0, c, c + 1, m * featured * pick);
					if (pick < 1) move(0, 0, c, c, m * featured * (1 - pick));
					move(1, 0, c, c, m * (1 - featured));
				}
			}
		}
		reset.push(next);
		for (const o of ['guarantee', 'won', 'radiance'] as const) last[o].push(done[o]);

		// at least j copies = mass at c ≥ j
		let acc = 0;
		for (let j = need; j >= 1; j--) {
			acc += atC[j];
			out[j].push(Math.min(1, acc));
		}
		if (atC[need] >= 1 - TAIL) break;
	}
	return { cdfs: out, last };
}

/**
 * The most pulls `need` more copies can take: every drop at hard pity, and
 * every 50/50 lost that the rules let you lose. `null` where nothing caps it
 * (a featured 4★: a guarantee can keep landing on the other two).
 *
 * The rules: with the Radiance counter known, the counter model's (a loss is
 * impossible at a full one, and a spread is as bad as its worst value). With
 * it unknown, only what is official: you can't lose more than three 50/50s in
 * a row (taken from a streak of 0, the worst case).
 * The weapon banner's fate point makes every second drop certain.
 */
export function worstCasePulls(
	banner: BannerDef,
	need: number,
	pity = 0,
	guaranteed = false,
	counter: CounterReading | null = null
): number | null {
	if (need <= 0) return 0;
	if (banner.pick < 1) return null;

	// Most drops from (copies, guarantee, k): k is the counter when known, else
	// the current streak of lost 50/50s.
	const memo = new Map<string, number>();
	const drops = (c: number, g: boolean, k: number): number => {
		if (c >= need) return 0;
		const key = `${c},${g},${k}`;
		const hit = memo.get(key);
		if (hit !== undefined) return hit;
		let best: number;
		if (g) best = 1 + drops(c + 1, false, k);
		else if (banner.id !== 'character') best = 1 + drops(c, true, k);
		else if (counter !== null) {
			const kc = k as RadianceCounter;
			const r = RADIANCE_CHANCE[kc];
			best = 1 + drops(c + 1, false, nextCounter(kc, r > 0 ? 'radiance' : 'won'));
			if (r > 0 && r < 1) best = Math.max(best, 1 + drops(c + 1, false, nextCounter(kc, 'won')));
			if (r < 1) best = Math.max(best, 1 + drops(c, true, nextCounter(kc, 'lost')));
		} else {
			best = 1 + drops(c + 1, false, 0);
			if (k < 3) best = Math.max(best, 1 + drops(c, true, k + 1));
		}
		memo.set(key, best);
		return best;
	};
	// Unknown counter: a held guarantee means one loss is already in the streak.
	const starts =
		counter === null ? [guaranteed ? 1 : 0] : COUNTERS.filter((k) => spreadOf(counter)[k] > 0);
	const d = Math.max(...starts.map((k) => drops(0, guaranteed, k)));
	return banner.hard - clampPity(banner, pity) + (d - 1) * banner.hard;
}

/**
 * The cdf of the TOTAL pulls two independent goals take (a character and its
 * weapon: separate pities, and you stop pulling each banner at its goal).
 */
export function sumCdf(a: number[], b: number[]): number[] {
	const pa = toPmf(a);
	const pb = toPmf(b);
	const pmf = new Array<number>(pa.length + pb.length - 1).fill(0);
	for (let i = 1; i < pa.length; i++) {
		if (pa[i] === 0) continue;
		for (let j = 1; j < pb.length; j++) pmf[i + j] += pa[i] * pb[j];
	}
	return toCdf(pmf);
}

/** Cumulative form of a pmf: cdf[k] = P(landed within k pulls). */
export function toCdf(pmf: number[]): number[] {
	const out = new Array<number>(pmf.length).fill(0);
	let acc = 0;
	for (let k = 1; k < pmf.length; k++) {
		acc += pmf[k];
		out[k] = acc;
	}
	return out;
}

export function toPmf(cdf: number[]): number[] {
	return cdf.map((c, k) => (k === 0 ? 0 : c - cdf[k - 1]));
}

/** Mean, median and 90th percentile of a cdf (`at(n)` reads it past its end as certain). */
export function cdfStats(cdf: number[]) {
	let mean = 0;
	for (let k = 1; k < cdf.length; k++) mean += 1 - cdf[k - 1];
	const percentile = (q: number) => {
		for (let k = 1; k < cdf.length; k++) if (cdf[k] >= q) return k;
		return cdf.length - 1;
	};
	return { mean, median: percentile(0.5), p90: percentile(0.9) };
}

/** P(done within n pulls) — past the computed end the goal is certain to within `TAIL`. */
export function cdfAt(cdf: number[], n: number): number {
	if (n <= 0) return 0;
	return n < cdf.length ? cdf[n] : cdf[cdf.length - 1];
}
