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
	/** The first and second cracks: a straight white line with a dark one against
	 *  its left. ⚓ Straight, because every other line in the ice is crooked, so
	 *  these read as the marks they are. */
	crack: { width: 2 },
	dip: { color: '#174a8c', width: 1, alpha: 0.7 },
	/** The fine cracks: each slopes across up to `lean` pixels, a third of them
	 *  up to `steep`, and `forked` is the share that are Ys. */
	fracture: { width: 0.6, alpha: 0.85, lean: 7, steep: 20, forked: 0.45 },
	halo: '#0d3a6b',
	/** Pixels between fine cracks after the first crack, then after the second:
	 *  the same mix, sparse and then dense (Nate). */
	spacing: [38, 12],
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
	/** Fine cracks across the bar, some of them Ys. */
	fractures: string;
	/** The first and second cracks, and the dark line beside each. */
	cracks: string;
	dips: string;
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

	let fractures = '';
	let lines = '';
	let dips = '';
	cracks.forEach((from, c) => {
		const to = Math.min(edge, cracks[c + 1] ?? edge);
		const gap = ICE.spacing[Math.min(c, ICE.spacing.length - 1)];
		// Nothing crosses the marks at either end of the stage.
		const within = (x: number): number => Math.max(from + 3, Math.min(to - 3, x));
		for (let i = 0, x = from + gap * 0.6; x < to - 3; i++) {
			const down = scatter(i, 5 + c) > 0.5;
			const y = (v: number): number => (down ? v : 1 - v);
			const side = scatter(i, 7 + c) > 0.5 ? 1 : -1;
			const lean =
				side *
				(scatter(i, 15 + c) < 1 / 3
					? ICE.fracture.steep * (0.6 + scatter(i, 17 + c) * 0.4)
					: ICE.fracture.lean * scatter(i, 17 + c));
			const kink = 0.35 + scatter(i, 9 + c) * 0.25;
			const mid = within(x + lean * kink + (scatter(i, 11 + c) - 0.5) * 3);
			fractures += line([within(x), y(0)], [mid, y(kink)], [within(x + lean), y(1)]);
			// A Y's second arm opens the other way.
			if (scatter(i, 23 + c) < ICE.fracture.forked)
				fractures += line(
					[mid, y(kink)],
					[within(mid - side * (5 + scatter(i, 21 + c) * 7)), y(1)]
				);
			x += gap * (0.6 + scatter(i, 13 + c) * 0.8);
		}
		if (from >= edge) return;
		const at = Math.round(from);
		const beside = at - (ICE.crack.width + ICE.dip.width) / 2;
		lines += line([at, 0], [at, 1]);
		dips += line([beside, 0], [beside, 1]);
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
	return { body, stops, blooms, fractures, cracks: lines, dips, shards };
}
