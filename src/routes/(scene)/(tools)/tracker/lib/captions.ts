// Where the shortest and longest chases' faces and captions stand over their
// track, so that two close together never collide.

/** A face's figure on the track, and its caption's measured widths. */
export type EndWidths = {
	/** Where the figure falls on the track. */
	at: number;
	/** The number and its words on one line. */
	line: number;
	number: number;
	words: number;
};

export type PlacedEnds = {
	/** One line; the words over the number; or, with room for neither, the numbers alone. */
	mode: 'line' | 'stacked' | 'number';
	/** Each face's center, and its caption's left edge. */
	ends: { face: number; x: number; align: 'start' | 'end' }[];
};

/**
 * Faces of radius `r` stay inside the track's width `w` and `gap` apart. A
 * caption always spans its own face: the first one starts at its face and the
 * second ends at its own, and each slides the other way only as far as it
 * must to clear the other. Where that isn't enough, the words go over the
 * numbers, and then go.
 */
export function placeEnds(ends: readonly EndWidths[], w: number, r: number, gap = 8): PlacedEnds {
	const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
	const faces = ends.map((e) => clamp(e.at, r, w - r));
	if (faces.length === 2) {
		const short = 2 * r + 2 - (faces[1] - faces[0]);
		if (short > 0) {
			faces[0] = clamp(faces[0] - short / 2, r, Math.max(r, w - 3 * r - 2));
			faces[1] = faces[0] + 2 * r + 2;
		}
	}
	const align = (k: number): 'start' | 'end' =>
		ends.length === 2 ? (k ? 'end' : 'start') : faces[k] < w / 2 ? 'start' : 'end';

	const fit = (widths: number[]): number[] | null => {
		// The span each caption's left edge may take: over its face, in the track.
		const span = faces.map((f, k) => {
			const lo = Math.max(0, f + r - widths[k]);
			return { lo, hi: Math.min(Math.max(lo, f - r), w - widths[k]) };
		});
		if (span.some((s) => s.hi < s.lo)) return null;
		const x = span.map((s, k) => (align(k) === 'start' ? s.hi : s.lo));
		if (x.length < 2) return x;
		x[1] = clamp(x[0] + widths[0] + gap, span[1].lo, span[1].hi);
		x[0] = clamp(x[1] - gap - widths[0], span[0].lo, span[0].hi);
		return x[0] + widths[0] + gap <= x[1] + 0.01 ? x : null;
	};
	const out = (mode: PlacedEnds['mode'], x: number[]): PlacedEnds => ({
		mode,
		ends: faces.map((face, k) => ({ face, x: x[k], align: align(k) }))
	});
	const line = fit(ends.map((e) => e.line));
	if (line) return out('line', line);
	const stacked = fit(ends.map((e) => Math.max(e.number, e.words)));
	if (stacked) return out('stacked', stacked);
	return out(
		'number',
		ends.map((e, k) => (align(k) === 'start' ? faces[k] - r : faces[k] + r - e.number))
	);
}
