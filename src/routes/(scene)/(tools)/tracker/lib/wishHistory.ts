// Reading the Capturing Radiance counter (and the guarantee) off a character
// banner wish history, the one the profile keeps (`history.ts`). A player with
// no export has `radianceLine.ts`. Model: docs/library/game/capturing-radiance.md §5.

import {
	BANNERS,
	COUNTER_FULL,
	featuredChance,
	likeliest,
	RADIANCE_RESET,
	rollSpread,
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
