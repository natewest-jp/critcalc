/**
 * src/lib/utils/timelineExport.ts
 *
 * "Copy timeline as PNG" — paints the rotation chart onto a canvas straight
 * from the same derived data the DOM renders, then hands back a PNG blob.
 *
 * Why canvas-2D and not DOM capture or SVG-serialize:
 *   - html2canvas chokes on color-mix() fills and inset box-shadows (the
 *     planner uses both), and captures only the scrolled viewport;
 *   - a serialized SVG needs IBM Plex Mono embedded as a data URI to rasterize
 *     with the right glyphs — canvas simply uses the document's loaded fonts.
 * Geometry comes from the caller's xForTime-derived snapshot, so the export
 * can never drift horizontally from the on-screen chart.
 *
 * ══ THE CHART IS A COPY OF THE SCREEN (⚓ NATE, 2026-10-17) ══════════════════
 * "Everything about the current live timeline should be copied by the PNG
 * export, visually." That reverses the 2026-08-11 stance this header used to
 * hold — a "print rendering" on flat paper that kept its own separators,
 * outlines and type — and the reason it could: since the 2026-10-16 redesign
 * the export stands on the scene backdrop like the screen, so every argument
 * from "paper" is gone. What it still ADDS is framing, not a different chart:
 * the bench ribbon, the notation and tab name, the footer, and the WHOLE
 * timeline in one image (`totalWidth`, not the viewport) — the reason the
 * file exists at all.
 *
 * WHAT THIS MEANS IN PRACTICE:
 *   · Color, material, geometry and type all track. Glass is real alpha over
 *     the backdrop (never a composite against CHART_BG), and every chart label
 *     goes through `type()` with the size, weight and letter-spacing the screen
 *     COMPUTES (read off the live page, not off the token names).
 *   · A polish round on the timeline IS obliged to bring this file along. The
 *     2026-10-17 sweep found the cooldown ghosts, corner radii, buff labels,
 *     the ramp/decay envelope and every label's type had been left behind.
 *   · The mirror test pins colors and materials; type and shape have no test
 *     — compare a live/PNG pair by eye after touching either.
 *
 * ⚠ Colors here MIRROR the CSS in RotationTimeline.svelte (the same
 * keep-in-lockstep convention as elementColors.ts ↔ app.css). If a bar/lane
 * color changes there, change it here.
 */

import { exportFaces, prepareExportFonts } from './exportFonts';
import { abilityName } from '$lib/i18n/abilityNames';
import { FPS } from '$lib/utils/frames';
import { envelopeDensities } from '$lib/timeline/buffEnvelope';
import {
	ABSORB_FADE_PX,
	LUNAR_GLEAM_STOPS,
	LUNAR_GLEAM_W,
	summonMarks
} from '$lib/timeline/summonMarks';
import { ICE, iceShape } from '$lib/timeline/sealRows';
import { elementPalette, shiftHue, desaturate, tickInk } from '$lib/utils/elementColors';
import { barPhases } from '$lib/timeline/barPhases';
import {
	UPTIME_DIM_MIX,
	GHOST_FILL_MIX,
	GHOST_CHROMA_KEEP,
	stackStepMix
} from '$lib/timeline/barMix';
import type { TimelineBar, InputBlock } from '$lib/utils/notationParser';
import { stepCeiling, stepDensity } from '$lib/timeline/barSteps';
import type {
	BarStep,
	CharReceivedBuffSubrow,
	MoonsignRow,
	SummonSubrow,
	TeamBuffSubrow,
	WeaponProcSubrow
} from '$lib/timeline/types';
import {
	auraMarkerLabels,
	auraSpanLabels,
	auraSpanPoints,
	auraUnitLines,
	type AuraLane
} from '$lib/timeline/auraPlot';
import type { GadgetRow } from '$lib/timeline/gadgetRows';
import type { AuraKey } from '$lib/utils/gauge';
import type { NotationTint } from '$lib/timeline/notationTints';
import { paintSceneBackdrop } from '$lib/utils/exportScene';
import { canvasPng, loadImage, LOGO_SRC, lockupHeight, paintLockup } from '$lib/utils/exportPage';
import {
	benchImageSources,
	paintBench,
	resolveRoles,
	RIBBON_W,
	type ExportBenchCard
} from '$lib/utils/exportBench';
import { RIBBON_CHROME, RIBBON_TAIL_H } from '$lib/benchBand.svelte';
import { m } from '$lib/paraglide/messages';
import { drawMark } from '$lib/utils/exportBench';
import { ENTRY_MARK_PX, ENTRY_MARK_GAP_PX, ENTRY_PILL_MARK_PX } from '$lib/timeline/entryMark';
export type { ExportBenchCard };

// ── Palette mirror (RotationTimeline.svelte <style>) ────────────────────────

// ↻ 2026-08-09 (Genshin Night): every value below is now the RESOLVED end of a
// chain — app.css grew a primitive layer, so --rp-chart-bg is --surface-well is
// --slate-900. The mirror test resolves the chain itself rather than comparing
// declaration text, so these stay literals and stay checked.
// ↻ 2026-08-11: slate-900 merged with slate-950 (⚓ Nate — see the ramp in
// app.css), so the chart's ground went #262c38 → #1f2635.
/** 🎛️ The human-padding hatch (2026-09-14) — MIRRORS `.rp-input-block--pad` in
 *  RotationTimeline: stroke width, alpha and period. Change both or neither. */
const PAD_HATCH_W = 2;
const PAD_HATCH_ALPHA = 0.12;
const PAD_HATCH_PERIOD = 6;

const CHART_BG = '#1f2635'; // --rp-chart-bg → --surface-well → --slate-900
// ↻ 2026-08-10: both moved because --border did — the line roles dropped to the
// two most transparent stops (--line-edge → --line-soft, ⚓ Nate), and these
// derive from --border. The mirror test caught it, which is the only reason
// this pair is right: nothing else compares an exported PNG to the screen.
// ↻ 2026-08-11: and again — this time because the OTHER input moved. Both mix
// --border against CHART_BG, so the slate-900 merge above pulls them down with
// it. Same lesson from the opposite side: a resolved literal has two ways to go
// stale, and the mirror test is what makes either one loud.
const GRID = '#353b47'; // --rp-grid = mix(ctx-dark --border 45%, chart-bg), resolved
const LANE_LINE = '#494e58'; // --rp-line = mix(ctx-dark --border 85%, chart-bg), resolved
// ⚠ THIS BLOCK IS A HAND-MAINTAINED MIRROR of app.css. Canvas can't resolve
// var(), so every token the export paints has to be duplicated here as a
// literal. When a token value changes in app.css, change it here too or the
// exported PNG silently stops matching what the user saw. ↻ 2026-08-05: the
// timeline runs in the DARK context (.ctx-dark) and the portrait cards in the
// LIGHT one (.ctx-light), so the context-sensitive tokens here mirror those
// blocks, not :root — the mirror test sources them the same way.
const ACTIVE = '#757f93'; // --rp-active (Nate-sampled 2026-07-31; no longer the --neutral alias)
const TEXT = '#ece5d8'; // --text (ctx-dark) → --parchment-100
// ↻ 2026-08-09: the dark context's --muted stopped being an invented blend and
// became what Genshin actually does — the ink laid on the ground at .72.
const MUTED = '#b7b4ae'; // --muted (ctx-dark) = mix(parchment-100 72%, slate-800)
// The chart's quietest ink — lane names, aura markers, unit labels. ⚠ Declared
// at :root, so it mixes :ROOT's --muted, not the dark context's.
const CHART_DIM = '#7f8185'; // --chart-dim = mix(--muted 62%, --frame-bg) at :root
const INK = '#0d0d0f'; // --bright-ink → --ink-950 (⚓ NATE 2026-08-05)
// THE ANNOTATION REGISTER — one bar material for buffs, debuffs and procs
// alike (⚓ Nate 2026-08-11: "there's really no need to color-split the
// buff/debuff bars"). app.css holds the reasoning.
//
// ↻ 2026-10-17 — IT IS GLASS HERE TOO (⚓ Nate: "everything about the current
// live timeline should be copied by the PNG export, visually"). The export
// used to paint the material COMPOSITED against CHART_BG, because a PNG had no
// scene; since the 2026-10-16 redesign it stands on the scene backdrop, and the
// composite came out lighter than the screen's glass over the dimmed night. So
// this is --glass-bar itself — rgb and alpha — and the mirror test checks both.
// A density (the ramp/decay envelope, a stepped bar) scales the ALPHA and keeps
// the rgb, which is what `buffStop`'s mix toward transparent does on screen.
const GLASS_BAR_RGB = [44, 53, 73] as const;
const GLASS_BAR_ALPHA = 0.8;
const glassAt = (density = 1) =>
	`rgba(${GLASS_BAR_RGB.join(', ')}, ${+(GLASS_BAR_ALPHA * density).toFixed(4)})`;
const BAR_FILL = glassAt();
// The 2px left edge (⚓ Nate 2026-08-11 — "the main purpose is to separate
// stacking buff bars"): rgb(255 255 255 / .3) laid over the glass, as on screen.
const BAR_EDGE = 'rgba(255, 255, 255, 0.3)';
// ↻ 2026-08-11: every bar label went from .85 white to FULL white on screen
// (⚓ Nate, "all labels back to white") — and, once the buff bars became glass
// the same day, these went to HALF-STRENGTH white at medium weight (.65 / 500,
// `.rp-buff-label`). ↻ 2026-10-17 (⚓ Nate spotted the PNG's still-loud labels):
// the export follows at last; it had kept full white at 600.
// ⛔ The buff / debuff / proc trio of fills and labels collapsed into this ONE
// pair on 2026-08-11. They had been three names for what was becoming the same
// value anyway (procs borrowed debuff's, debuff was pinned to buff's weight);
// the unification made that explicit rather than incidental.
const BAR_LABEL = 'rgba(255, 255, 255, 0.65)';
// Generic-timing (no-frame-map) marks are a DATA-QUALITY state, not a domain
// color (the marks left dire 2026-08-05).
// ↻ 2026-08-12: they ride --ui-provisional, not --ui-danger. The state family
// grew a fourth value for exactly this — "our data is incomplete" is a
// provenance statement, not an error — and the two on-screen rules this mirrors
// moved with it. ⚠ The :root rung, not the ctx-light one: the chart is dark.
const UI_PROVISIONAL = '#f6d365';

