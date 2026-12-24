/**
 * src/lib/timeline/sealRows.ts
 *
 * Seal PROJECTION (the Seal round, 2026-12-23) — `seal` windows into the summon
 * lane's `SummonSubrow`, as `shieldRows.ts` does for shields, and the ice they
 * are drawn in.
 *
 * ⚓ A bar on the row of each character it seals, as the game's ice is on their
 * portraits: her own row for Love, each teammate's for Honor (Nate). It cracks
 * where the ice on the portraits cracks, and a Seal that shatters ends in shards;
 * one that runs out of time ends in a plain edge.
 */

import type { TimelineWindow } from '$lib/utils/rotationEvents';
import type { SummonSubrow } from './types';
import { m } from '$lib/paraglide/messages';

export function computeSealSubrows(
	windows: readonly TimelineWindow[],
	/** Everyone on the chart, and their slot. */
	slots: ReadonlyMap<string, number>
): SummonSubrow[] {
	const rows = new Map<string, SummonSubrow>();
	for (const w of windows) {
		if (w.kind !== 'seal' || w.end <= w.start) continue;
		for (const [characterId, slotIdx] of slots) {
			if ((characterId === w.characterId) !== (w.sealed === 'self')) continue;
			let row = rows.get(characterId);
			if (!row) {
				row = { slotIdx, characterId, label: m.planner_sealed(), bars: [] };
				rows.set(characterId, row);
			}
			row.bars.push({
				start: w.start,
				end: w.end,
				source: 'burst',
				ticks: [],
				seal: { cracks: w.cracks, shattered: w.shattered, seed: slotIdx }
			});
		}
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
	body: ['#6babe8', '#7bb9ed', '#6fb0eb', '#84bff0', '#66a4e4'],
	/** Pixels from one color to the next, give or take 40%. */
	drift: 62,
	bloom: { light: '#c4e6fd', deep: '#4680d8', alpha: 0.32 },
	line: '#ffffff',
	/** The first and second cracks: a straight line, since every other line in the
	 *  ice is crooked, with light falling off to its right over `glow` pixels. */
	crack: { width: 1, glow: 14, glowAlpha: 0.5 },
	/** The ice deepens over `width` pixels up to each crack, so the light shows
	 *  even where the drift is pale. */
	shade: { color: '#3f7bd4', width: 30, alpha: 0.36 },
	/** White laid over the ice from each crack on, so each stage is frostier. */
	frost: 0.13,
	/** A 1px highlight along the top edge. */
	rim: 0.26,
	/** The fine cracks: each slopes across up to `lean` pixels, a third of them
	 *  up to `steep`, and `forked` is the share that are Ys. They dim from root
	 *  to tip through `alphas`. */
	fracture: { width: 0.65, alphas: [1, 0.85, 0.65, 0.45], lean: 7, steep: 20, forked: 0.45 },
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
const scatterAt = (i: number, salt: number): number => {
	const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
	return s - Math.floor(s);
};
const n1 = (v: number): string => String(Math.round(v * 10) / 10);
const pt = (x: number, y: number): string => `${n1(x)} ${n1(y)}`;

/** Pixels across, and a share of the bar's height down. */
type Point = [x: number, y: number];
type Segment = [Point, Point];

/** How far along `a` to `b` the first of `others` is met, 1 if none is. */
function firstMeeting(a: Point, b: Point, others: readonly Segment[]): number {
	const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
	let first = 1;
	for (const [c, d] of others) {
		const [ex, ey] = [d[0] - c[0], d[1] - c[1]];
		const det = dx * ey - dy * ex;
		if (Math.abs(det) < 1e-9) continue;
		const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / det;
		const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / det;
		if (t > 1e-6 && t < first && u >= 0 && u <= 1) first = t;
	}
	return first;
}

export type IceShape = {
	/** The bar itself, up to its broken edge. Everything but the shards is
	 *  clipped to it. */
	body: string;
	/** The body's gradient, left to right, offsets in [0, 1]. */
	stops: [at: number, color: string][];
	/** Soft ellipses over the body, each fading out to its own edge. */
	blooms: { x: number; y: number; rx: number; ry: number; tone: 'light' | 'deep' }[];
	/** Fine cracks, one path for each of `ICE.fracture.alphas`, root to tip. */
	fractures: string[];
	/** The first and second cracks, in pixels from the bar's start. */
	marks: number[];
	shards: string;
};

/** The ice for a bar `w` by `h` pixels, `cracks` in pixels from its start. */
export function iceShape(
	w: number,
	h: number,
	cracks: readonly number[],
	shattered: boolean,
	/** Teammates' bars stand in one column, and each gets its own ice. */
	seed: number
): IceShape {
	const scatter = (i: number, salt: number): number => scatterAt(i + seed * 53, salt);
	const broken = shattered ? Math.min(ICE.shards, w / 3) : 0;
	const edge = w - broken;
	const line = (...p: Point[]): string => `M${p.map(([x, y]) => pt(x, y * h)).join('L')}`;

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

	const alphas = ICE.fracture.alphas;
	const fractures: string[] = alphas.map(() => '');
	const drawn: Segment[] = [];
	/** One crack through `points`, dimming to its tip. It ends where it meets a
	 *  crack already there, as real ones do; so nothing crosses. */
	const crackThrough = (points: Point[], from = 0): Segment[] => {
		const legs = points.length - 1;
		const own: Segment[] = [];
		for (let i = 0; i < legs; i++) {
			const [a, b] = [points[i], points[i + 1]];
			const hit = firstMeeting(a, b, drawn);
			// Each leg in two halves, so the dimming has steps enough to read smooth.
			for (const [t0, t1] of [
				[0, 0.5],
				[0.5, 1]
			]) {
				if (t0 >= hit) break;
				const at = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
				const tier = from + ((i + t0) / legs) * (alphas.length - from);
				fractures[Math.min(alphas.length - 1, Math.floor(tier))] += line(
					at(t0),
					at(Math.min(t1, hit))
				);
			}
			own.push([a, [a[0] + (b[0] - a[0]) * hit, a[1] + (b[1] - a[1]) * hit]]);
			if (hit < 1) break;
		}
		return own;
	};

	const marks = cracks.filter((from) => from < edge).map(Math.round);
	marks.forEach((from, c) => {
		const to = marks[c + 1] ?? edge;
		const last = shattered && c === marks.length - 1;
		const gap = ICE.spacing[Math.min(c, ICE.spacing.length - 1)];
		// Nothing crosses the marks at either end of the stage.
		const within = (x: number): number => Math.max(from, Math.min(to - 2, x));

		// The ice breaks from one point on the mark, and fans out to the right.
		const root: Point = [from, c % 2 ? 0.6 : 0.4];
		const flip = (y: number): number => (c % 2 ? 1 - y : y);
		const fan: Point[][] = [
			[root, [within(from + 5), flip(0.25)], [within(from + 8), flip(0)]],
			[root, [within(from + 8), flip(0.5)], [within(from + 21), flip(0.72)]],
			[root, [within(from + 4), flip(0.7)], [within(from + 11), flip(1)]]
		];
		drawn.push(...fan.flatMap((points) => crackThrough(points)));

		for (let i = 0, x = from + Math.max(gap * 0.6, 18); x < to - 3; i++) {
			const down = scatter(i, 5 + c) > 0.5;
			const y = (v: number): number => (down ? v : 1 - v);
			const side = scatter(i, 7 + c) > 0.5 ? 1 : -1;
			const lean =
				side *
				(scatter(i, 15 + c) < 1 / 3
					? ICE.fracture.steep * (0.6 + scatter(i, 17 + c) * 0.4)
					: ICE.fracture.lean * scatter(i, 17 + c));
			const kink = 0.35 + scatter(i, 9 + c) * 0.25;
			const mid: Point = [within(x + lean * kink + (scatter(i, 11 + c) - 0.5) * 3), y(kink)];
			const own = crackThrough([[within(x), y(0)], mid, [within(x + lean), y(1)]]);
			// A Y's second arm opens the other way, if the crack got as far as its fork.
			if (own.length > 1 && scatter(i, 23 + c) < ICE.fracture.forked)
				own.push(
					...crackThrough([mid, [within(mid[0] - side * (5 + scatter(i, 21 + c) * 7)), y(1)]], 2)
				);
			drawn.push(...own);
			// Tighter toward the shatter.
			const squeeze = last ? 1.4 - (0.85 * (x - from)) / (to - from) : 1;
			x += gap * squeeze * (0.6 + scatter(i, 13 + c) * 0.8);
		}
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
	return { body, stops, blooms, fractures, marks, shards };
}
