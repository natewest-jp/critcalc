/**
 * src/lib/timeline/sealRows.ts
 *
 * Seal PROJECTION (the Seal round, 2026-12-23) — `seal` windows into the summon
 * lane's `SummonSubrow`, as `shieldRows.ts` does for shields, and the ice they
 * are drawn in.
 *
 * ⚓ ONE BAR, on the row of whose burst brought it (Nate, on Claude's
 * recommendation), whether it seals her or her teammates. It cracks where the
 * ice on the portraits cracks, and a Seal that shatters ends in shards; one that
 * runs out of time ends in a plain edge.
 */

import type { TimelineWindow } from '$lib/utils/rotationEvents';
import type { SummonSubrow } from './types';
import { m } from '$lib/paraglide/messages';

export function computeSealSubrows(
	windows: readonly TimelineWindow[],
	slotIdxFor: (characterId: string) => number | undefined
): SummonSubrow[] {
	const rows = new Map<string, SummonSubrow>();
	for (const w of windows) {
		if (w.kind !== 'seal' || w.end <= w.start) continue;
		const slotIdx = slotIdxFor(w.characterId);
		if (slotIdx === undefined) continue;
		let row = rows.get(w.characterId);
		if (!row) {
			row = { slotIdx, characterId: w.characterId, label: m.planner_sealed(), bars: [] };
			rows.set(w.characterId, row);
		}
		row.bars.push({
			start: w.start,
			end: w.end,
			source: 'burst',
			ticks: [],
			seal: { cracks: w.cracks, shattered: w.shattered }
		});
	}
	return [...rows.values()];
}

/**
 * ⚓ THE ICE'S KNOBS (Nate, from the game's own ice). The body drifts through
 * `body` with soft blooms over it, as the Nightsoul and Moonsign fills do, and
 * never with facets or hatching. Shared by the chart and the PNG export. ⛔ One
 * SVG, never tiled background layers: real Safari left a 1px gap under those on
 * this lane (`castFill`).
 */
export const ICE = {
	body: ['#6fb0ea', '#93cdf5', '#7ab9f0', '#a8dcfa', '#6aa6e6'],
	/** Pixels from one color to the next, give or take 40%. */
	drift: 62,
	bloom: { light: '#e2f5ff', deep: '#4b86dc', alpha: 0.55 },
	line: '#ffffff',
	/** The faint dark line just left of a crack, which gives it depth. */
	dip: { color: '#2a62a8', offset: -1.1, width: 0.9, alpha: 0.4 },
	crack: { width: 1.3 },
	/** The fine cracks: each takes one of `widths`, and slopes across up to
	 *  `lean` pixels, a third of them up to `steep`. */
	fracture: { widths: [0.5, 0.8, 1.15], alpha: 0.8, lean: 7, steep: 20 },
	halo: '#0d3a6b',
	/** Pixels between fractures after the first cracks, then after the second. */
	spacing: [27, 20],
	/** Pixels at the end of a shattered Seal that are broken into shards. */
	shards: 20,
	shard: '#eaf7ff',
	/** Pixels over which the ice whitens into the shatter. */
	flash: 34
} as const;

/** A fixed scatter in [0, 1), so the ice is the same on every draw. */
const scatter = (i: number, salt: number): number => {
	const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
	return s - Math.floor(s);
};
const n1 = (v: number): string => String(Math.round(v * 10) / 10);
const pt = (x: number, y: number): string => `${n1(x)} ${n1(y)}`;

export type IceShape = {
	/** The bar itself, up to its broken edge. Everything but the shards is
	 *  clipped to it. */
	body: string;
	/** The body's gradient, left to right, offsets in [0, 1]. */
	stops: [at: number, color: string][];
	/** Soft ellipses over the body, each fading out to its own edge. */
	blooms: { x: number; y: number; rx: number; ry: number; tone: 'light' | 'deep' }[];
	/** Fine cracks across the bar, one path for each of `ICE.fracture.widths`:
	 *  single lines, then Ys past the second crack. */
	fractures: string[];
	/** The cracks themselves, top to bottom at their instants. */
	cracks: string;
	shards: string;
};

