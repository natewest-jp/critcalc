// Reading the Capturing Radiance counter (and the guarantee) off a character
// banner wish history: the one the profile keeps (`history.ts`), or a
// sequence the player enters by hand. Model: docs/library/game/capturing-radiance.md §5.

import {
	BANNERS,
	COUNTER_FULL,
	featuredChance,
	likeliest,
	RADIANCE_RESET,
	rollSpread,
	SETTLED_SPREAD,
	spreadOf,
	type CounterSpread,
	type RadianceCounter
} from './wish';

/**
 * When 5.0 began, when every account's counter was set. Server time, as wish
 * histories record it: the last 4.8 banners closed at 14:59:59 on August 27 on
 * every server's own clock (`banners.json`), so a wish after that is 5.0's.
 * ⚠️ Not August 28: the update reached the American server on the evening
 * of the 27th by its own clock.
 */
export const RADIANCE_SINCE = '2024-08-27 15:00:00';

/**
 * The standard banner's 5★ characters and the day each joined its pool
 * (Fandom `Wanderlust_Invocation` and each character's page). On the
 * character banner, one of these pulled after that day is a lost 50/50.
 * ⚠️ A standard character given a limited banner of their own would break
 * that rule; none has been since 5.0.
 */
export const STANDARD_FIVE_STARS: Readonly<Record<string, string>> = {
	Diluc: '2020-09-28',
	Jean: '2020-09-28',
	Keqing: '2020-09-28',
	Mona: '2020-09-28',
	Qiqi: '2020-09-28',
	Tighnari: '2022-09-28', // 3.1
	Dehya: '2023-04-12', // 3.6
	'Yumemizuki Mizuki': '2025-03-26' // 5.5
};

/** Was this character banner 5★ a lost 50/50? */
export function isLoss(name: string, time: string): boolean {
	const since = STANDARD_FIVE_STARS[name];
	return since !== undefined && time.slice(0, 10) >= since;
}

/**
 * What a 5★ was, read from the counter before it. A win at 6, 7, or 8 may
 * have been a Radiance, which a history doesn't record: it is `won`, and the
 * counter after it is a spread over both readings.
 */
export type StepKind = 'lost' | 'guarantee' | 'won' | 'radiance';
/** `counter` is the likeliest one after this 5★; `chance`, the model's chance of a featured 5★ going in. */
export type ReplayStep = {
	kind: StepKind;
	counter: RadianceCounter;
	chance: number;
	name?: string;
	time?: string;
};
type State = { spread: CounterSpread; guaranteed: boolean };
export type Replay = State & { counter: RadianceCounter; steps: ReplayStep[] };

export const REPLAY_START: Readonly<State> = {
	spread: spreadOf(RADIANCE_RESET),
	guaranteed: false
};

/** A spread brought back to a sum of 1, or null when nothing is left of it. */
function normalize(w: readonly number[]): CounterSpread | null {
	const sum = w.reduce((s, x) => s + x, 0);
	return sum > 0 ? w.map((x) => x / sum) : null;
}
const add = (a: readonly number[], b: readonly number[]) => a.map((x, k) => x + b[k]);

/** A 50/50 won, the animation unknown: a Radiance or a plain win, each as likely as the counter made it. */
const wonEither = (s: CounterSpread) => add(rollSpread(s, 'radiance'), rollSpread(s, 'won'));

/**
 * Replay 5★s in order (`featured`: was it the banner's featured character?)
 * through the counter model. Starts at 3 with no guarantee: the state at 5.0,
 * and the state right after a Radiance.
 */
