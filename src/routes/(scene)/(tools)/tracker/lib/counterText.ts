// The Radiance counter in words, for Odds and the Overview. A counter that is
// likely one value is that number; one split between two says both; anything
// wider is "about" its likeliest.

import { m } from '$lib/paraglide/messages';
import {
	BANNERS,
	COUNTER_SURE,
	featuredChance,
	isSure,
	likeliest,
	radianceChance,
	type CounterReading,
	type CounterSpread,
	type RadianceCounter
} from './wish';

export function counterText(counter: RadianceCounter, spread: CounterSpread | null = null): string {
	if (!spread || isSure(spread)) return String(counter);
	const top = likeliest(spread);
	const rest = spread.map((w, k) => (k === top ? 0 : w));
	const second = likeliest(rest);
	if (spread[top] + spread[second] < COUNTER_SURE) return m.vz_wish_counter_about({ counter: top });
	return m.vz_wish_counter_a_or_b({ a: Math.min(top, second), b: Math.max(top, second) });
}

export const percentOf = (p: number) => Math.round(p * 100);

/** What a counter means for the next 50/50, in a sentence. */
export function counterNote(counter: CounterReading | null, guaranteed: boolean): string {
	if (counter === null) return m.vz_wish_without_a_guarantee_you_ll_win_the_50_50();
	const chance = radianceChance(counter);
	if (chance === 1)
		return guaranteed
			? m.vz_wish_your_next_two_featured_5_s_are_certain()
			: m.vz_wish_your_next_50_50_is_a_capturing_radiance();
	if (percentOf(chance) > 0)
		return m.vz_wish_next_50_50_radiance({
			chance: percentOf(chance),
			win: percentOf(featuredChance(BANNERS.character, counter))
		});
	return m.vz_wish_your_next_50_50_is_an_even_one();
}