// ── Aura-lane mod colors (gauge round L6) ──────────────────────────────────
// ⚠ The five elemental mods go through `elementPalette`, which is itself the
// guarded mirror of --el-*; only the four that are NOT elements need literals
// here. They are reaction STATES rather than auras of an element (see
// $lib/utils/auraDisplay.ts), so they carry --rx-* hues and have no palette
// entry to borrow.
const RX_FROZEN = '#cbeaf3';
const RX_QUICKEN = '#46c865';
const RX_BURNING = '#d76822';
const RX_BURNING_FUEL = '#84b46a';
// ── Gadget-strip colors (Polestar-Field round, 2026-09-01) ─────────────────
// ⚠ One more --rx-* literal, for the same reason as the four above: a dendro
// core and a thundercloud are their own OBJECTS, not auras of an element, so
// neither has an --el-* entry to borrow. ⚓ The Prism and the Moondrift DO have
// one (Cryo, Geo) and take it.
const RX_DENDRO_CORE = '#e2ec6f';
const RX_THUNDERCLOUD = '#5f9ec4';

// ⚓ The two with a real element go through `elementPalette`, the guarded mirror
// of --el-*; only the two that are their own object need a literal.
const GADGET_COLOR: Record<GadgetRow['kind'], string> = {
	core: RX_DENDRO_CORE,
	prism: elementPalette('cryo').main,
	thundercloud: RX_THUNDERCLOUD,
	moondrift: elementPalette('geo').main
};

const AURA_MOD_COLOR: Record<AuraKey, string> = {
	pyro: elementPalette('pyro').main,
	hydro: elementPalette('hydro').main,
	cryo: elementPalette('cryo').main,
	electro: elementPalette('electro').main,
	dendro: elementPalette('dendro').main,
	frozen: RX_FROZEN,
	quicken: RX_QUICKEN,
	burning: RX_BURNING,
	burningFuel: RX_BURNING_FUEL
};

/** Test-only: the hand-maintained mirror, exported so
 *  timelineExport.mirror.test.ts can assert it against app.css /
 *  RotationTimeline.svelte. The mirror stops being trust-based — if a token
 *  moves without this block, vitest fails. Not for runtime use. */
export const PALETTE_MIRROR = {
	CHART_BG,
	GRID,
	LANE_LINE,
	ACTIVE,
	TEXT,
	MUTED,
	CHART_DIM,
	INK,
	GLASS_BAR_RGB,
	GLASS_BAR_ALPHA,
	RX_FROZEN,
	RX_QUICKEN,
	RX_BURNING,
	RX_BURNING_FUEL,
	RX_DENDRO_CORE,
	RX_THUNDERCLOUD
} as const;

// Chart text follows the site's Sans-default (body font). Only the notation
// header (KQM notation) keeps mono — mirrors the on-screen Sans/Mono split.
// The stacks are the page's own, read per export (`exportFonts.ts`).

/** Set a chart label's type as the screen sets it: weight, size in px and
 *  letter-spacing in px (the computed `--ls-*`), read off the live page
 *  2026-10-17. Every chart label goes through here so none can keep a stale
 *  spacing from the label before it. Canvas `letterSpacing` is newer than the
 *  rest of the API; where it is missing the text is merely unspaced. */
function type(c: CanvasRenderingContext2D, weight: number, px: number, ls = 0) {
	// Canvas font strings, not text.
	c.font = `${weight} ${px}px ${exportFaces.sans}`;
	if ('letterSpacing' in c) c.letterSpacing = `${ls}px`;
}

// ── Color math (stand-ins for CSS color-mix in srgb) ────────────────────────

