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
 * runs out its 14s ends in a plain edge.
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
 * ⚓ THE ICE'S KNOBS. The body runs left to right through `body`; `light` and
 * `deep` are the facets inside it; `line` is the cracks. Shared by the chart and
 * the PNG export. ⛔ One SVG, never tiled background layers: real Safari left a
 * 1px gap under those on this lane (`castFill`).
 */
export const ICE = {
	body: ['#a5dcfa', '#6fb3ea', '#93cdf5', '#7ab4ee'],
	light: '#ffffff47',
	deep: '#2f74c238',
	line: '#ffffff',
	halo: '#0d3a6b',
	/** Pixels between fractures after the first cracks, then after the second. */
	spacing: [13, 6],
	/** Pixels at the end of a shattered Seal that are broken into shards. */
	shards: 14
} as const;

/** A fixed scatter in [0, 1), so the ice is the same on every draw. */
const scatter = (i: number, salt: number): number => {
	const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
	return s - Math.floor(s);
};
const n1 = (v: number): string => String(Math.round(v * 10) / 10);
const pt = (x: number, y: number): string => `${n1(x)} ${n1(y)}`;

export type IceShape = {
	/** The bar itself, shards included. */
	body: string;
	light: string;
	deep: string;
	/** Hairline fractures, denser past each crack. */
	fractures: string;
	/** The cracks themselves, top to bottom at their instants. */
	cracks: string;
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
	let body = `M0 0L${pt(edge, 0)}`;
	if (broken > 0) {
		body += `L${pt(edge + broken * 0.25, h * 0.3)}L${pt(edge - broken * 0.1, h * 0.55)}L${pt(edge + broken * 0.15, h)}L0 ${h}Z`;
		const shard = (...p: [number, number][]): string =>
			`M${p.map(([x, y]) => pt(edge + broken * x, h * y)).join('L')}Z`;
		body += shard([0.18, 0], [0.6, 0], [0.42, 0.34]);
		body += shard([0.1, 0.56], [0.46, 0.44], [0.55, 0.8], [0.32, 1]);
		body += shard([0.72, 0.1], [1, 0.3], [0.7, 0.5]);
		body += shard([0.72, 0.68], [0.92, 0.75], [0.76, 1]);
	} else body += `L${pt(edge, h)}L0 ${h}Z`;

	let light = '';
	let deep = '';
	for (let i = 0, x = -4; x < edge; i++) {
		const span = 9 + scatter(i, 1) * 20;
		const lean = 5 + scatter(i, 2) * 9;
		const clip = (v: number): number => Math.max(0, Math.min(edge, v));
		const facet = `M${pt(clip(x + lean), 0)}L${pt(clip(x + lean + span * 0.6), 0)}L${pt(clip(x + span * 0.5), h)}L${pt(clip(x), h)}Z`;
		if (i % 2) deep += facet;
		else light += facet;
		x += span;
	}

	let fractures = '';
	let lines = '';
	cracks.forEach((from, c) => {
		const to = Math.min(edge, cracks[c + 1] ?? edge);
		const gap = ICE.spacing[Math.min(c, ICE.spacing.length - 1)];
		for (let i = 0, x = from + gap * 0.6; x < to - 2; i++) {
			const down = scatter(i, 3 + c) > 0.5;
			const y = (v: number): number => (down ? v : 1 - v) * h;
			const run = 3 + scatter(i, 5 + c) * 5;
			const end = Math.min(edge, x + run);
			const reach = 0.45 + scatter(i, 7 + c) * 0.4;
			fractures += `M${pt(x, y(0))}L${pt(x + (end - x) * 0.35, y(reach * 0.55))}L${pt(end, y(reach))}`;
			if (c > 0)
				fractures += `M${pt(x + (end - x) * 0.35, y(reach * 0.55))}L${pt(x - 1.5, y(reach * 0.95))}`;
			x += gap * (0.7 + scatter(i, 9 + c) * 0.6);
		}
		if (from < edge)
			lines += `M${pt(from + 1, 0)}L${pt(from - 1, h * 0.35)}L${pt(from + 1.5, h * 0.6)}L${pt(from, h)}`;
	});
	return { body, light, deep, fractures, cracks: lines };
}