export function replay(
	featured: readonly boolean[],
	start: Readonly<State> = REPLAY_START,
	labels: readonly { name: string; time: string }[] = []
): Replay {
	let { spread, guaranteed } = start;
	const steps: ReplayStep[] = [];
	featured.forEach((isFeatured, i) => {
		let kind: StepKind;
		const chance = guaranteed ? 1 : featuredChance(BANNERS.character, spread);
		if (guaranteed) {
			// a guarantee leaves the counter alone (and a lost guarantee can't happen)
			kind = 'guarantee';
			guaranteed = false;
		} else if (!isFeatured) {
			kind = 'lost';
			// a loss at a full counter can't happen either: it stays full
			spread = normalize(rollSpread(spread, 'lost')) ?? spreadOf(COUNTER_FULL);
			guaranteed = true;
		} else {
			kind = likeliest(spread) === COUNTER_FULL ? 'radiance' : 'won';
			spread = normalize(wonEither(spread)) ?? spreadOf(RADIANCE_RESET);
		}
		steps.push({ kind, counter: likeliest(spread), chance, ...labels[i] });
	});
	return { spread, counter: likeliest(spread), guaranteed, steps };
}

// ── The survey ──────────────────────────────────────────────────────────────
// Find mine's questions, for a player with no export. The first asks whether
// the newest 5★ was a lost 50/50; each one after it asks how a featured 5★
// was won, newest first. One answer is one 50/50, with the guarantee a loss
// gave inside it, so nobody has to tell a guarantee from a win.
//
// It starts from what the counter is over a long run and lets each answer
// move it, so there is an estimate from the first one. It is done when one
// value holds 90% (`isSure`), and the player can stop before that: Odds takes
// the whole spread. Waiting for a single value to be left, as the four-step
// model could, may never end: without the animation, a win at 6 to 8 leaves
// two (docs/rounds/radiance-counter-2026-12-31.md has the measurements).

/** The newest 5★: a standard one (a guarantee is held), a featured one, or none since 5.0. */
export type Newest = 'standard' | 'featured' | 'none';
/**
 * How a featured 5★ came: by a Radiance the player saw, by a plain 50/50, by
 * a 50/50 whose animation they don't remember, or on the guarantee a loss
 * gave. `none`: no featured 5★ before this point since 5.0.
 */
export type Won = 'radiance' | 'plain' | 'unsure' | 'guarantee' | 'none';

export type SurveyReading = {
	/** What the answers make of the counter now; null when they can't all be true. */
	spread: CounterSpread | null;
	guaranteed: boolean;
};

export function readSurvey(newest: Newest, wins: readonly Won[]): SurveyReading {
	const guaranteed = newest === 'standard';
	if (newest === 'none') return { spread: REPLAY_START.spread, guaranteed };
	// A Radiance and 5.0 both leave the counter at 3, so nothing older counts.
	const known = wins.findIndex((w) => w === 'radiance' || w === 'none');
	let spread: CounterSpread | null = known < 0 ? SETTLED_SPREAD : REPLAY_START.spread;
	for (let i = (known < 0 ? wins.length : known) - 1; i >= 0 && spread; i--) {
		const w = wins[i];
		spread = normalize(
			w === 'guarantee'
				? rollSpread(spread, 'lost')
				: w === 'plain'
					? rollSpread(spread, 'won')
					: wonEither(spread)
		);
	}
	if (spread && guaranteed) spread = normalize(rollSpread(spread, 'lost'));
	return { spread, guaranteed };
}

export type FiveStarPull = { name: string; time: string };

/**
 * A whole character banner history, oldest first. 5★s before 5.0 only set
 * the guarantee (a pre-5.0 loss makes the first 5.0 5★ a guarantee, which
 * leaves the counter at 3); everything from 5.0 on is replayed.
 */
export function replayHistory(fives: readonly FiveStarPull[]): Replay {
	let guaranteed = false;
	const after: FiveStarPull[] = [];
	for (const f of fives) {
		if (f.time >= RADIANCE_SINCE) after.push(f);
		else guaranteed = !guaranteed && isLoss(f.name, f.time);
	}
	return replay(
		after.map((f) => !isLoss(f.name, f.time)),
		{ ...REPLAY_START, guaranteed },
		after
	);
}
