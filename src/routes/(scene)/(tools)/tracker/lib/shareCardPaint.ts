// The share card, drawn (docs/design/wish-history-plan.md §9): one canvas that
// is both the dialog's preview and the PNG, so the two can't differ. It stands
// on the timeline export's ground: the night scene with the stars low behind
// the content (`exportScene.ts`), the page's faces (`exportFonts.ts`), and the
// site's lockup (`exportPage.ts`). Figures come from `shareCard.ts`; colors
// are the page's own roles, read as it draws.

import { m } from '$lib/paraglide/messages';
import { exportFaces, prepareExportFonts } from '$lib/utils/exportFonts';
import { loadImage, LOGO_SRC, lockupHeight, lockupWidth, paintLockup } from '$lib/utils/exportPage';
import { paintSceneBackdrop } from '$lib/utils/exportScene';
import { BANNERS } from './wish';
import { MODEL_CHASE } from './readouts';
import { weaponCount, type CardFacts, type CardPart } from './shareCard';

/**
 * 🎛️ The card, in its own px: 1200 wide, exported at 2×. A feed on a phone
 * shows it at about a third, so no text is under 22.
 */
const CARD = {
	w: 1200,
	dpr: 2,
	pad: 56,
	/** Between the header, the luck figures, the Chases, and the last line. */
	gap: 52,
	title: 44,
	brand: 30,
	figure: 96,
	figure2: 46,
	label: 26,
	sub: 22,
	/** A luck track: its bar, and how far the tick reaches past it. */
	bar: 14,
	reach: 8,
	/** Between two luck figures. */
	colGap: 52,
	/** The Chases: the plot's height with its busts, and a column's widest. */
	plot: 340,
	colMax: 92,
	bustMax: 80
};
const SUB_LINE = 30;
const LABEL_LINE = 33;

export type CardText = {
	title: string;
	sub: string;
	/** Formats a count in the page's language. */
	count: (n: number) => string;
};

type Paint = 'guarantee' | 'lost' | 'won' | 'radiance';

/** The roles the card paints with, resolved off the page (any CSS color, its alpha kept). */
function readRoles() {
	const probe = document.createElement('span');
	probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
	document.body.appendChild(probe);
	const read = (role: string) => {
		probe.style.color = `var(${role})`;
		return getComputedStyle(probe).color;
	};
	const roles = {
		text: read('--text'),
		muted: read('--chart-ink'),
		rule: read('--chart-rule'),
		guarantee: read('--wish-guarantee'),
		lost: read('--wish-lost'),
		won: read('--wish-won'),
		radiance: [
			read('--wish-radiance-from'),
			read('--wish-radiance-mid'),
			read('--wish-radiance-to')
		]
	};
	probe.remove();
	return roles;
}

/** Break a line to a width, at its spaces. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
	const lines: string[] = [];
	for (const word of text.split(' ')) {
		const last = lines.at(-1);
		if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width)
			lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word);
	}
	return lines;
}

/**
 * Draw the card. A part left out, or with nothing to say in the period, takes
 * no room: the card's height is what it holds.
 */