function hexToRgb(hex: string): [number, number, number] {
	const h = hex.replace('#', '');
	const n = parseInt(
		h.length === 3
			? h
					.split('')
					.map((c) => c + c)
					.join('')
			: h,
		16
	);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** color-mix(in srgb, a pct%, b) */
function mix(a: string, b: string, pctA: number): string {
	const [ar, ag, ab] = hexToRgb(a);
	const [br, bg, bb] = hexToRgb(b);
	const t = pctA / 100;
	const r = Math.round(ar * t + br * (1 - t));
	const g = Math.round(ag * t + bg * (1 - t));
	const bl = Math.round(ab * t + bb * (1 - t));
	return `rgb(${r}, ${g}, ${bl})`;
}

// ── Snapshot shape (assembled by RotationTimeline from its deriveds) ────────

export type ExportBar = TimelineBar & { hasSummon: boolean };

export type ExportSlot = {
	element: string | undefined;
	/** No-frame-map character (uncurated stub, not Blank): its N/C/P tokens get
	 *  the dire gradient + dire text, mirroring the on-screen treatment. */
	isApprox: boolean;
	blockH: number;
	qRowTop: number;
	activeRowTop: number;
	buffRowsTop: number;
	summonLaneTop: number;
	tracks: Array<{
		activeStart: number;
		activeEnd: number;
		hasUnsetDuration: boolean;
		inputBlocks: InputBlock[];
		eBars: ExportBar[];
		qBars: ExportBar[];
	}>;
	summonRows: SummonSubrow[];
	procRows: WeaponProcSubrow[];
	receivedRows: CharReceivedBuffSubrow[];
	/** The slot's bench card — a copy of the live one (exportBench.ts). */
	bench: ExportBenchCard;
};

export type TimelineSnapshot = {
	/** The tab's name when the reader gave it one (null for "Tab 3" and the
	 *  like) — the header's right side. */
	tabLabel: string | null;
	/** The raw notation string — rendered as the export's header. */
	notation: string;
	/** What the composer tints each token with (`notationTints`). */
	notationTints: NotationTint[];
	/** How the reader is timing the rotation — the footer says it in words, so
	 *  a padded rotation is never taken for a frame-perfect one. */
	timingNote: string;
	/** The rotation's length in FRAMES — the footer's reading. */
	endFrame: number;
	scale: number;
	rulerH: number;
	totalWidth: number;
	contentH: number;
	ticks: Array<{ t: number; x: number; major: boolean }>;
	slots: ExportSlot[];
	slotTops: number[]; // offsets below the top ruler
	// Connectors, pre-resolved to geometry (from/to active-row edges)
	connectors: Array<{ x: number; w: number; yTop: number; yBottom: number; downward: boolean }>;
	eRowH: number;
	qRowH: number;
	activeRowH: number;
	buffRowH: number;
	buffRowStride: number;
	summonRowH: number;
	summonRowStride: number;
	charPadTop: number;
	teamBuffRows: TeamBuffSubrow[];
	teamBuffsTop: number;
	teamBuffsH: number;
	nbBars: Array<{ start: number; cooldown: number }>;
	nbTop: number | null; // null = lane hidden
	nbH: number;
	moonsignRows: MoonsignRow[];
	moonsignTop: number | null;
	moonsignH: number;
	/**
	 * The target-aura lane (gauge round L6).
	 *
	 * ↻ 2026-08-17: `auraTop` became `auraHeaderH`, and the rename IS the change.
	 * The lane moved ABOVE the ruler, so it no longer has a position within the
	 * lane stack — it opens the chart column, and what the painter needs is how
	 * far everything else is pushed down by it. **0 means not drawn** (the layer
	 * is off, or the rotation landed nothing), which replaces the old `null`.
	 */
	auraLane: AuraLane;
	auraHeaderH: number;
	auraPlotH: number;
	/** Reserved px above the ceiling, so a line AT the ceiling is not clipped in
	 *  half — see AURA_PLOT_HEAD on the screen side. */
	auraPlotHead: number;
	auraMarkerH: number;
	auraTickH: number;
	/** Radius of the application pill — the lane's half of the marker grammar
	 *  shared with the Gauge Explorer. */
	auraPillR: number;
	auraMinPx: number;
	auraLabelMinSpan: number;
	auraLabelMinGap: number;
	auraLabelMinRow: number;
	/** The gadget strip's rows (Polestar-Field round, 2026-09-01) — things a
	 *  reaction left in the world. ⚠️ Its height is already inside
	 *  `auraHeaderH`, so every `oy`-relative offset below stays byte-identical
	 *  whether the strip is there or not. */
	gadgetRows: GadgetRow[];
	/** ⚠️ A row's height is set by the gadget's CAPACITY, never by the rotation's
	 *  own peak — a counted row gets `gadgetProfileH`, a binary one its own dot.
	 *  See gadgetRows.ts. */
	gadgetProfileH: number;
	gadgetDotR: number;
	/** 🎛️ The state shape's flat alpha — ⛔ no gradient, ⛔ no outline. */
	gadgetFillAlpha: number;
	gadgetRowGap: number;
	statIconFor: (stat: string) => string | undefined;
};

/** Word-wrap keeping each word's offset into the source string, so a
 *  wrapped line can still be tinted by source ranges (`notationTints`). */
function wrapWords(
	ctx: CanvasRenderingContext2D,
	text: string,
	offset: number,
	maxW: number
): Array<Array<{ text: string; start: number }>> {
	const lines: Array<Array<{ text: string; start: number }>> = [];
	let cur: Array<{ text: string; start: number }> = [];
	let curW = 0;
	const spaceW = ctx.measureText(' ').width;
	for (const m of text.matchAll(/\S+/g)) {
		const word = { text: m[0], start: offset + (m.index ?? 0) };
		const ww = ctx.measureText(word.text).width;
		if (cur.length && curW + spaceW + ww > maxW) {
			lines.push(cur);
			cur = [];
			curW = 0;
		}
		curW += (cur.length ? spaceW : 0) + ww;
		cur.push(word);
	}
	if (cur.length) lines.push(cur);
	return lines;
}

// ── The painter ──────────────────────────────────────────────────────────────

/** 2× raster for crisp Discord/KQM embeds — the ceiling, not a constant. */
const DPR_MAX = 2;
/** ⚠ BROWSERS CAP A CANVAS, and a long rotation reaches the caps: Chrome
 *  refuses a side past ~32,767 device px, iOS Safari an area past ~16.7M px,
 *  and either way `toBlob` returns null ("Export failed"). So the raster
 *  drops below 2× only when it must, to stay under both — a long rotation
 *  still exports, just less crisp. ⚠ The export holds THREE canvases this
 *  size at once (scene, chart layer, page), so the area cap is kept well
 *  under Safari's. */
const MAX_SIDE_PX = 16384;
const MAX_AREA_PX = 16_000_000;
const exportDpr = (w: number, h: number) =>
	Math.min(DPR_MAX, MAX_SIDE_PX / w, MAX_SIDE_PX / h, Math.sqrt(MAX_AREA_PX / (w * h)));
// ── The frame around the chart (2026-10-16 redesign) ──
const PAD = 24; // the scene's margin around everything
const BENCH_GAP = 16; // the ribbon to the plot's gutter
/** Room left of 0s for the aura lane's unit labels ("1U", "2U"). */
const UNIT_GUTTER = 22;
/** The brand row: the chrome's own lockup, at the chrome's own size. */
const BRAND_SIZE = 24; // --fs-4xl, the wordmark
const BRAND_H = lockupHeight(BRAND_SIZE);
const NOTATION_PX = 12;
const NOTATION_LINE_H = 18;
const TITLE_PX = 15;
const TITLE_LINE_H = 22;
const HEADER_GAP = 14; // brand → notation → chart
const FOOTER_H = 28;

export async function renderTimelinePng(snap: TimelineSnapshot): Promise<Blob> {
	await prepareExportFonts(snap);

	// Preload every image: stat icons, the bench's art and icons, the logo.
	const imageSrcs = new Set<string>([LOGO_SRC]);
	for (const row of snap.teamBuffRows) {
		const icon = snap.statIconFor(row.primaryStat);
		if (icon) imageSrcs.add(icon);
	}
	for (const slot of snap.slots) {
		for (const row of slot.receivedRows) {
			const icon = snap.statIconFor(row.primaryStat);
			if (icon) imageSrcs.add(icon);
		}
	}
	for (const src of benchImageSources(snap.slots.map((s) => s.bench))) imageSrcs.add(src);
	// The moonsign lane's one constant glyph — mirrors LUNAR_ICON on screen
	const lunarIconSrc = snap.moonsignRows.length ? snap.statIconFor('lunarDmgBonus') : undefined;
	if (lunarIconSrc) imageSrcs.add(lunarIconSrc);
	const images = new Map<string, HTMLImageElement>();
	await Promise.all(
		[...imageSrcs].map(async (src) => {
			const img = await loadImage(src);
			if (img) images.set(src, img);
		})
	);

	// ── Geometry ──
	// `ox` is 0s; the ribbon and the unit gutter stand to its left.
	const benchX = PAD;
	const ox = PAD + RIBBON_W + BENCH_GAP + UNIT_GUTTER;
	// ↻ ⚓ Nate 2026-10-16: the WHOLE width, trailing bars included — a cut at
	// the rotation's end with a fade was tried the same day and taken out.
	const chartW = snap.totalWidth;
	const w = ox + chartW + PAD;

	// ⚓ Nate 2026-10-16: the notation sits BESIDE the lockup, starting at the
	// chart's left edge (0s), so the page's left column is the brand and the
	// bench, and everything to the right of it is the rotation.
	const measure = document.createElement('canvas').getContext('2d')!;
	measure.font = `${NOTATION_PX}px ${exportFaces.mono}`;
	const lead = snap.notation.length - snap.notation.trimStart().length;
	const notationLines = wrapWords(measure, snap.notation.trim(), lead, w - PAD - ox);
	const notationH = notationLines.length * NOTATION_LINE_H;
	// The tab's name, when it has one, titles the notation (same left edge).
	const titleH = snap.tabLabel ? TITLE_LINE_H : 0;
	const blockH = titleH + notationH;
	const headerH = Math.max(BRAND_H, blockH) + HEADER_GAP;

	const chartTop = PAD + headerH;
	const oy = chartTop + snap.auraHeaderH;
	// The ribbon opens with the chart column and its head carries the first
	// card down to the first track group, as the live strip's does.
	const ribbonTop = chartTop;
	const slotsBottom =
		snap.slotTops[snap.slots.length - 1] + snap.slots[snap.slots.length - 1].blockH;
	const ribbonHead = oy + snap.rulerH - ribbonTop - RIBBON_CHROME;
	const ribbonBottom = oy + snap.rulerH + slotsBottom + RIBBON_TAIL_H;
	const bodyBottom = Math.max(chartTop + snap.contentH, ribbonBottom);
	const h = bodyBottom + 10 + FOOTER_H + PAD;

	// ── Layers ──
	// The scene first, in device pixels; then everything at DPR.
	const canvas = document.createElement('canvas');
	const DPR = exportDpr(w, h);
	canvas.width = Math.round(w * DPR);
	canvas.height = Math.round(h * DPR);
	const base = canvas.getContext('2d');
	// Thrown errors here are logged, never shown: the player sees the export's toast.
	if (!base) throw new Error('canvas 2d context unavailable');
	// ⚓ The stars sit low behind the chart and the lockup — the STAR VEIL's
	// content boxes ($lib/landing/starVeil.ts, the live tools' rule too): a
	// faint floor inside, a long feather out to a little above full strength.
	const keepOut = [
		{ x: ox - UNIT_GUTTER, y: chartTop, w: chartW + UNIT_GUTTER, h: bodyBottom - chartTop },
		{ x: PAD, y: PAD, w: BRAND_H * 4 + 160, h: BRAND_H }
	];
	base.drawImage(await paintSceneBackdrop(w, h, DPR, keepOut), 0, 0);
	base.scale(DPR, DPR);

	// The chart paints on a layer of its own, composited over the scene.
	const layer = document.createElement('canvas');
	layer.width = canvas.width;
	layer.height = canvas.height;
	const ctx = layer.getContext('2d');
	if (!ctx) throw new Error('canvas 2d context unavailable');
	ctx.scale(DPR, DPR);

	// ⚓ The export's own frames→px seam, mirroring the two wrappers in
	// RotationTimeline: the snapshot carries FRAMES (gauge-round.md C1) while
	// `snap.scale` is px per SECOND. `barGeomW` below derives from this, so the
	// division lands once. ⚠ `snap.ticks` are ALREADY seconds — the component
	// computes them off the seconds-native `rulerTicks` — so they skip it.
	const x = (f: number) => ox + Math.round((f / FPS) * snap.scale);

	/** FRAMES → the "12.5s" readout, matching the live component's label. */
	const secondsLabel = (frames: number) => Math.round((frames / FPS) * 10) / 10;

	// ── Gridlines (z:0) — from the ruler's seam down to the lanes' end ──
	ctx.strokeStyle = GRID;
	ctx.lineWidth = 1;
	for (const tick of snap.ticks) {
		if (!tick.major) continue;
		ctx.beginPath();
		ctx.moveTo(ox + tick.x + 0.5, oy + snap.rulerH);
		// ⚠ Measured from `chartTop`: `contentH` is the WHOLE column including the
		// aura band, and the gridlines start below the axis. Mirrors the screen,
		// where the gridline layer lives in .rp-tracks and the header is a sibling.
		ctx.lineTo(ox + tick.x + 0.5, chartTop + snap.contentH);
		ctx.stroke();
	}

	// ── Ruler (top edge): stubs rise to the seam, labels above ──
	ctx.textBaseline = 'alphabetic';
	for (const tick of snap.ticks) {
		ctx.fillStyle = tick.major ? '#3a3a4a' : GRID; // --border / --rp-grid (mirrors .rp-tick)
		const th = tick.major ? 8 : 4;
		ctx.fillRect(ox + tick.x, oy + snap.rulerH - th, 1, th);
		if (tick.major && tick.t > 0) {
			ctx.fillStyle = MUTED;
			type(ctx, 400, 11);
			ctx.textAlign = 'center';
			ctx.fillText(`${tick.t}s`, ox + tick.x, oy + snap.rulerH - 11);
		}
	}
	// ↻ 2026-10-16: no ruler seam — the export stands on the scene now, as the
	// screen does, and the screen dropped it.

	// Rounded-rect helper (uniform radius)
	function rr(px: number, py: number, pw: number, ph: number, r: number | number[]) {
		ctx!.beginPath();
		ctx!.roundRect(px, py, pw, ph, r);
	}

	// Width = difference of rounded endpoints (mirrors barGeom in the
	// timeline) so adjacent segments telescope at every zoom.
	const barGeomW = (start: number, span: number) => Math.max(x(start + span) - x(start), 2);

	// Cast pill / summon fill — mirrors castFill(), which went FLAT on
	// 2026-08-11 (the top-light was depth against a raised frame that no longer
	// exists). Color is one of the things the export does still track; see the
	// decoupling note at the top of this file for what it doesn't.
	function paintCastFill(
		px: number,
		py: number,
		pw: number,
		ph: number,
		bar: string,
		r: number | number[] = 1
	) {
		ctx!.fillStyle = bar;
		rr(px, py, pw, ph, r);
		ctx!.fill();
	}

	const iceHalo: [string, string] = [`${ICE.halo}40`, `${ICE.halo}80`];
	// A Seal's ice — the chart's own paths (`iceShape`, `ICE`).
	function paintIce(
		px: number,
		py: number,
		pw: number,
		ph: number,
		seal: { cracks: number[]; shattered: boolean; seed: number }
	) {
		const ice = iceShape(
			pw,
			ph,
			seal.cracks.map((c) => x(c) - px),
			seal.shattered,
			seal.seed
		);
		ctx!.save();
		ctx!.translate(px, py);
		ctx!.fillStyle = ICE.shard;
		ctx!.fill(new Path2D(ice.shards));
		ctx!.clip(new Path2D(ice.body));
		const body = ctx!.createLinearGradient(0, 0, pw, 0);
		for (const [at, c] of ice.stops) body.addColorStop(at, c);
		ctx!.fillStyle = body;
		ctx!.fillRect(0, 0, pw, ph);
		for (const b of ice.blooms) {
			ctx!.save();
			ctx!.translate(b.x, b.y);
			ctx!.scale(b.rx, b.ry);
			const bloom = ctx!.createRadialGradient(0, 0, 0, 0, 0, 1);
			bloom.addColorStop(0, alpha(ICE.bloom[b.tone], ICE.bloom.alpha));
			bloom.addColorStop(1, alpha(ICE.bloom[b.tone], 0));
			ctx!.fillStyle = bloom;
			ctx!.fillRect(-1, -1, 2, 2);
			ctx!.restore();
		}
		for (const mark of ice.marks) {
			const shade = ctx!.createLinearGradient(mark - ICE.shade.width, 0, mark, 0);
			shade.addColorStop(0, alpha(ICE.shade.color, 0));
			shade.addColorStop(1, alpha(ICE.shade.color, ICE.shade.alpha));
			ctx!.fillStyle = shade;
			ctx!.fillRect(mark - ICE.shade.width, 0, ICE.shade.width, ph);
			ctx!.fillStyle = alpha(ICE.line, ICE.frost);
			ctx!.fillRect(mark, 0, pw - mark, ph);
			const glow = ctx!.createLinearGradient(mark, 0, mark + ICE.crack.glow, 0);
			glow.addColorStop(0, alpha(ICE.line, ICE.crack.glowAlpha));
			glow.addColorStop(1, alpha(ICE.line, 0));
			ctx!.fillStyle = glow;
			ctx!.fillRect(mark, 0, ICE.crack.glow, ph);
		}
		ctx!.fillStyle = alpha(ICE.line, ICE.rim);
		ctx!.fillRect(0, 0, pw, 1);
		ctx!.lineWidth = ICE.fracture.width;
		ice.fractures.forEach((d, i) => {
			ctx!.strokeStyle = alpha(ICE.line, ICE.fracture.alphas[i]);
			ctx!.stroke(new Path2D(d));
		});
		ctx!.fillStyle = ICE.line;
		for (const mark of ice.marks) ctx!.fillRect(mark, 0, ICE.crack.width, ph);
		ctx!.restore();
	}

	// Bar-label halo — mirrors the shared on-screen text-shadow: a soft halo
	// in a dark shade of the bar's own element color (NB/moonsign pin their
	// darkest palette color) so full-white labels read on light fills.
	// Two passes, one per shadow layer; the second also lays the final fill.
	// `tight` = 0 1px 2px @ 0.25; `wide` = 0 0 6px @ 0.5 (mirrors the CSS).
	function haloText(
		text: string,
		tx: number,
		ty: number,
		tight: string,
		wide: string,
		maxW?: number
	) {
		ctx!.save();
		ctx!.shadowColor = wide;
		ctx!.shadowBlur = 6;
		if (maxW !== undefined) ctx!.fillText(text, tx, ty, maxW);
		else ctx!.fillText(text, tx, ty);
		ctx!.shadowColor = tight;
		ctx!.shadowBlur = 2;
		ctx!.shadowOffsetY = 1;
		if (maxW !== undefined) ctx!.fillText(text, tx, ty, maxW);
		else ctx!.fillText(text, tx, ty);
		ctx!.restore();
	}

	/** The two halo shadow colors for a BAR-rung hex (dark shade, −30 L).
	 *  ⚠ The bar rung, not `main` — the halo's job is to hold white ink off the
	 *  fill it sits on, so it has to be that fill's own shade. Mirrors
	 *  --label-halo in RotationTimeline, which moved the same day. */
	function elementHalo(bar: string): [string, string] {
		return [shiftHue(bar, 0, -30, 0.25), shiftHue(bar, 0, -30, 0.5)];
	}

	// ── NB / Moonsign layered-tile fills — mirror the on-screen CSS ──
	// (repeat-x px tiles; angles flattened to horizontal — invisible at 14px)

	/** rgba() with alpha, from a hex color OR an `rgb()` string (what `mix`
	 *  returns). ⚠ It read hex only, so `alpha(mix(…), 0)` parsed nothing and
	 *  gave rgba(0, 0, 0, 0): the NB lane's green bloom faded toward BLACK and
	 *  drew a dark rim on every PNG with a Nightsoul team (⚓ Nate, 2026-10-18). */
	const alpha = (color: string, a: number) => {
		const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
		const [r, g, b] = m ? [+m[1], +m[2], +m[3]] : hexToRgb(color);
		return `rgba(${r}, ${g}, ${b}, ${a})`;
	};

	// NB/moonsign label halos pin each lane's darkest palette color
	const NB_HALO_TIGHT = alpha('#f85b21', 0.25);
	const NB_HALO_WIDE = alpha('#f85b21', 0.5);
	const MOONSIGN_HALO_TIGHT = alpha('#2b3576', 0.25);
	const MOONSIGN_HALO_WIDE = alpha('#2b3576', 0.5);

	/** One tiling linear-gradient layer painted across a clipped bar */
	function tileLinear(
		px: number,
		py: number,
		pw: number,
		ph: number,
		tileW: number,
		stops: Array<[number, string]>
	) {
		for (let ox = 0; ox < pw; ox += tileW) {
			const g = ctx!.createLinearGradient(px + ox, 0, px + ox + tileW, 0);
			for (const [at, c] of stops) g.addColorStop(at, c);
			ctx!.fillStyle = g;
			ctx!.fillRect(px + ox, py, Math.min(tileW, pw - ox), ph);
		}
	}

	/** One tiling soft elliptical bloom layer (cx px / cy fraction per tile) */
	function tileBloom(
		px: number,
		py: number,
		pw: number,
		ph: number,
		tileW: number,
		cx: number,
		cyFrac: number,
		rx: number,
		ry: number,
		color: string,
		fade: number
	) {
		for (let ox = cx; ox < pw + rx; ox += tileW) {
			ctx!.save();
			ctx!.translate(px + ox, py + cyFrac * ph);
			ctx!.scale(rx, ry);
			const g = ctx!.createRadialGradient(0, 0, 0, 0, 0, 1);
			g.addColorStop(0, color);
			g.addColorStop(fade, alpha(color, 0));
			g.addColorStop(1, alpha(color, 0));
			ctx!.fillStyle = g;
			ctx!.fillRect(-1, -1, 2, 2);
			ctx!.restore();
		}
	}

	/* ⛔ paintBrightBarEdge is DELETED (2026-08-11, the flattening pass). It
	   mirrored the 1px ring + 2px lighter left edge that every bar used to
	   carry; screen-side those went from the buff, proc, NB and moonsign bars
	   in one sweep, so there is nothing left for it to mirror. */

	/** Phlogiston NB fill — mirrors .rp-nb-bar */
	function paintNbBar(px: number, py: number, pw: number, ph: number) {
		ctx!.save();
		rr(px, py, pw, ph, 1);
		ctx!.clip();
		ctx!.fillStyle = '#f85b21';
		ctx!.fillRect(px, py, pw, ph);
		tileLinear(px, py, pw, ph, 251, [
			[0, '#f85b21'],
			[0.24, '#e1a566'],
			[0.46, '#f85b21'],
			[0.65, mix('#f85b21', '#e1a566', 55)],
			[0.82, '#e1a566'],
			[1, '#f85b21']
		]);
		tileBloom(px, py, pw, ph, 127, 15, 0.25, 26, 10, '#e1a566', 0.7);
		tileBloom(px, py, pw, ph, 173, 60, 0.75, 34, 12, '#e1a566', 0.72);
		tileBloom(px, py, pw, ph, 211, 160, 0.3, 24, 12, mix('#70e1c1', '#e1a566', 55), 0.82);
		// ↻ 2026-08-12: the buff register's 2px left edge came to this lane.
		// ⚠ TWO THINGS DIFFER FROM THE BUFF BARS' EDGE AND BOTH MATTER.
		// (1) It is painted INSIDE the clip and AFTER the tiles: this fill is a
		//     stack of tiled layers, not one color, so drawing it first buries it.
		// (2) Real alpha over the painted tiles — ↻ 2026-10-17 BAR_EDGE is that
		//     same white .3 now (it was a composite against the old opaque buff
		//     fill), so the two edges are one value.
		ctx!.fillStyle = BAR_EDGE;
		ctx!.fillRect(px, py, 2, ph);
		ctx!.restore();
	}

	/** Soft moonlight fill — mirrors .rp-moonsign-bar */
	function paintMoonsignBar(px: number, py: number, pw: number, ph: number) {
		ctx!.save();
		rr(px, py, pw, ph, 1);
		ctx!.clip();
		// Base gradient — #87B3FF · #B0A9FF · #BEA1FF, palindromic.
		tileLinear(px, py, pw, ph, 719, [
			[0, '#87b3ff'],
			[0.2521, '#b0a9ff'],
			[0.5, '#bea1ff'],
			[0.75, '#b0a9ff'],
			[1, '#87b3ff']
		]);
		// Occasional soft cyan (0.4) + coral (0.2) blooms.
		tileLinear(px, py, pw, ph, 433, [
			[0, alpha('#69dbf2', 0)],
			[0.15, alpha('#69dbf2', 0.4)],
			[0.3, alpha('#69dbf2', 0)],
			[0.6, alpha('#ef8e91', 0)],
			[0.8, alpha('#ef8e91', 0.2)],
			[1, alpha('#ef8e91', 0)]
		]);
		// The 2px left edge — real alpha over the painted tiles, as on screen.
		ctx!.fillStyle = BAR_EDGE;
		ctx!.fillRect(px, py, 2, ph);
		ctx!.restore();
	}

	// ── Per-slot ghost CD tracks and buff rows first (z:0), then connectors
	//    (z:1), then solid bars (z:2) — the on-screen sandwich. ──

	type GhostDraw = { px: number; pw: number; py: number; ph: number; barColor: string; cd: number };
	const ghosts: GhostDraw[] = [];

	function collectBarPhases(
		bar: ExportBar,
		rowTop: number,
		rowH: number,
		/** ⚠ The `bar` RUNG, not `main` — every use below is a fill. */
		barColor: string,
		badge: string,
		solids: Array<() => void>
	) {
		// Full row height (the 1px inset died with the bottom-shading look).
		// ↻ 2026-10-17: the ghost CD track is 1px proud of nothing — inset 1px
		// top and bottom, mirroring .rp-bar-cd--ghost (⚓ Nate's 2026-08-11 12px
		// pass, which the export had missed: it was still inset 3px and outlined).
		const py = rowTop;
		const ph = rowH;
		const ghostY = rowTop + 1;
		const ghostH = rowH - 2;

		// Corner radii per role, mirroring the DOM: a pill rounds all four, the
		// flush pill (a ghost or overflow follows) only its left, and the
		// segments that flow out of a pill only their right.
		const radii = (role: string): number | number[] =>
			role === 'uptimeFlush' ? [1, 0, 0, 1] : role === 'overflow' ? [0, 1, 1, 0] : 1;
		// The badge: the cast's label, or an entry skill's mark in its place
		// (mirrors `.rp-bar-row-badge--mark`).
		const stampBadge = (px: number) => {
			if (bar.entry)
				drawMark(
					ctx!,
					'takesField',
					px + 4,
					py + (ph - ENTRY_PILL_MARK_PX) / 2,
					ENTRY_PILL_MARK_PX,
					'#fff'
				);
			else haloText(badge, px + 4, py + ph / 2 + 3, ...elementHalo(barColor));
		};
		const drawSolid = (start: number, span: number, role: string) => {
			const dim = role === 'uptimeDim' || role === 'overflow';
			solids.push(() => {
				const px = x(start);
				const pw = barGeomW(start, span);
				type(ctx!, 700, 10, 0.2);
				ctx!.textAlign = 'left';
				if (dim) {
					ctx!.fillStyle = mix(barColor, CHART_BG, UPTIME_DIM_MIX);
					rr(px, py, pw, ph, radii(role));
					ctx!.fill();
					// The overflow continuation carries no badge on screen.
					if (role === 'overflow') return;
					// Dim continuation keeps the white+halo treatment.
					ctx!.fillStyle = '#fff';
					stampBadge(px);
				} else {
					paintCastFill(px, py, pw, ph, barColor, radii(role));
					// ↻ 2026-08-14: WHITE + HALO, same as the dim branch above.
					// 🐛 This was still painting dark INK "mirrors .rp-bar-row-badge
					// (bright-chip idiom, 2026-08-01)" — but that idiom was retired
					// on screen on 2026-08-11, so the export had been drawing dark
					// ink under white-labelled pills for three days. ⚠ The mirror
					// test only covers COLOR TOKENS, not which ink a label picks,
					// so nothing caught it; the two branches are now identical and
					// there is no second treatment left to drift.
					ctx!.fillStyle = '#fff';
					stampBadge(px);
				}
			});
		};
		const pushGhost = (start: number, span: number, cd: number) => {
			ghosts.push({
				px: x(start),
				pw: barGeomW(start, span),
				py: ghostY,
				ph: ghostH,
				barColor,
				cd
			});
		};

		// Shared phase geometry (barPhases.ts). The canvas projection keeps its
		// own styling: drawSolid always stamps the badge + radius-1; ghost tracks
		// paint below. `uptimeDim`/`overflow` are the dim continuation tones.
		for (const seg of barPhases(bar, bar.hasSummon)) {
			if (seg.role === 'ghost') {
				pushGhost(seg.start, seg.span, seg.cooldown ?? 0);
			} else {
				drawSolid(seg.start, seg.span, seg.role);
			}
		}
	}

	const solidDraws: Array<() => void> = [];
	const buffDraws: Array<() => void> = [];

	snap.slots.forEach((slot, si) => {
		const top = oy + snap.rulerH + snap.slotTops[si];
		const p = elementPalette(slot.element);

		for (const track of slot.tracks) {
			// ⚠️ The BAR's element when it lands one that is not the slot's
			// (Varka's Four Winds and burst), else the slot's — the on-screen rule.
			const barPal = (bar: ExportBar) => (bar.element ? elementPalette(bar.element).bar : p.bar);
			for (const bar of track.eBars)
				collectBarPhases(
					bar,
					top + snap.charPadTop,
					snap.eRowH,
					barPal(bar),
					bar.label,
					solidDraws
				);
			for (const bar of track.qBars)
				collectBarPhases(bar, top + slot.qRowTop, snap.qRowH, barPal(bar), bar.label, solidDraws);
		}

		// Active strip + input blocks (solid layer)
		for (const track of slot.tracks) {
			const rowTop = top + slot.activeRowTop;
			solidDraws.push(() => {
				const left = x(track.activeStart);
				const width = Math.max(x(track.activeEnd) - left, 4);
				ctx!.fillStyle = ACTIVE;
				if (track.hasUnsetDuration) {
					ctx!.strokeStyle = ACTIVE;
					ctx!.setLineDash([3, 3]);
					ctx!.strokeRect(left + 0.5, rowTop + 1.5, width - 1, snap.activeRowH - 3);
					ctx!.setLineDash([]);
				} else {
					ctx!.fillRect(left, rowTop + 1, width, snap.activeRowH - 2);
				}
				track.inputBlocks.forEach((block, bi) => {
					const bx = x(block.start);
					const bw = barGeomW(block.start, block.duration);
					const kind = block.kind;
					// No-frame-map N/C/P (everything but E/Q): the ordinary strip with
					// its label in the provisional ink — ↻ 2026-09-14, the gradient
					// wash is retired (mirrors .rp-active-text--danger).
					const approxToken =
						slot.isApprox && !block.measured && kind !== 'skill' && kind !== 'burst';
					if (kind === 'unset') {
						return;
					} else if (kind === 'pad') {
						// Human timing's padding — mirrors `.rp-input-block--pad`: a
						// 135° hatch of PAD_HATCH_W px white at PAD_HATCH_ALPHA on a
						// PAD_HATCH_PERIOD px period, over the strip, no divider, no label.
						ctx!.save();
						ctx!.beginPath();
						ctx!.rect(bx, rowTop + 1, bw, snap.activeRowH - 2);
						ctx!.clip();
						ctx!.strokeStyle = `rgba(255, 255, 255, ${PAD_HATCH_ALPHA})`;
						ctx!.lineWidth = PAD_HATCH_W;
						const h = snap.activeRowH - 2;
						for (let d = -h; d < bw + h; d += PAD_HATCH_PERIOD) {
							ctx!.beginPath();
							ctx!.moveTo(bx + d, rowTop + 1 + h);
							ctx!.lineTo(bx + d + h, rowTop + 1);
							ctx!.stroke();
						}
						ctx!.restore();
						return;
					} else if (kind === 'skill' || kind === 'burst' || kind === 'elemental-normal') {
						// ⚠️ The BLOCK's element, falling back to the slot's — an
						// infused swing does not land in the swinger's own element
						// (Bennett C6 makes Xingqiu's normals pyro). Mirrors the
						// on-screen rule exactly; both read `InputBlock.element`.
						ctx!.fillStyle = mix(
							block.element ? elementPalette(block.element).bar : p.bar,
							ACTIVE,
							50
						);
					} else {
						// Movement and every other non-infused input: the active strip's
						// own color, no extra fill (mirrors the on-screen rule — only
						// elemental infusion may overlay the strip).
						ctx!.fillStyle = ACTIVE;
					}
					ctx!.fillRect(bx, rowTop + 1, bw, snap.activeRowH - 2);
					// gap divider — none on the last block, so the strip meets its
					// swap connector seamlessly (mirrors the on-screen rule)
					if (bi !== track.inputBlocks.length - 1) {
						ctx!.fillStyle = 'rgba(8, 18, 37, 0.2)';
						ctx!.fillRect(bx + bw - 1, rowTop + 1, 1, snap.activeRowH - 2);
					}
					// label — provisional tinted on no-frame-map N/C/P tokens (mirrors
					// .rp-active-text--danger)
					ctx!.fillStyle = approxToken ? UI_PROVISIONAL : '#fff';
					type(ctx!, 600, 11);
					ctx!.textAlign = 'left';
					// An entry skill's mark before its name, the name cut at the block's
					// edge (mirrors `.rp-entry-mark` and `.rp-entry-name`; the screen's
					// fade is a plain clip here, as the buff labels' is).
					let tx = bx + 4;
					if (block.entry) {
						drawMark(
							ctx!,
							'takesField',
							tx,
							rowTop + (snap.activeRowH - ENTRY_MARK_PX) / 2,
							ENTRY_MARK_PX,
							'#fff'
						);
						tx += ENTRY_MARK_PX + ENTRY_MARK_GAP_PX;
					}
					if (block.entry) {
						ctx!.save();
						ctx!.beginPath();
						ctx!.rect(tx, rowTop + 1, Math.max(0, bx + bw - 2 - tx), snap.activeRowH - 2);
						ctx!.clip();
						ctx!.fillText(block.parts.join(''), tx, rowTop + snap.activeRowH / 2 + 3);
						ctx!.restore();
					} else ctx!.fillText(block.parts.join(''), tx, rowTop + snap.activeRowH / 2 + 3, bw - 6);
				});
			});
		}

		// Summon lane (solid layer, opaque mix)
		slot.summonRows.forEach((srow, ri) => {
			const rowTop = top + slot.summonLaneTop + ri * snap.summonRowStride;
			solidDraws.push(() => {
				for (const sbar of srow.bars) {
					const px = x(sbar.start);
					const pw = barGeomW(sbar.start, sbar.end - sbar.start);
					// Full-strength castFill — same finish as the E/Q pills;
					// full row height (matches the buff bars — no inset).
					// ↻ 2026-08-14: white + halo at --fw-medium, mirroring
					// .rp-summon-label. 🐛 It was dark INK at weight 700, both left
					// behind by the 2026-08-11 round that took this label to white
					// and dropped it two rungs to medium (500). Same blind spot as
					// the E/Q badge above — the mirror test reads color tokens, not
					// ink choice or font weight.
					if (sbar.seal) paintIce(px, rowTop, pw, snap.summonRowH, sbar.seal);
					else paintCastFill(px, rowTop, pw, snap.summonRowH, p.bar);
					// A drawn stack count is stepped — mirror steppedSummonBackground:
					// each step the element mixed into the chart ground by its count.
					if (sbar.steps?.length) {
						const ceiling = stepCeiling(sbar.steps, sbar.stepMax);
						for (const st of sbar.steps) {
							ctx!.fillStyle = mix(p.bar, CHART_BG, stackStepMix(st.count, ceiling));
							ctx!.fillRect(x(st.start), rowTop, x(st.end) - x(st.start), snap.summonRowH);
						}
					}
					// An absorbing summon becomes its element — mirror
					// .rp-summon-absorbed: a fade from its first absorbed hit, then
					// that element to the bar's end, under the label.
					const marks = summonMarks(sbar);
					if (marks.absorbed) {
						const fx = x(marks.absorbed.time);
						const el = elementPalette(marks.absorbed.element).bar;
						const fade = ctx!.createLinearGradient(fx, 0, fx + ABSORB_FADE_PX, 0);
						fade.addColorStop(0, `${el}00`);
						fade.addColorStop(1, el);
						ctx!.fillStyle = fade;
						ctx!.fillRect(fx, rowTop, px + pw - fx, snap.summonRowH);
					}
					ctx!.fillStyle = '#fff';
					type(ctx!, 500, 10, 0.2);
					ctx!.textAlign = 'left';
					haloText(
						abilityName(srow.characterId, srow.label),
						px + 4,
						rowTop + snap.summonRowH / 2 + 3,
						...(sbar.seal ? iceHalo : elementHalo(p.bar)),
						Math.max(pw - 6, 8)
					);
					// Bottom-anchored tick stubs — mirror .rp-summon-tick (7px, opaque
					// since 2026-09-18): one per frame, the element's hi past the fade.
					const th = 7;
					const ownInk = tickInk(slot.element);
					const absorbedInk = marks.absorbed ? tickInk(marks.absorbed.element) : ownInk;
					for (const tick of marks.ticks) {
						ctx!.fillStyle = tick.absorbed ? absorbedInk : ownInk;
						ctx!.fillRect(x(tick.time), rowTop + snap.summonRowH - th, 1, th);
					}
					// Threshold fires — mirror .rp-summon-fire: the falling moonbeam
					// gleam, the lilac across and faded from the top edge to nothing
					// at the foot. Canvas has no mask, so the fall is drawn as thin
					// rows at a falling alpha.
					for (const fire of sbar.fires ?? []) {
						const gx = x(fire.time) - Math.floor(LUNAR_GLEAM_W / 2);
						const across = ctx!.createLinearGradient(gx, 0, gx + LUNAR_GLEAM_W, 0);
						for (const [at, c] of LUNAR_GLEAM_STOPS) across.addColorStop(at, c);
						ctx!.fillStyle = across;
						const rows = snap.summonRowH * 4;
						const step = snap.summonRowH / rows;
						for (let r = 0; r < rows; r++) {
							ctx!.globalAlpha = 1 - (r + 0.5) / rows;
							ctx!.fillRect(gx, rowTop + r * step, LUNAR_GLEAM_W, step);
						}
						ctx!.globalAlpha = 1;
					}
				}
			});
		});

		// Proc + received buff rows (under the connectors, as on screen)
		const buffTop = top + slot.buffRowsTop;
		slot.procRows.forEach((row, pi) => {
			const rowTop = buffTop + pi * snap.buffRowStride;
			buffDraws.push(() => {
				row.bars.forEach((bar, bi) => {
					const next = row.bars[bi + 1];
					drawLaneBar(
						x(bar.start),
						rowTop,
						barGeomW(bar.start, bar.end - bar.start),
						snap.buffRowH,
						BAR_FILL,
						BAR_LABEL,
						m.planner_label_trigger_cooldown_7631({ label: row.label }),
						undefined,
						next ? x(next.start) : undefined
					);
				});
			});
		});
		slot.receivedRows.forEach((row, ri) => {
			const rowTop = buffTop + (slot.procRows.length + ri) * snap.buffRowStride;
			const icon = snap.statIconFor(row.primaryStat);
			buffDraws.push(() => {
				row.bars.forEach((bar, bi) => {
					const next = row.bars[bi + 1];
					drawLaneBar(
						x(bar.start),
						rowTop,
						barGeomW(bar.start, bar.end - bar.start),
						snap.buffRowH,
						BAR_FILL,
						BAR_LABEL,
						bar.sourceLabel,
						icon ? images.get(icon) : undefined,
						next ? x(next.start) : undefined,
						stepRects(bar.steps, bar.stepMax),
						envelopeDensities(bar)
					);
					drawSeams(bar.seams, rowTop, snap.buffRowH);
				});
			});
		});
	});

	/** A stepped bar's steps in canvas pixels (stepped stacks round). */
	function stepRects(
		steps: BarStep[] | undefined,
		stepMax: number | undefined
	): { px0: number; px1: number; density: number }[] | undefined {
		if (!steps?.length) return undefined;
		const ceiling = stepCeiling(steps, stepMax);
		return steps.map((st) => ({
			px0: x(st.start),
			px1: x(st.end),
			density: stepDensity(st.count, ceiling)
		}));
	}

	/** A seamed bar's inner ends (pool round, 2026-09-17) — the leading edge's
	 *  ink at each, mirroring `.rp-buff-seam`. */
	function drawSeams(seams: number[] | undefined, py: number, ph: number) {
		if (!seams?.length) return;
		ctx!.fillStyle = BAR_EDGE;
		for (const s of seams) ctx!.fillRect(x(s), py, 2, ph);
	}

	// Lane bar helper (team buff / proc / received): flat fill + optional icon +
	// label, filling its row.
	//
	// ↻ 2026-08-11 round two: the slim bar and its 2px left edge are both gone
	// (see .rp-team-buff-bar for why the slim bar was the wrong borrowing), so
	// this is back to painting the full `ph` it is handed. What SURVIVES from
	// round one is `nextPx` — the next bar's left edge in this subrow, mirroring
	// the DOM's labelCapPx. The bar clips its own label again, so this is a
	// refinement rather than the only bound: it makes a label stop at the
	// neighbour's edge instead of running under it. Undefined = nothing follows,
	// so the lane's own width bounds it.
	function drawLaneBar(
		px: number,
		py: number,
		pw: number,
		ph: number,
		fill: string,
		labelColor: string,
		label: string,
		icon: HTMLImageElement | undefined,
		nextPx?: number,
		steps?: { px0: number; px1: number; density: number }[],
		envelope?: [number, number]
	) {
		// The glass, as the screen draws it: a ramp/decay ENVELOPE thins it
		// across the bar, a STEPPED bar (stepped stacks round) is the glass at
		// each step's density — each in place of the flat fill, never over it.
		if (steps && steps.length > 0) {
			ctx!.save();
			rr(px, py, pw, ph, 1);
			ctx!.clip();
			for (const st of steps) {
				ctx!.fillStyle = glassAt(st.density);
				ctx!.fillRect(st.px0, py, st.px1 - st.px0, ph);
			}
			ctx!.restore();
		} else {
			if (envelope) {
				const g = ctx!.createLinearGradient(px, 0, px + pw, 0);
				g.addColorStop(0, glassAt(envelope[0]));
				g.addColorStop(1, glassAt(envelope[1]));
				ctx!.fillStyle = g;
			} else ctx!.fillStyle = fill;
			rr(px, py, pw, ph, 1);
			ctx!.fill();
		}
		// The 2px left edge — the one bar edge that survives the flattening pass,
		// because these bars can overlap and glass gives no seam of its own.
		ctx!.fillStyle = BAR_EDGE;
		ctx!.fillRect(px, py, 2, ph);
		let tx = px + 5;
		if (icon) {
			ctx!.drawImage(icon, tx, py + (ph - 11) / 2, 11, 11);
			tx += 15;
		}
		ctx!.save();
		ctx!.beginPath();
		ctx!.rect(px, py, Math.max(0, Math.min(px + pw, nextPx ?? Infinity) - px - 2), ph);
		ctx!.clip();
		ctx!.fillStyle = labelColor;
		type(ctx!, 500, 10, 0.4);
		ctx!.textAlign = 'left';
		ctx!.fillText(label, tx, py + ph / 2 + 3);
		ctx!.restore();
	}

	// ↻ 2026-10-16: no lane separators. They were the paper version's — a flat
	// chart needed them to stop reading as soup — and the export stands on the
	// scene now, where the screen dropped them.

	// ── Lane names, at the plot's left edge and UNDER the bars, as the screen
	//    sets them (.rp-lane-name, z-index 0): a bar that starts at 0s covers it ──
	ctx.fillStyle = CHART_DIM;
	type(ctx, 600, 10, 1.4);
	ctx.textAlign = 'left';
	const laneLabelX = ox + 2;
	// Header hides when the lane is empty (mirrors the on-screen behavior) — the
	// lane's reserved height stays, so lanes below it don't shift.
	if (snap.teamBuffRows.length > 0)
		ctx.fillText(
			'TEAM BUFFS',
			laneLabelX,
			oy + snap.rulerH + snap.teamBuffsTop + snap.teamBuffsH / 2 + 3
		);
	if (snap.nbTop !== null)
		ctx.fillText('NIGHTSOUL BURSTS', laneLabelX, oy + snap.rulerH + snap.nbTop + snap.nbH / 2 + 3);
	if (snap.moonsignTop !== null)
		ctx.fillText(
			'ASCENDANT GLEAM',
			laneLabelX,
			oy + snap.rulerH + snap.moonsignTop + snap.moonsignH / 2 + 3
		);
	if (snap.auraHeaderH > 0) ctx.fillText('TARGET AURA', laneLabelX, chartTop + 9);

	// z:0 — ghosts, mirroring .rp-bar-cd--ghost: the chroma-dropped element at
	// GHOST_FILL_MIX% ALPHA over whatever is beneath — the scene backdrop since
	// the 2026-10-16 redesign, as on screen. ↻ 2026-10-17 (⚓ Nate spotted it):
	// the export still drew the pre-2026-08-11 ghost — an opaque mix with
	// CHART_BG, inset 3px, outlined top/right/bottom, a .4 label with a halo. No
	// outline, right corners only, and the .5 label with no halo now.
	for (const g of ghosts) {
		const [gr, gg, gb] = hexToRgb(desaturate(g.barColor, GHOST_CHROMA_KEEP));
		ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${GHOST_FILL_MIX / 100})`;
		rr(g.px, g.py, g.pw, g.ph, [0, 1, 1, 0]);
		ctx.fill();
		if (g.pw > 32) {
			ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
			type(ctx, 600, 10);
			ctx.textAlign = 'center';
			ctx.fillText(`${secondsLabel(g.cd)}s`, g.px + g.pw / 2, g.py + g.ph / 2 + 3);
		}
	}

	// z:0 — character buff rows
	for (const draw of buffDraws) draw();

	// z:1 — connectors
	//
	// ↻ 2026-08-11: the corners round FULLY now (⚓ Nate). On screen that is
	// `border-radius: 999px` and CSS's own overlap rule resolves it to
	// min(w, h) — see connectorStyle for the derivation. Canvas has no such
	// rule, so the resolved value is computed here instead: this is the one
	// place the two sides have to agree by hand, and it is why the mirror is
	// worth keeping for a mark this prominent even though SHAPE is otherwise
	// decoupled (see the header).
	//
	// ⚠ arcTo, not quadraticCurveTo. A quadratic with its control point at the
	// corner is the cheap quarter-circle approximation and it undershoots a true
	// arc by ~6% of the radius — invisible at the old 3px cap, and a couple of
	// visible px once the radius can reach tens of px.
	ctx.fillStyle = ACTIVE;
	for (const c of snap.connectors) {
		const cx = ox + c.x;
		// ⚠ Track offsets start BELOW the ruler (`oy + rulerH`): connectorGeom's
		// numbers are relative to the track area, which on screen carries no
		// ruler offset because the ruler is its own strip.
		const yT = oy + snap.rulerH + c.yTop;
		const yB = oy + snap.rulerH + c.yBottom;
		const r = Math.min(c.w, yB - yT);
		ctx.beginPath();
		if (c.downward) {
			ctx.moveTo(cx, yT);
			ctx.lineTo(cx + c.w - r, yT);
			ctx.arcTo(cx + c.w, yT, cx + c.w, yT + r, r);
			ctx.lineTo(cx + c.w, yB);
			ctx.lineTo(cx + r, yB);
			ctx.arcTo(cx, yB, cx, yB - r, r);
		} else {
			ctx.moveTo(cx + r, yT);
			ctx.lineTo(cx + c.w, yT);
			ctx.lineTo(cx + c.w, yB - r);
			ctx.arcTo(cx + c.w, yB, cx + c.w - r, yB, r);
			ctx.lineTo(cx, yB);
			ctx.lineTo(cx, yT + r);
			ctx.arcTo(cx, yT, cx + r, yT, r);
		}
		ctx.closePath();
		ctx.fill();
	}

	// z:2 — solids
	for (const draw of solidDraws) draw();

	// ── Below-timeline lanes ──
	// Team buffs
	{
		const laneTop = oy + snap.rulerH + snap.teamBuffsTop;
		snap.teamBuffRows.forEach((subrow, ri) => {
			const rowTop = laneTop + 2 + ri * snap.buffRowStride;
			const icon = snap.statIconFor(subrow.primaryStat);
			subrow.bars.forEach((bar, bi) => {
				const next = subrow.bars[bi + 1];
				drawLaneBar(
					x(bar.start),
					rowTop,
					barGeomW(bar.start, bar.end - bar.start),
					snap.buffRowH,
					BAR_FILL,
					BAR_LABEL,
					subrow.sourceLabel,
					icon ? images.get(icon) : undefined,
					next ? x(next.start) : undefined,
					stepRects(bar.steps, bar.stepMax)
				);
				drawSeams(bar.seams, rowTop, snap.buffRowH);
			});
		});
	}
	// NB lane (phlogiston fill, matching on-screen)
	if (snap.nbTop !== null) {
		const laneTop = oy + snap.rulerH + snap.nbTop + 2;
		for (const ev of snap.nbBars) {
			const px = x(ev.start);
			const pw = barGeomW(ev.start, ev.cooldown);
			paintNbBar(px, laneTop, pw, snap.buffRowH);
			ctx.fillStyle = '#fff';
			type(ctx, 600, 10, 0.2);
			ctx.textAlign = 'left';
			haloText(
				m.planner_nb(),
				px + 5,
				laneTop + snap.buffRowH / 2 + 3,
				NB_HALO_TIGHT,
				NB_HALO_WIDE
			);
			if (pw > 40) {
				ctx.fillStyle = '#fff';
				type(ctx, 600, 10);
				ctx.textAlign = 'center';
				// A bare number of seconds keeps its unit as written.
				haloText(
					`${secondsLabel(ev.cooldown)}s`,
					px + pw / 2,
					laneTop + snap.buffRowH / 2 + 3,
					NB_HALO_TIGHT,
					NB_HALO_WIDE
				);
			}
		}
	}
	// Moonsign lane
	if (snap.moonsignTop !== null) {
		snap.moonsignRows.forEach((row, ri) => {
			const rowTop = oy + snap.rulerH + snap.moonsignTop! + 2 + ri * snap.buffRowStride;
			// Per-window lunar glyph + label in the buff-bar grammar, clipped to
			// the span the NEXT window doesn't cover — mirrors the on-screen
			// per-window label cap (the old single first-window label bled
			// across seams; retired 2026-07-31). Icon inset and 15px step as in
			// drawLaneBar.
			row.windows.forEach((win, wi) => {
				const wx = x(win.start);
				const ww = barGeomW(win.start, win.duration);
				paintMoonsignBar(wx, rowTop, ww, snap.buffRowH);
				const next = row.windows[wi + 1];
				const visW = next ? Math.min(ww, x(next.start) - wx) : ww;
				if (visW <= 24) return;
				const name = snap.slots[row.slotIdx]?.bench.displayName ?? '';
				ctx!.save();
				ctx!.beginPath();
				ctx!.rect(wx, rowTop, visW - 2, snap.buffRowH);
				ctx!.clip();
				ctx!.fillStyle = '#fff';
				type(ctx!, 500, 10, 0.4);
				ctx!.textAlign = 'left';
				let tx = wx + 5;
				const lunar = lunarIconSrc ? images.get(lunarIconSrc) : undefined;
				if (lunar) {
					// Same two-pass halo the label text gets — canvas shadows apply
					// to drawImage exactly as they do to fillText.
					const iy = rowTop + (snap.buffRowH - 11) / 2;
					ctx!.save();
					ctx!.shadowColor = MOONSIGN_HALO_WIDE;
					ctx!.shadowBlur = 6;
					ctx!.drawImage(lunar, tx, iy, 11, 11);
					ctx!.shadowColor = MOONSIGN_HALO_TIGHT;
					ctx!.shadowBlur = 2;
					ctx!.shadowOffsetY = 1;
					ctx!.drawImage(lunar, tx, iy, 11, 11);
					ctx!.restore();
					tx += 15;
				}
				haloText(
					m.planner_name_ascendant_gleam({ name }),
					tx,
					rowTop + snap.buffRowH / 2 + 3,
					MOONSIGN_HALO_TIGHT,
					MOONSIGN_HALO_WIDE
				);
				ctx!.restore();
			});
		});
	}

	// ── Target aura lane (gauge round L6) ──
	// ⚓ THE SHAPE COMES FROM THE SAME FUNCTIONS THE SCREEN USES. `auraSpanPoints`
	// maps a span into the caller's pixel space and `auraSpanLabels` decides which
	// names survive; here they are walked with `lineTo` instead of joined into an
	// SVG `d`. A mirror that re-derives the shape is not a mirror.
	if (snap.auraHeaderH > 0) {
		// ⚓ The band OPENS the column, above the axis — `chartTop`, not an offset
		// down the lane stack.
		const laneY = chartTop;
		const plotTop = laneY + snap.auraMarkerH + snap.auraTickH + 2;
		const plotBase = plotTop + snap.auraPlotH;
		const yOf = (u: number) =>
			plotBase - (u / snap.auraLane.uMax) * (snap.auraPlotH - snap.auraPlotHead);

		// Reaction markers — pip + family name, in the ruler's neutral ink. ⚠ A
		// reaction is not an element and must not borrow one.
		ctx.fillStyle = CHART_DIM;
		type(ctx, 600, 10, 0.4);
		ctx.textAlign = 'left';
		// ⚓ WHICH LABELS SURVIVE IS DECIDED BY THE SAME FUNCTION THE SCREEN USES,
		// with the canvas supplying its own metrics (2026-08-17). That is the whole
		// point of `auraMarkerLabels` taking a `measure`: a mirror that re-derives
		// the rule is not a mirror. (It was 9px where the screen is 10 until
		// 2026-10-17; the canvas metrics keep it honest either way.)
		const markerShown = auraMarkerLabels(
			snap.auraLane.markers,
			x,
			(text) => ctx!.measureText(text).width,
			8
		);
		for (const marker of snap.auraLane.markers) {
			const mx = x(marker.time);
			// ⛔ No run bracket here either — the screen dropped it because at
			// resting zoom the label is wider than the run it names, so the extent
			// reads as an underline. The count is in `marker.label`.
			ctx.fillRect(mx - 1, laneY + snap.auraMarkerH - 6, 3, 3);
			// ⛔ NO CLIP. The label is drawn in full or not at all — clipping is what
			// produced `Electro-C` on screen, and a canvas clip would reproduce it.
			if (markerShown.has(marker.time)) {
				ctx.fillText(marker.label, mx + 5, laneY + snap.auraMarkerH - 4);
			}
		}

		// ⚓ Application PILLS, each dropping a hairline into the gauge it changed —
		// the grammar shared with the Gauge Explorer (2026-08-17). The
		// --ui-provisional mark is a RING around the pill, not a foot under a
		// stub: it states that the VALUE is a stand-in and must not replace the
		// element color that identifies the mark.
		const tickY = laneY + snap.auraMarkerH;
		const pillCy = tickY + snap.auraTickH - snap.auraPillR;
		for (const tick of snap.auraLane.ticks) {
			const tx = x(tick.time);
			// The hairline first, so the pill and everything in the plot sit over it.
			ctx.strokeStyle = alpha(elementPalette(tick.element).main, 0.22);
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(tx + 0.5, plotTop);
			ctx.lineTo(tx + 0.5, plotTop + snap.auraPlotH);
			ctx.stroke();
			ctx.fillStyle = alpha(elementPalette(tick.element).main, 0.9);
			ctx.beginPath();
			ctx.arc(tx, pillCy, snap.auraPillR, 0, Math.PI * 2);
			ctx.fill();
			if (tick.provisional) {
				ctx.strokeStyle = UI_PROVISIONAL;
				ctx.lineWidth = 1;
				ctx.beginPath();
				ctx.arc(tx, pillCy, snap.auraPillR + 0.5, 0, Math.PI * 2);
				ctx.stroke();
			}
		}

		// The one datum, under everything: whole units below the ceiling.
		ctx.strokeStyle = GRID;
		type(ctx, 600, 8, 0.32);
		ctx.textAlign = 'left';
		for (const u of auraUnitLines(snap.auraLane.uMax)) {
			const gy = Math.round(yOf(u)) + 0.5;
			ctx.beginPath();
			// ⚓ `ox`, i.e. x(0) — the datum belongs to the PLOT, not the page, and
			// starting it at the label column's edge only happens to coincide.
			ctx.moveTo(ox, gy);
			ctx.lineTo(ox + snap.totalWidth, gy);
			ctx.stroke();
			// ⚓ Named in the LABEL COLUMN, on the far side of 0s — the export has the
			// gutter the screen had to borrow from the frame's padding. ⚠ Not a
			// duplicate of the ceiling reading below it: the column says how high the
			// plot goes, these say where each unit is.
			ctx.fillStyle = CHART_DIM;
			ctx.textAlign = 'right';
			ctx.fillText(`${u}U`, ox - 4, gy + 3);
			ctx.textAlign = 'left';
		}

		// Every span walked once: the gradient area, then the line on top of it.
		const walk = (pts: Array<[number, number]>) => {
			ctx!.beginPath();
			pts.forEach(([px, py], i) => (i ? ctx!.lineTo(px, py) : ctx!.moveTo(px, py)));
		};
		for (const series of snap.auraLane.series) {
			const color = AURA_MOD_COLOR[series.mod];
			for (const span of series.spans) {
				const pts = auraSpanPoints(span, x, yOf, snap.auraMinPx);
				if (pts.length === 0) continue;
				// ⚠ The fuel draws as a bare dashed line with NO area — bookkeeping,
				// not an aura on the target.
				if (!series.dash) {
					// ⚓ The fade is anchored to the SPAN'S OWN PEAK, not the plot's
					// ceiling, so a shallow aura is not drawn as the faint tail of a
					// gradient it never reaches. The screen's objectBoundingBox gradient
					// resolves to exactly this.
					const top = pts.reduce((m, [, py]) => Math.min(m, py), plotBase);
					const grad = ctx.createLinearGradient(0, top, 0, plotBase);
					grad.addColorStop(0, alpha(color, 0.34));
					grad.addColorStop(1, alpha(color, 0));
					ctx.fillStyle = grad;
					walk(pts);
					ctx.lineTo(pts[pts.length - 1][0], plotBase);
					ctx.lineTo(pts[0][0], plotBase);
					ctx.closePath();
					ctx.fill();
				}
				ctx.strokeStyle = color;
				ctx.lineWidth = 2;
				ctx.lineJoin = 'round';
				// ⚠ A DASHED path must be BUTT-capped, or every dash grows half its
				// stroke-width at each end and the gaps close up — which is what made
				// the fuel series read as a badly-aliased solid line. Mirrors the
				// screen; see `burningFuel.dash`.
				ctx.lineCap = series.dash ? 'butt' : 'round';
				ctx.setLineDash(series.dash ? series.dash.split(' ').map(Number) : []);
				walk(pts);
				ctx.stroke();
				ctx.setLineDash([]);
			}
		}

		// Series names, where each aura first appears.
		type(ctx, 600, 10, 1);
		ctx.textAlign = 'left';
		for (const entry of auraSpanLabels(
			snap.auraLane.series,
			x,
			yOf,
			snap.auraLabelMinSpan,
			snap.auraLabelMinGap,
			snap.auraLabelMinRow
		)) {
			// .rp-aura-series-name sits at opacity .8 — here, alpha in the paint.
			ctx.fillStyle = AURA_MOD_COLOR[entry.mod];
			ctx.globalAlpha = 0.8;
			ctx.fillText(
				entry.label.toUpperCase(),
				x(entry.span.start) + 4,
				Math.max(plotTop + 7, yOf(entry.span.openingU) - 3)
			);
		}
		ctx.globalAlpha = 1;

		// ── The gadget strip, under the baseline ──
		// ⚓ Below the plot because a core and a Prism are ENTITIES, not gauge —
		// the same reason the screen puts them there. `plotBase + 2` clears the
		// plot's own bottom margin, which the screen spends as a CSS margin and
		// the canvas has to add by hand.
		// ⚓ MARKS FOR EVENTS, AN AREA FOR STATE — mirroring the screen, and a
		// miniature of the plot above it. ⛔ Not a per-life duration mark of any
		// kind: a dendro core's life is a CONSTANT, so drawing eleven identical 6s
		// spans encoded nothing and read as clutter (three cuts proved it).
		let gadgetY = plotBase + 2;
		for (const row of snap.gadgetRows) {
			const rowH = row.capacity > 1 ? snap.gadgetProfileH : snap.gadgetDotR * 2;
			const color = GADGET_COLOR[row.kind];
			// ⚓ THE STAIR HANGS FROM THE TOP, mirroring the screen: the row's
			// baseline is its top edge, where the discs sit, and each live core
			// steps the boundary DOWN.
			// ⚓ FILL ONLY — ⛔ no gradient, ⛔ no outline. That is what lets the core
			// row and the Prism row read as the same object rather than as a chart
			// beside a bar, and it retires an outline that was drawing the baseline
			// and both end walls along with the data.
			const yOf = (n: number) => gadgetY + (Math.min(n, row.capacity) / row.capacity) * rowH;
			if (row.runs.length > 0) {
				ctx.fillStyle = alpha(color, snap.gadgetFillAlpha);
				ctx.beginPath();
				ctx.moveTo(x(row.runs[0].start), gadgetY);
				for (const run of row.runs) {
					ctx.lineTo(x(run.start), yOf(run.count));
					ctx.lineTo(x(run.end), yOf(run.count));
				}
				ctx.lineTo(x(row.runs[row.runs.length - 1].end), gadgetY);
				ctx.closePath();
				ctx.fill();
			}
			// The spawn discs, last — a mark is never behind the state it caused.
			// ⚠ ONE PER SPAWN INSTANT, not per life: a Lunar-Crystallize tops the
			// field up to three at once, and three identical discs at one x is
			// redundant ink for a count the area already carries.
			ctx.fillStyle = color;
			for (const spawn of row.spawns) {
				ctx.beginPath();
				ctx.arc(x(spawn.time), gadgetY + snap.gadgetDotR, snap.gadgetDotR, 0, Math.PI * 2);
				ctx.fill();
			}
			gadgetY += rowH + snap.gadgetRowGap;
		}
	}
	base.drawImage(layer, 0, 0, w, h);

	// ── The bench: the live ribbon, its cards beside their track groups ──
	paintBench(
		base,
		benchX,
		ribbonTop,
		ribbonHead,
		snap.slots.map((s) => s.blockH),
		snap.slots.map((s) => s.bench),
		images,
		resolveRoles()
	);

	// ── The header: the chrome's lockup, the tab's name, the notation ──
	const brandMid = PAD + BRAND_H / 2;
	paintLockup(base, images.get(LOGO_SRC), PAD, PAD, BRAND_SIZE);
	// The title + notation block: centred on the lockup when it fits beside
	// it, otherwise running down from the lockup's top.
	const blockTop = blockH <= BRAND_H ? brandMid - blockH / 2 : PAD;
	if (snap.tabLabel) {
		base.font = `600 ${TITLE_PX}px ${exportFaces.sans}`;
		base.fillStyle = TEXT;
		base.textAlign = 'left';
		base.textBaseline = 'middle';
		base.fillText(snap.tabLabel, ox, blockTop + TITLE_LINE_H / 2, w - PAD - ox);
	}

	// The notation, each token in the color the composer gives it.
	const tintAt = (i: number) => snap.notationTints.find((t) => i >= t.from && i < t.to);
	base.font = `${NOTATION_PX}px ${exportFaces.mono}`;
	base.textAlign = 'left';
	base.textBaseline = 'alphabetic';
	const spaceW = base.measureText(' ').width;
	notationLines.forEach((line, li) => {
		let tx = ox;
		const ty =
			blockTop +
			titleH +
			li * NOTATION_LINE_H +
			NOTATION_PX +
			(NOTATION_LINE_H - NOTATION_PX) / 2 -
			1;
		for (const word of line) {
			// One run per color change inside the word.
			let i = 0;
			while (i < word.text.length) {
				const at = word.start + i;
				const tint = tintAt(at);
				let j = i + 1;
				while (j < word.text.length && tintAt(word.start + j) === tint) j++;
				const run = word.text.slice(i, j);
				base.fillStyle = tint?.element
					? elementPalette(tint.element).main
					: run === '>'
						? MUTED
						: TEXT;
				base.fillText(run, tx, ty);
				tx += base.measureText(run).width;
				i = j;
			}
			tx += spaceW;
		}
	});

	// ── The footer: how long the rotation runs, and how it is timed ──
	const fy = h - PAD - FOOTER_H / 2 + 4;
	base.font = `500 11px ${exportFaces.sans}`;
	base.fillStyle = MUTED;
	base.textBaseline = 'middle';
	base.textAlign = 'left';
	// ⚓ Nate 2026-10-16: the length LEADS the line, at the left — the trailing
	// bars make the right end the part a reader crops off.
	base.fillText(
		m.planner_endframe_s_timingnote({
			seconds: secondsLabel(snap.endFrame),
			note: snap.timingNote
		}),
		ox,
		fy
	);

	return canvasPng(canvas);
}