/** The ice for a bar `w` by `h` pixels, `cracks` in pixels from its start. */
export function iceShape(
	w: number,
	h: number,
	cracks: readonly number[],
	shattered: boolean
): IceShape {
	const broken = shattered ? Math.min(ICE.shards, w / 3) : 0;
	const edge = w - broken;
	const line = (...p: [number, number][]): string =>
		`M${p.map(([x, y]) => pt(x, y * h)).join('L')}`;

	const body =
		broken > 0
			? line(
					[0, 0],
					[edge - broken * 0.05, 0],
					[edge + broken * 0.16, 0.3],
					[edge - broken * 0.12, 0.55],
					[edge + broken * 0.08, 1],
					[0, 1]
				) + 'Z'
			: line([0, 0], [edge, 0], [edge, 1], [0, 1]) + 'Z';

	const stops: IceShape['stops'] = [];
	// Never over more than half of the last stage, whose fractures it would hide.
	const whitens = shattered
		? Math.max(edge - ICE.flash, (edge + Math.min(edge, cracks.at(-1) ?? 0)) / 2)
		: Infinity;
	for (let i = 0, x = 0; x < Math.min(w, whitens); i++) {
		stops.push([x / w, ICE.body[i % ICE.body.length]]);
		x += ICE.drift * (0.6 + scatter(i, 1) * 0.8);
	}
	stops.push(shattered ? [edge / w, ICE.shard] : [1, ICE.body[stops.length % ICE.body.length]]);

	const blooms: IceShape['blooms'] = [];
	for (let i = 0, x = 40; x < w; i++) {
		blooms.push({
			x,
			y: h * (i % 2 ? 0.85 : 0.1),
			rx: 20 + scatter(i, 2) * 26,
			ry: h * (0.7 + scatter(i, 3) * 0.4),
			tone: i % 3 === 1 ? 'deep' : 'light'
		});
		x += 30 + scatter(i, 4) * 38;
	}

	const fractures: string[] = ICE.fracture.widths.map(() => '');
	let lines = '';
	cracks.forEach((from, c) => {
		const to = Math.min(edge, cracks[c + 1] ?? edge);
		const gap = ICE.spacing[Math.min(c, ICE.spacing.length - 1)];
		for (let i = 0, x = from + gap * 0.7; x < to - 3; i++) {
			const down = scatter(i, 5 + c) > 0.5;
			const y = (v: number): number => (down ? v : 1 - v);
			const side = scatter(i, 7 + c) > 0.5 ? 1 : -1;
			const steep = scatter(i, 15 + c) < 1 / 3;
			const lean =
				side *
				(steep
					? ICE.fracture.steep * (0.6 + scatter(i, 17 + c) * 0.4)
					: ICE.fracture.lean * scatter(i, 17 + c));
			const weight = Math.floor(scatter(i, 19 + c) * fractures.length);
			const kink = 0.35 + scatter(i, 9 + c) * 0.25;
			const mid = x + lean * kink + (scatter(i, 11 + c) - 0.5) * 3;
			fractures[weight] += line([x, y(0)], [mid, y(kink)], [x + lean, y(1)]);
			// A Y's second arm is the thinner one, and opens the other way.
			if (c > 0)
				fractures[Math.max(0, weight - 1)] += line(
					[mid, y(kink)],
					[mid - side * (5 + scatter(i, 21 + c) * 7), y(1)]
				);
			x += gap * (0.7 + scatter(i, 13 + c) * 0.6);
		}
		if (from < edge) lines += line([from + 1, 0], [from - 1, 0.35], [from + 1.5, 0.6], [from, 1]);
	});

	let shards = '';
	if (broken > 0) {
		const shard = (...p: [number, number][]): string =>
			line(...p.map(([x, y]): [number, number] => [edge + broken * x, y])) + 'Z';
		shards += shard([0.12, 0.02], [0.5, 0.06], [0.3, 0.38]);
		shards += shard([0.08, 0.62], [0.52, 0.42], [0.34, 0.98]);
		shards += shard([0.62, 0.14], [0.86, 0.3], [0.6, 0.5]);
		shards += shard([0.58, 0.74], [0.78, 0.66], [0.72, 0.96]);
		shards += shard([0.9, 0.5], [1, 0.62], [0.88, 0.7]);
	}
	return { body, stops, blooms, fractures, cracks: lines, shards };
}