export async function paintShareCard(
	facts: CardFacts,
	show: Record<CardPart, boolean>,
	text: CardText,
	/** A character's full bust, by the export's name. */
	bustOf: (name: string) => string | null
): Promise<HTMLCanvasElement> {
	const { luck, record, chases, totals, weapon } = facts;
	const whole = (n: number) => text.count(Math.round(n));

	// ── What the card says ──
	type Stat = {
		figure: string;
		label: string;
		max: number;
		fill: { to: number; paint: Paint }[];
		tick: number;
	};
	const stats: Stat[] = [];
	if (show.pity && luck.pity.fives)
		stats.push({
			figure: whole(luck.pity.average),
			label: m.tr_ov_avg_pity(),
			max: BANNERS.character.hard,
			fill: [{ to: luck.pity.average, paint: 'guarantee' }],
			tick: luck.pity.expected
		});
	if (show.fifty && luck.fifty.rolled)
		stats.push({
			figure: text.count(luck.fifty.won),
			label: m.tr_ov_won_of({ total: luck.fifty.rolled }),
			max: luck.fifty.rolled,
			fill: [
				{ to: luck.fifty.radiance, paint: 'radiance' },
				{ to: luck.fifty.won, paint: 'won' }
			],
			tick: luck.fifty.rolled - luck.fifty.expected
		});
	if (show.chase && record.chases)
		stats.push({
			figure: whole(record.average),
			label: m.tr_record_average(),
			max: Math.max(180, record.average),
			fill: [{ to: record.average, paint: 'guarantee' }],
			tick: MODEL_CHASE
		});
	const withChases = show.chases && chases.length > 0;
	const heading =
		record.chases > chases.length ? m.tr_card_last({ count: chases.length }) : m.tr_view_chases();

	/** The colors that appear on this card, named once. */
	const legend: { paint: Paint; label: string }[] = [];
	const splitFifty = show.fifty && luck.fifty.radiance > 0;
	const ended = (k: string) => withChases && chases.some((c) => c.top.kind === k);
	if (withChases && chases.some((c) => c.lost))
		legend.push({ paint: 'guarantee', label: m.tr_legend_lost() });
	if (ended('won') || (splitFifty && luck.fifty.won > luck.fifty.radiance))
		legend.push({ paint: 'won', label: m.tr_legend_won() });
	if (ended('radiance') || splitFifty)
		legend.push({ paint: 'radiance', label: m.tr_legend_radiance() });

	/** The last line: a figure and its label, or a label alone. */
	const last: { figure: string; label: string }[] = [];
	if (show.wishes && totals)
		last.push({
			figure: text.count(totals.wishes),
			label: m.tr_ov_wishes({ count: totals.wishes })
		});
	if (show.weapon && weapon)
		last.push(
			// Its count gives away roughly how many wishes were made, so it
			// shows only beside them.
			show.wishes
				? { figure: text.count(weapon.count), label: weaponCount(weapon.name, weapon.count) }
				: { figure: '', label: m.tr_card_most({ weapon: weapon.name }) }
		);

	// ── The faces, the images ──
	await prepareExportFonts([
		text.title,
		text.sub,
		heading,
		m.tr_ov_expected(),
		...stats.map((s) => s.label),
		...legend.map((l) => l.label),
		...last.map((l) => l.label)
	]);
	const busts = new Map<string, HTMLImageElement>();
	const [logo] = await Promise.all([
		loadImage(LOGO_SRC),
		...(withChases ? [...new Set(chases.map((c) => c.top.name))] : []).map(async (name) => {
			const src = bustOf(name);
			const img = src && (await loadImage(src));
			if (img) busts.set(name, img);
		})
	]);

	// ── The layout ──
	const { w, pad, gap, dpr } = CARD;
	const inner = w - pad * 2;
	const font = (weight: number, px: number) => `${weight} ${px}px ${exportFaces.sans}`;
	const measure = document.createElement('canvas').getContext('2d');
	if (!measure) throw new Error('canvas 2d context unavailable');
	// Always thirds, so a figure keeps its size and place whatever is left out.
	const colW = (inner - CARD.colGap * 2) / 3;
	measure.font = font(600, CARD.label);
	const labels = stats.map((s) => wrap(measure, s.label, colW));
	const labelLines = Math.max(0, ...labels.map((l) => l.length));

	const headH = CARD.title + 14 + SUB_LINE;
	const figH = CARD.figure * 0.74;
	const trackH = CARD.reach * 2 + CARD.bar + SUB_LINE;
	const statsH = figH + 20 + labelLines * LABEL_LINE + 8 + trackH;
	const legendAlone = legend.length > 0 && !withChases;
	const chasesH = LABEL_LINE + 18 + CARD.plot + SUB_LINE + 4;

	let h = pad + headH;
	const statsY = h + gap;
	if (stats.length) h = statsY + statsH;
	const legendY = h + 22;
	if (legendAlone) h = legendY + SUB_LINE;
	const chasesY = h + gap;
	if (withChases) h = chasesY + chasesH;
	const lastY = h + gap * 0.8;
	if (last.length) h = lastY + CARD.figure2 * 0.8;
	h = Math.round(h + pad);

	// ── The ground ──
	const canvas = document.createElement('canvas');
	canvas.width = w * dpr;
	canvas.height = h * dpr;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('canvas 2d context unavailable');
	const content = { x: pad, y: pad, w: inner, h: h - pad * 2 };
	ctx.drawImage(await paintSceneBackdrop(w, h, dpr, [content]), 0, 0);
	ctx.scale(dpr, dpr);

	const roles = readRoles();
	const paintOf = (p: Paint, x: number, y: number, pw: number, ph: number) => {
		if (p !== 'radiance') return roles[p];
		const g = ctx.createLinearGradient(x, y, x + pw, y + ph);
		roles.radiance.forEach((c, k) => g.addColorStop(k / 2, c));
		return g;
	};
	const block = (p: Paint, x: number, y: number, bw: number, bh: number, r: number) => {
		ctx.fillStyle = paintOf(p, x, y, bw, bh);
		ctx.beginPath();
		ctx.roundRect(x, y, bw, bh, Math.min(r, bh / 2, bw / 2));
		ctx.fill();
	};
	const write = (
		s: string,
		x: number,
		y: number,
		weight: number,
		px: number,
		color: string,
		align: CanvasTextAlign = 'left',
		maxW?: number
	) => {
		ctx.font = font(weight, px);
		ctx.fillStyle = color;
		ctx.textAlign = align;
		ctx.fillText(s, x, y, maxW);
	};
	ctx.textBaseline = 'alphabetic';

	// ── The header ──
	const brandW = lockupWidth(ctx, logo, CARD.brand);
	const titleY = pad + CARD.title * 0.78;
	const titleW = inner - brandW - 40;
	write(text.title, pad, titleY, 700, CARD.title, roles.text, 'left', titleW);
	write(text.sub, pad, pad + CARD.title + 14 + 20, 400, CARD.sub, roles.muted);
	paintLockup(
		ctx,
		logo,
		w - pad - brandW,
		titleY - CARD.title * 0.36 - lockupHeight(CARD.brand) / 2,
		CARD.brand
	);

	// ── Luck ── Each track's bar runs to the exact figure, and its number is whole.
	stats.forEach((s, k) => {
		const x0 = pad + k * (colW + CARD.colGap);
		write(s.figure, x0 - 3, statsY + figH, 700, CARD.figure, roles.text);
		labels[k].forEach((line, j) =>
			write(line, x0, statsY + figH + 20 + 24 + j * LABEL_LINE, 600, CARD.label, roles.text)
		);
		const y = statsY + figH + 20 + labelLines * LABEL_LINE + 8 + CARD.reach;
		const at = (v: number) => Math.max(0, Math.min(1, v / s.max)) * colW;
		ctx.save();
		ctx.globalAlpha = 0.2;
		block('guarantee', x0, y, colW, CARD.bar, CARD.bar / 2);
		ctx.restore();
		ctx.save();
		ctx.beginPath();
		ctx.roundRect(x0, y, at(s.fill.at(-1)!.to), CARD.bar, CARD.bar / 2);
		ctx.clip();
		// The last segment first, each from zero, so no seam shows between two.
		for (const f of [...s.fill].reverse())
			if (f.to > 0) block(f.paint, x0, y, at(f.to), CARD.bar, 0);
		ctx.restore();
		const tx = x0 + at(s.tick);
		ctx.fillStyle = roles.text;
		ctx.fillRect(tx - 1.5, y - CARD.reach, 3, CARD.bar + CARD.reach * 2);
		const n = whole(s.tick);
		ctx.font = font(700, CARD.sub);
		const nW = ctx.measureText(n).width;
		ctx.font = font(400, CARD.sub);
		const word = ` ${m.tr_ov_expected()}`;
		const lw = nW + ctx.measureText(word).width;
		const lx = Math.max(x0, Math.min(x0 + colW - lw, tx - lw / 2));
		const ly = y + CARD.bar + CARD.reach + 23;
		write(n, lx, ly, 700, CARD.sub, roles.text);
		write(word, lx + nW, ly, 400, CARD.sub, roles.muted);
	});

	/** The legend, from a left edge or up to a right one, its text on `y`. */
	const drawLegend = (y: number, right: boolean) => {
		ctx.font = font(400, CARD.sub);
		const widths = legend.map((l) => 16 + 10 + ctx.measureText(l.label).width);
		let x = right ? w - pad - widths.reduce((a, b) => a + b, 0) - 28 * (legend.length - 1) : pad;
		legend.forEach((l, k) => {
			block(l.paint, x, y - 16, 16, 16, 3);
			write(l.label, x + 26, y, 400, CARD.sub, roles.muted);
			x += widths[k] + 28;
		});
	};
	if (legendAlone) drawLegend(legendY + 20, false);

	// ── The Chases ── As the Overview draws them: bust on bar, a loss under it.
	if (withChases) {
		write(heading, pad, chasesY + 24, 600, CARD.label, roles.text);
		drawLegend(chasesY + 23, true);
		const top = chasesY + LABEL_LINE + 18;
		const base = top + CARD.plot;
		const cw = Math.min(CARD.colMax, inner / chases.length);
		const bust = Math.min(cw * 0.9, CARD.bustMax);
		const bw = Math.min(bust - 4, cw - 6);
		const max = Math.max(90, ...chases.map((c) => c.total));
		const y = (v: number) => base - (v / max) * (CARD.plot - bust - 4);
		ctx.fillStyle = roles.rule;
		ctx.fillRect(pad, base, inner, 1);
		chases.forEach((c, k) => {
			const cx = pad + cw * (k + 0.5);
			const barY = y(c.total);
			const lostY = c.lost ? y(c.lost.pity) : base;
			if (c.lost) block('lost', cx - bw / 2, lostY, bw, base - lostY, 0);
			const kind: Paint =
				c.top.kind === 'won' || c.top.kind === 'radiance' ? c.top.kind : 'guarantee';
			block(kind, cx - bw / 2, barY, bw, Math.max(2, lostY - (c.lost ? 3 : 0) - barY), 2);
			const img = busts.get(c.top.name);
			if (img) {
				const s = Math.min(bust / img.naturalWidth, bust / img.naturalHeight);
				const iw = img.naturalWidth * s;
				const ih = img.naturalHeight * s;
				ctx.drawImage(img, cx - iw / 2, barY - 2 - ih, iw, ih);
			}
			write(text.count(c.total), cx, base + 28, 400, CARD.sub, roles.muted, 'center', cw - 2);
		});
	}

	// ── The last line: the wishes made, and the 3★ ──
	last.forEach((l, k) => {
		const y = lastY + CARD.figure2 * 0.74;
		ctx.font = font(700, CARD.figure2);
		const fw = l.figure ? ctx.measureText(l.figure).width + 14 : 0;
		ctx.font = font(600, CARD.label);
		const x = k === 0 ? pad : w - pad - fw - ctx.measureText(l.label).width;
		if (l.figure) write(l.figure, x, y, 700, CARD.figure2, roles.text);
		write(l.label, x + fw, y, 600, CARD.label, roles.text);
	});

	// What a screen reader hears in place of the picture.
	canvas.setAttribute('role', 'img');
	canvas.setAttribute(
		'aria-label',
		[
			text.title,
			text.sub,
			...stats.map((s) => `${s.figure} ${s.label} (${whole(s.tick)} ${m.tr_ov_expected()})`),
			...(withChases
				? [`${heading}: ${chases.map((c) => `${c.top.name} ${c.total}`).join(', ')}`]
				: []),
			...last.map((l) => `${l.figure} ${l.label}`.trim())
		].join('. ')
	);
	return canvas;
}
