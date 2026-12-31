// The Radiance counter in words, for Odds and the Overview. A counter that is
// likely one value is that number; one split between two says both; anything
// wider is "about" its likeliest.

import { m } from '$lib/paraglide/messages';
import { COUNTER_SURE, isSure, likeliest, type CounterSpread, type RadianceCounter } from './wish';

export function counterText(counter: RadianceCounter, spread: CounterSpread | null = null): string {
	if (!spread || isSure(spread)) return String(counter);
	const top = likeliest(spread);
	const rest = spread.map((w, k) => (k === top ? 0 : w));
	const second = likeliest(rest);
	if (spread[top] + spread[second] < COUNTER_SURE) return m.vz_wish_counter_about({ counter: top });
	return m.vz_wish_counter_a_or_b({ a: Math.min(top, second), b: Math.max(top, second) });
}
