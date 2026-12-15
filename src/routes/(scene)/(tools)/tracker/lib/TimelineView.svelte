<!-- The Timeline (docs/design/wish-history-plan.md §6): a line of pity through
	 every wish on one banner, over a faint glass fill. It climbs through a
	 session, starts again from the floor after each 5★ with no line down
	 (⚓ Nate 2026-12-15, from the Overview's), and runs flat while pity is
	 held. Versions and banner periods sit behind it, from the archive, each
	 period with its featured 5★s' faces. A climb with the guarantee held is
	 filled with a denser glass (on the banners where the export can say so), and each 5★ has its pity over it where
	 there's room. Spacing is the blend (`marks.ts` TIMELINE): part days, part
	 wishes, with days taking more as you zoom in. Wishes climb on diagonals,
	 and time passes on flat shelves. 5★s are ringed avatars at the top of each climb; a 4★ is an avatar
	 where there's room and a dot where there isn't. It opens zoomed in on the
	 newest wishes; the zoom buttons, or Ctrl or ⌘ with the wheel (a pinch on
	 a trackpad), take it out to the whole history, and avatars shrink on the
	 way (`marks.ts` AVATAR_R). Point at it, or use the arrow keys, to move
	 the cursor one wish at a time; the side column reads its session. The
	 cursor and the highlight are the Tracker page's, shared with the
	 Chases. A highlighted character's copies are always avatars; everyone
	 else's fall back to dots (a 4★) or dim (a 5★, which is never hidden). -->
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import { formatDay } from '$lib/i18n/dates';
	import { siteSettings } from '$lib/stores';
	import { scrollFade } from '$lib/actions/scrollFade';
	import { columns } from '$lib/i18n/columns';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import RingAvatar from './RingAvatar.svelte';
	import FateGradient from './FateGradient.svelte';
	import { liftClear } from './lift';
	import { AVATAR_R, AXIS_GAP, axisWidth, DOT_R, LANE_FACE_R, RING, TIMELINE } from './marks';
	import { faceOf, shownName } from './portraits';
	import { BANNERS, versionLabel, type Banner } from './banners';
	import { hasChases, type FiveKind, type HistoryBanner, type WishHistory } from './history';
	import { BANNERS as MODEL } from './wish';
	import BannerPicker from './BannerPicker.svelte';
	import HighlightPicker from './HighlightPicker.svelte';
	import { copiesOf, cursorAt, cursorStops, pulledItems } from './readouts';

	let {
		history,
		banners,
		onBanner,
		pick = $bindable(null),
		focus,
		onFocus
	}: {
		history: WishHistory;
		/** The banners to pick from, and the pick. */
		banners: HistoryBanner[];
		onBanner: (b: HistoryBanner) => void;
		pick?: string | null;
		/** The wish the Tracker is on (-1: the newest). */
		focus: number;
		onFocus: (i: number) => void;
	} = $props();

	const pulled = $derived(pulledItems(history));
	const pickStar = $derived(pulled.find((p) => p.name === pick)?.star ?? null);
	const weapons = $derived(history.banner === 'weapon');
	/** Whether the export can say how each 5★ went. */
	const outcomes = $derived(hasChases(history.banner));
	/** How far a highlight dims everyone else. 🎛️ */
	const DIM_OTHERS = 0.3;
	/** How far the chosen mark's halo reaches past it. 🎛️ */
	const HALO = 4;
	/** The smallest 5★ avatar that still has its pity written over it. 🎛️ */
	const PITY_FROM = 10;

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// ── Geometry (🎛️ Nate's by eye) ───────────────────────────────────────
	/**
	 * Room for a whole ringed avatar, and its halo, at either end. Only the
	 * wishes keep off the edges: the lines and the banner lane run the view's
	 * whole width.
	 */
	const PAD = 24;
	/** The version labels, then the banner lane, then the plot. */
	const LANE_Y = 20;
	const LANE_H = 24;
	/** The standard banner never changes, so it has no lane. */
	const hasLane = $derived(history.banner !== 'standard');
	const TOP = $derived(hasLane ? 62 : 38);
	const BOTTOM = 26;
	const PLOT_MIN = 180;
	const PLOT_MAX = 1000;
	/** The weapon banner's own table; every other banner runs on the character one's. */
	const model = $derived(history.banner === 'weapon' ? MODEL.weapon : MODEL.character);
	const SOFT_PITY = $derived(model.softStart);
	const HARD = $derived(model.hard);
	const HALF = $derived(Math.round(HARD / 2));
	const levels = $derived([0, HALF, SOFT_PITY, HARD]);
	const AXIS_W = $derived(axisWidth(levels));
	const SCROLLBAR = 14;

	let boxH = $state(0);
	let boxW = $state(0);
	const plotH = $derived(Math.max(PLOT_MIN, Math.min(PLOT_MAX, boxH - TOP - BOTTOM - SCROLLBAR)));
	const Y0 = $derived(TOP + plotH);
	const y = (v: number) => Y0 - (v / HARD) * plotH;

	// ── Time and wishes ───────────────────────────────────────────────────
	const W = $derived(history.wishes);
	const N = $derived(W.length);
	const ms = (t: string) => Date.parse(t.replace(' ', 'T') + 'Z');
	/** Each wish's time, parsed once. */
	const T = $derived(W.map((w) => ms(w.time)));
	const t0 = $derived(N ? T[0] : 0);
	const tEnd = $derived(N ? T[N - 1] : 1);
	const span = $derived(Math.max(1, tEnd - t0));
	// ── Zoom: the width each wish gets, on average ─────────────────────────
	let zoom = $state(TIMELINE.pxPerWish);
	/** The farthest out: every wish in the view's width. */
	const fitZoom = $derived(N && boxW ? Math.min(TIMELINE.pxPerWish, (boxW - PAD * 2) / N) : 0);
	const zoomAt = $derived(Math.max(fitZoom, Math.min(TIMELINE.maxPx, zoom)));
	const total = $derived(Math.max(boxW - PAD * 2, N * zoomAt));
	const width = $derived(total + PAD * 2);
	/** A time's wish count: the first wish at or after it. */
	function idx(t: number) {
		let lo = 0;
		let hi = N;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (T[mid] < t) lo = mid + 1;
			else hi = mid;
		}
		return lo;
	}
	/** Days' share of the width at a zoom: wishes zoomed out, time zoomed in. */
	const shareAt = (z: number) => {
		const { out, in: closest } = TIMELINE.share;
		const range = Math.log(TIMELINE.maxPx / Math.max(1e-6, fitZoom));
		const k = range > 0 ? Math.log(z / Math.max(1e-6, fitZoom)) / range : 1;
		return out + (closest - out) * Math.max(0, Math.min(1, k));
	};
	const s = $derived(shareAt(zoomAt));
	/** Where a wish would fall at another zoom, to find one that shows a span. */
	const xiAtZoom = (i: number, z: number) => {
		const tot = Math.max(boxW - PAD * 2, N * z);
		const sh = shareAt(z);
		return PAD + tot * ((1 - sh) * ((i + 0.5) / N) + sh * ((T[i] - t0) / span));
	};
	/** The width a wish adds, apart from the time before it: its diagonal. */
	const perWish = $derived((total * (1 - s)) / Math.max(1, N));
	/** Where a time falls: part days elapsed, part wishes made. */
	const xAt = (t: number) => {
		const c = Math.max(t0, Math.min(tEnd, t));
		return PAD + total * ((1 - s) * (idx(c) / N) + s * ((c - t0) / span));
	};
	/**
	 * Where a period's end falls: one that runs past the history's first wish or
	 * its last runs to the chart's edge.
	 */
	const edgeAt = (t: number) => (t <= t0 ? 0 : t >= tEnd ? width : xAt(t));
	/** Where a wish falls. */
	const xi = (i: number) => PAD + total * ((1 - s) * ((i + 0.5) / N) + s * ((T[i] - t0) / span));

	// ── Behind the line: versions and banner phases ─────────────────────────
	const during = (kind: HistoryBanner) =>
		N
			? BANNERS.filter((b) => b.kind === kind && b.end >= W[0].time && b.start <= W[N - 1].time)
			: [];
	/** This banner's own periods, for the lane. */
	const phases = $derived(during(history.banner));
	/** Versions come from the character banner's, which is never without one. */
	const versionPhases = $derived(during('character'));
	const versions = $derived.by(() => {
		const out: { v: string; s: number }[] = [];
		for (const p of versionPhases)
			if (out[out.length - 1]?.v !== p.version) out.push({ v: p.version, s: ms(p.start) });
		return out.map((v, i) => ({ ...v, e: i + 1 < out.length ? out[i + 1].s : tEnd }));
	});
	const fiveTimes = $derived(history.fives.map((f) => ms(f.time)));
	/** A version label's width, a character at a time. */
	const VER_PX = 6.6;
	const fit = (text: string, w: number) => text.length * VER_PX + 8 < w;
	/** How far the view is scrolled, so a label can hold to its left edge. */
	let scrollX = $state(0);
	/** Where a held label stands from the view's left edge, clear of its fade. */
	const PIN_LEFT = 18;
	/**
	 * Where a label `w` wide starts: at its span's start, or held at the view's
	 * left edge while the span runs on past it, and never past its end.
	 */
	const pin = (x0: number, x1: number, w: number, inset: number) =>
		Math.max(x0 + inset, Math.min(scrollX + PIN_LEFT, x1 - w - inset));
	/** A lane name's size, and its measured width (estimated until it can be). */
	const LANE_FONT = 11;
	let pen: CanvasRenderingContext2D | null = null;
	const textW = (text: string): number => {
		if (typeof document === 'undefined') return columns(text) * 6.4;
		pen ??= document.createElement('canvas').getContext('2d');
		if (!pen) return columns(text) * 6.4;
		pen.font = `${LANE_FONT}px ${getComputedStyle(document.body).fontFamily}`;
		return pen.measureText(text).width;
	};
	/**
	 * A banner period's label: each featured 5★'s face and name, or the faces
	 * alone in less room, or nothing. A Chronicled Wish charts too many to show,
	 * so it has its own name. `w` is its whole width.
	 */
	type LaneLabel = { items: { name: string; text: string; x: number; face: boolean }[]; w: number };
	const laneLabel = (b: Banner, room: number): LaneLabel | null => {
		if (b.kind === 'chronicled') {
			// Cut to its period, down to a few letters.
			const name = b.names[0];
			let text = name;
			while (text.length > 4 && textW(text) + 10 > room)
				text = `${text.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
			const w = textW(text);
			return w + 10 <= room ? { items: [{ name, text, x: 0, face: false }], w } : null;
		}
		const five = b.five;
		const D = LANE_FACE_R * 2;
		for (const names of [true, false]) {
			let w = 0;
			const items = five.map((name, k) => {
				const text = names ? shownName(name) : '';
				if (k) w += names ? 12 : 4;
				const x = w;
				w += D + (text ? 5 + textW(text) : 0);
				return { name, text, x, face: true };
			});
			if (w + 10 <= room) return { items, w };
		}
		return null;
	};

	// ── The line ──────────────────────────────────────────────────────────
	// A wish climbs on a diagonal and time passes on a flat shelf (⚓ Nate's
	// idea 2026-12-14): from one wish to the next, the time between them is
	// level, then the wish itself rises to its pity. The run after a 5★ starts
	// again from the floor. Each run is closed at the floor for its fill, and
	// one that held the guarantee goes in `held`.
	const paths = $derived.by(() => {
		const out = { line: '', open: '', held: '' };
		const floor = y(0);
		let start = 0;
		let run = '';
		let held = false;
		const close = (end: number) => {
			if (!run) return;
			const from = `M${start.toFixed(1)},${floor}`;
			out.line += from + run;
			out[held ? 'held' : 'open'] += `${from}${run}V${floor}Z`;
			run = '';
			start = end;
		};
		let k = 0;
		for (let i = 0; i < N; i++) {
			const x = xi(i);
			run += `H${(x - perWish).toFixed(1)}L${x.toFixed(1)},${y(W[i].pity).toFixed(1)}`;
			if (W[i].star !== 5) continue;
			close(x);
			held = history.fives[k++].kind === 'lost';
		}
		close(0);
		return out;
	});

	// ── Marks: 5★ avatars, and 4★ avatars or dots ────────────────────────
	/** 4★ characters and weapons by default: the cursor stops on both (⚓ Nate 2026-12-14). */
	let fourFilter = $state<'c' | 'all' | 'none'>('all');
	/** A 4★ the filter leaves out. */
	const filtered = (character: boolean) =>
		fourFilter === 'none' || (fourFilter === 'c' && !character);
	type MarkAt = {
		i: number;
		x: number;
		y: number;
		name: string;
		kind: FiveKind | 'four';
		r: number;
		dot: boolean;
		dim: boolean;
		character: boolean;
		/** Where its pull really is, when the avatar was lifted off it to clear another 5★. */
		lead?: number;
	};
	/**
	 * Zoomed out past where it opens, avatars shrink (by the square root of
	 * the zoom, so gently), never below `timelineMin`; a 4★ keeps its size
	 * under a 5★'s.
	 */
	const shrink = $derived(Math.min(1, Math.sqrt(zoomAt / TIMELINE.pxPerWish)));
	const fiveR = $derived(Math.max(AVATAR_R.timelineMin, AVATAR_R.timeline * shrink));
	const fourR = $derived(fiveR * (AVATAR_R.timelineFour / AVATAR_R.timeline));
	const marks = $derived.by(() => {
		const out: MarkAt[] = [];
		const reach = (r: number) => r + RING.gap + (r === fourR ? RING.four : RING.width);
		// A 5★ is always an avatar (⚓ Nate 2026-12-14). Where it would overlap
		// another (back-to-back, or close at a low pity), it is lifted above
		// them, with a line down to where its pull is.
		const need = 2 * reach(fiveR) + 2;
		const at = history.fives.map((f) => ({ x: xi(f.i), y: y(f.pity) }));
		const lifted = liftClear(at, need);
		const five = history.fives.map(
			(f, k): MarkAt => ({
				i: f.i,
				x: at[k].x,
				y: lifted[k],
				name: f.name,
				kind: f.kind,
				r: fiveR,
				dot: false,
				dim: pick !== null && f.name !== pick,
				character: f.character,
				lead: lifted[k] === at[k].y ? undefined : at[k].y
			})
		);
		// A 4★ is an avatar where its ringed disc clears the last one placed,
		// and a dot where it would overlap.
		// Characters take the room first, and weapons what is left, or the other
		// way around on the weapon banner.
		const placed: { x: number; y: number; r: number }[] = [];
		// A highlighted 4★ is an avatar at every copy, whatever the filter;
		// the other 4★s step down to dots.
		const picked4 = pickStar === 4 ? pick : null;
		const first = history.banner !== 'weapon';
		const fours = W.filter((w) => w.star === 4);
		const inTurn = [
			...fours.filter((w) => w.character === first),
			...fours.filter((w) => w.character !== first)
		];
		for (const w of inTurn) {
			const mine = w.name === picked4;
			if (!mine && filtered(w.character)) continue;
			const x = xi(w.i);
			const yy = y(w.pity);
			const r = fourR;
			const clear = (o: { x: number; y: number; r: number }) =>
				Math.hypot(o.x - x, o.y - yy) >= reach(o.r) + reach(r) + 1;
			const room =
				mine ||
				(pick === null &&
					(w.character || !!picture(w.name)) &&
					placed.every(clear) &&
					five.every((f) => Math.abs(f.x - x) > reach(fiveR) * 2 + 2 || clear(f)));
			out.push({
				i: w.i,
				x,
				y: yy,
				name: w.name,
				kind: 'four',
				r,
				dot: !room,
				dim: pick !== null && !mine,
				character: w.character
			});
			if (room) placed.push({ x, y: yy, r });
		}
		// The highlighted copies draw last, over the dots.
		out.sort((a, b) => Number(a.name === picked4) - Number(b.name === picked4));
		return [...out, ...five];
	});
	/** Each 5★'s pity, over its avatar, except where another avatar is in the way. */
	const pities = $derived.by(() => {
		if (fiveR < PITY_FROM) return [];
		const reach = (k: MarkAt) => k.r + RING.gap + RING.width;
		const faces = marks.filter((k) => !k.dot);
		return faces
			.filter((k) => k.kind !== 'four' && !k.dim)
			.map((k) => ({ i: k.i, x: k.x, y: k.y - reach(k) - 5, n: W[k.i].pity }))
			.filter((p) =>
				faces.every(
					(o) =>
						o.i === p.i ||
						Math.abs(o.x - p.x) > reach(o) + 9 ||
						Math.abs(o.y - (p.y - 4)) > reach(o) + 5
				)
			);
	});

	const picture = (name: string) => faceOf(name, $siteSettings.useNewOutfits);

	// ── Month ticks ───────────────────────────────────────────────────────
	/** The least room between two months' labels. */
	const MONTH_ROOM = 34;
	const months = $derived.by(() => {
		if (!N) return [];
		const out: { x: number; label: string }[] = [];
		let named: { x: number; label: string } | undefined;
		const d0 = new Date(t0);
		let d = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1);
		while (d <= tEnd) {
			const iso = new Date(d).toISOString().slice(0, 10);
			const jan = new Date(d).getUTCMonth() === 0;
			const x = xAt(d);
			// A month with no room after the last one named keeps its tick alone; a
			// year takes the room from the month before it.
			const tight = !!named && x - named.x < MONTH_ROOM;
			if (tight && jan) named!.label = '';
			const mo = {
				x,
				label: tight && !jan ? '' : formatDay(iso, jan ? { year: 'numeric' } : { month: 'short' })
			};
			out.push(mo);
			if (mo.label) named = mo;
			const n = new Date(d);
			d = Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1);
		}
		return out;
	});

	// ── The cursor ────────────────────────────────────────────────────────
	// It stops on every 4★ and 5★, weapons too (⚓ Nate 2026-12-14: the 3★s
	// say nothing); the side column reads the wish it rests on. With a
	// highlight, it stops only on that character's copies, the rows the
	// column's feed is filtered to.
	const copyStops = $derived(pick ? copiesOf(history, pick).map((c) => c.i) : []);
	const stops = $derived(copyStops.length ? copyStops : cursorStops(history));
	const wishCur = $derived.by(() => {
		const k = cursorAt(stops, focus < N ? focus : -1);
		return k < 0 ? N - 1 : k;
	});
	const valueText = $derived.by(() => {
		const w = W[wishCur];
		return w ? `${w.name}, ${w.pity}` : '';
	});
	const curX = $derived(N ? xi(wishCur) : 0);
	/** The mark the cursor is on, for its halo. */
	const atMark = $derived(marks.find((k) => k.i === wishCur));
	const atReach = $derived(
		atMark ? HALO + (atMark.dot ? DOT_R : atMark.r + RING.gap + RING.width) : 0
	);
	/** The cursor stops at its mark, and above it, short of a pity written there. */
	const curGap = $derived(pities.some((p) => p.i === wishCur) ? 18 : 0);
	const curTop = $derived(atMark ? Math.min(Y0, atMark.y + atReach) : TOP - 4);

	let scroller = $state<HTMLDivElement>();
	let plot = $state<SVGSVGElement>();
	/** Set when the pointer moved the cursor: it is on screen, so the view stays put. */
	let byPointer = false;
	/**
	 * Hovering scrubs the cursor, and a press chooses; with a highlight only a
	 * press does (⚓ Nate 2026-12-14: a pointer crossing the chart after
	 * choosing someone would otherwise carry the column's feed away). Only a
	 * stop on screen is taken: one just past an edge would scroll the view
	 * under the pointer and set off another.
	 */
	function onPointer(e: PointerEvent) {
		if (e.type === 'pointermove' && pick) return;
		const r = plot?.getBoundingClientRect();
		const sc = scroller;
		if (!r || !sc || !stops.length) return;
		const i = stopAt(e.clientX - r.left);
		const x = xi(i);
		if (x < sc.scrollLeft || x > sc.scrollLeft + sc.clientWidth) return;
		if (i === focus) return;
		byPointer = true;
		onFocus(i);
	}
	/** ←/→ step one 4★ or 5★, with Shift ten; Home and End go to the ends. */
	function onKey(e: KeyboardEvent) {
		if (!stops.length) return;
		const by = e.shiftKey ? 10 : 1;
		const k = stops.indexOf(wishCur);
		const next =
			e.key === 'ArrowRight'
				? k + by
				: e.key === 'ArrowLeft'
					? k - by
					: e.key === 'Home'
						? 0
						: e.key === 'End'
							? stops.length - 1
							: null;
		if (next === null) return;
		e.preventDefault();
		onFocus(stops[Math.max(0, Math.min(stops.length - 1, next))]);
	}
	/** The 4★ or 5★ nearest a point on the plot. */
	function stopAt(px: number) {
		let lo = 0;
		let hi = stops.length - 1;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (xi(stops[mid]) < px) lo = mid + 1;
			else hi = mid;
		}
		return lo > 0 && px - xi(stops[lo - 1]) < xi(stops[lo]) - px ? stops[lo - 1] : stops[lo];
	}
	// Open at the newest wishes, or at the wish the Tracker is on, and bring
	// the cursor back into view when it moves off screen (a chase chosen in
	// the Chases, a wish in the side column). Never on a zoom: the zoom keeps
	// the point under the pointer where it was.
	//
	// A new highlight backs out until every copy fits (or as far as the zoom
	// goes), centers on them, and puts the cursor on the newest; letting it go
	// returns the zoom, the scroll, and the cursor to where they were before
	// it (⚓ Nate 2026-12-14).
	let lastPick: string | null = null;
	/** Where the view was before the first highlight, to return to. */
	let before: { zoom: number; scroll: number; focus: number } | null = null;
	$effect(() => {
		void N;
		const f = focus;
		const p = pick;
		const sc = scroller;
		if (!sc) return;
		const picked = p !== lastPick;
		const pointed = byPointer;
		byPointer = false;
		if (picked && p && lastPick === null)
			before = { zoom: untrack(() => zoomAt), scroll: sc.scrollLeft, focus: f };
		lastPick = p;
		void tick().then(() =>
			requestAnimationFrame(() => {
				if (picked && !p && before) {
					const b = before;
					before = null;
					zoom = b.zoom;
					void tick().then(() => {
						sc.scrollLeft = b.scroll;
						onFocus(b.focus);
					});
					return;
				}
				if (picked && p) {
					const cs = untrack(() => copiesOf(history, p));
					if (cs.length) {
						const last = cs[cs.length - 1].i;
						void backOutTo(cs[0].i, last).then(() => onFocus(last));
						return;
					}
				}
				if (f < 0) {
					sc.scrollLeft = sc.scrollWidth;
					return;
				}
				if (pointed) return;
				const x = untrack(() => curX);
				const view = sc.clientWidth;
				if (x < sc.scrollLeft + 20 || x > sc.scrollLeft + view - 20) sc.scrollLeft = x - view / 2;
			})
		);
	});

	/** The room kept each side of a span the view backs out to. 🎛️ */
	const BACK_OUT_MARGIN = 48;
	/**
	 * Zoom out (never in) until wishes `a` to `b` fit the view, or as far as
	 * it goes, then center on them.
	 */
	async function backOutTo(a: number, b: number) {
		const sc = scroller;
		if (!sc) return;
		const room = sc.clientWidth - BACK_OUT_MARGIN * 2;
		const wide = (z: number) => xiAtZoom(b, z) - xiAtZoom(a, z);
		let z = zoomAt;
		if (wide(z) > room) {
			let lo = fitZoom;
			let hi = z;
			for (let k = 0; k < 30; k++) {
				const mid = Math.sqrt(lo * hi);
				if (wide(mid) <= room) lo = mid;
				else hi = mid;
			}
			z = lo;
		}
		zoom = z;
		await tick();
		sc.scrollLeft = (xi(a) + xi(b)) / 2 - sc.clientWidth / 2;
	}

	/** Zoom by a factor, keeping the point at `ax` (px into the view) where it is. */
	async function zoomBy(factor: number, ax?: number) {
		const sc = scroller;
		if (!sc) return;
		const from = zoomAt;
		const to = Math.max(fitZoom, Math.min(TIMELINE.maxPx, from * factor));
		if (to === from) return;
		const at = ax ?? sc.clientWidth / 2;
		// Hold the wish under the point in place: the share moves with the
		// zoom, so a plain proportion of the width would drift.
		const px = sc.scrollLeft + at;
		const i = wishAt(px);
		const off = px - xi(i);
		zoom = to;
		await tick();
		sc.scrollLeft = xi(i) + off * (to / from) - at;
	}
	/** The wish nearest a point on the plot (x rises with the wish). */
	function wishAt(px: number) {
		let lo = 0;
		let hi = N - 1;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (xi(mid) < px) lo = mid + 1;
			else hi = mid;
		}
		return lo > 0 && px - xi(lo - 1) < xi(lo) - px ? lo - 1 : lo;
	}
	/** Ctrl or ⌘ with the wheel zooms; a trackpad's pinch arrives as this too. */
	function onWheel(e: WheelEvent) {
		if (!e.ctrlKey && !e.metaKey) return;
		e.preventDefault();
		const r = scroller?.getBoundingClientRect();
		void zoomBy(Math.exp(-e.deltaY * 0.01), r ? e.clientX - r.left : undefined);
	}

	const FILTERS = $derived([
		// The weapon banner's 4★s are nearly all weapons, so there's nothing to keep.
		...(history.banner === 'weapon' ? [] : [{ id: 'c' as const, label: m.tr_fours_characters() }]),
		{ id: 'all' as const, label: m.tr_fours_all() },
		{ id: 'none' as const, label: m.tr_fours_hidden() }
	]);
</script>

<div class="tv">
	<div class="tv-bar">
		<div class="setup-bar">
			<BannerPicker {banners} banner={history.banner} onPick={onBanner} />
			<HighlightPicker {pulled} bind:pick />
			<BandMenu
				align="start"
				ariaLabel="{m.tr_show_fours()}: {FILTERS.find((f) => f.id === fourFilter)?.label}"
			>
				{#snippet face()}
					<span class="setup-key">{m.tr_show_fours()}</span>
					<span class="setup-val">{FILTERS.find((f) => f.id === fourFilter)?.label}</span>
				{/snippet}
				{#snippet items(close)}
					{#each FILTERS as f (f.id)}
						<button
							class="band-menu-item tv-pick"
							role="menuitemradio"
							aria-checked={fourFilter === f.id}
							onclick={() => {
								fourFilter = f.id;
								close();
							}}
							><span class="tv-check"
								>{#if fourFilter === f.id}<Mark name="check" size={13} />{/if}</span
							>{f.label}</button
						>
					{/each}
				{/snippet}
			</BandMenu>
		</div>
		<div class="tv-zoom" role="group" aria-label={m.planner_zoom()}>
			<button
				class="btn btn--icon btn--glass ctx-glass"
				aria-label={m.planner_zoom_out()}
				disabled={zoomAt <= fitZoom}
				onclick={() => zoomBy(1 / TIMELINE.step)}><Mark name="zoomOut" size={15} /></button
			>
			<button
				class="btn btn--icon btn--glass ctx-glass"
				aria-label={m.planner_zoom_in()}
				disabled={zoomAt >= TIMELINE.maxPx}
				onclick={() => zoomBy(TIMELINE.step)}><Mark name="zoomIn" size={15} /></button
			>
		</div>
	</div>

	<!-- Measured, then drawn to fit: `contain: size` with a floor, so a redraw
	     never ratchets the row taller (.claude/rules/visualizers.md). -->
	<div class="tv-frame">
		<svg class="tv-axis" width={AXIS_W} height={Y0 + BOTTOM} aria-hidden="true">
			{#each levels as v (v)}
				<text x={AXIS_W - AXIS_GAP} y={y(v) + 4} text-anchor="end">{v}</text>
			{/each}
		</svg>
		<div
			class="tv-scroll scroll-fade-x"
			use:scrollFade={{ axis: 'x' }}
			bind:this={scroller}
			bind:clientHeight={boxH}
			bind:clientWidth={boxW}
			onwheel={onWheel}
			onscroll={(e) => (scrollX = e.currentTarget.scrollLeft)}
		>
			<div class="tv-row">
				<svg
					bind:this={plot}
					class="tv-plot"
					{width}
					height={Y0 + BOTTOM}
					tabindex="0"
					role="slider"
					aria-label={m.tr_timeline_aria()}
					aria-valuemin={1}
					aria-valuemax={N}
					aria-valuenow={wishCur + 1}
					aria-valuetext={valueText}
					onpointermove={onPointer}
					onpointerdown={onPointer}
					onkeydown={onKey}
				>
					<defs><FateGradient id={gradient} /></defs>

					{#each versions as v (v.v + v.s)}
						{@const x0 = edgeAt(v.s)}
						{@const x1 = edgeAt(v.e)}
						{#if x1 - x0 >= 1}
							{#if fit(versionLabel(v.v), x1 - x0)}
								<text class="tv-ver-t" x={pin(x0, x1, versionLabel(v.v).length * VER_PX, 4)} y="13"
									>{versionLabel(v.v)}</text
								>
							{:else if fit(versionLabel(v.v, true), x1 - x0)}
								<text
									class="tv-ver-t"
									x={pin(x0, x1, versionLabel(v.v, true).length * VER_PX, 4)}
									y="13">{versionLabel(v.v, true)}</text
								>
							{/if}
						{/if}
					{/each}

					{#each phases as p (p.start)}
						{@const ps = ms(p.start)}
						{@const pe = ms(p.end)}
						{@const x0 = edgeAt(ps) + (ps > t0 ? 1 : 0)}
						{@const x1 = edgeAt(pe) - (pe < tEnd ? 1 : 0)}
						{#if x1 - x0 >= 1}
							{@const label = laneLabel(p, x1 - x0)}
							<rect
								class="tv-ph"
								class:is-mine={fiveTimes.some((t) => t >= ps && t <= pe)}
								x={x0}
								y={LANE_Y}
								width={x1 - x0}
								height={LANE_H}
								rx="3"
							/>
							{#if label}
								{@const lx = pin(x0, x1, label.w, 5)}
								{#each label.items as it (it.name)}
									{@const pic = it.face ? picture(it.name) : null}
									{#if it.face}<RingAvatar
											x={lx + it.x + LANE_FACE_R}
											y={LANE_Y + LANE_H / 2}
											r={LANE_FACE_R}
											kind={null}
											src={pic?.src ?? null}
											weapon={pic?.weapon}
											name={shownName(it.name)}
											{gradient}
										/>{/if}
									{#if it.text}<text
											class="tv-ph-t"
											x={lx + it.x + (it.face ? LANE_FACE_R * 2 + 5 : 0)}
											y={LANE_Y + LANE_H / 2 + 4}>{it.text}</text
										>{/if}
								{/each}
							{/if}
						{/if}
					{/each}

					{#each [0, HALF, HARD] as v (v)}
						<line class="tv-grid" x1="0" x2={width} y1={y(v)} y2={y(v)} />
					{/each}
					<line class="tv-soft" x1="0" x2={width} y1={y(SOFT_PITY)} y2={y(SOFT_PITY)} />

					{#each months as mo (mo.x)}
						<line class="tv-tick" x1={mo.x} x2={mo.x} y1={Y0} y2={Y0 + 4} />
						<text class="tv-tick-t" x={mo.x + 3} y={Y0 + 17}>{mo.label}</text>
					{/each}

					<path class="tv-climb" d={paths.open} />
					<path class="tv-climb is-held" d={paths.held} />
					<path class="tv-line" d={paths.line} />

					<!-- The cursor, under the avatars, and a halo behind the one it's on. -->
					<line class="tv-cur" x1={curX} x2={curX} y1={curTop} y2={Y0} />
					{#if atMark}<line
							class="tv-cur"
							x1={curX}
							x2={curX}
							y1={TOP - 4}
							y2={Math.max(TOP - 4, atMark.y - atReach - curGap)}
						/>{/if}
					{#if atMark}
						<circle class="tv-halo" cx={atMark.x} cy={atMark.y} r={atReach} />
					{/if}

					<!-- A lifted 5★'s line to its pull, under every avatar. -->
					{#each marks as k (k.i)}
						{#if k.lead !== undefined}
							<line class="tv-lead" x1={k.x} x2={k.x} y1={k.y} y2={k.lead} />
							<circle class="tv-lead-at" cx={k.x} cy={k.lead} r="2.2" />
						{/if}
					{/each}
					{#each marks as k (k.i)}
						{#if k.dot}
							<circle
								class="tv-dot"
								class:is-weapon={!k.character}
								cx={k.x}
								cy={k.y}
								r={DOT_R}
								fill-opacity={k.dim ? DIM_OTHERS : 1}
							/>
						{:else}
							{@const pic = picture(k.name)}
							<g opacity={k.dim ? DIM_OTHERS : 1}>
								<RingAvatar
									x={k.x}
									y={k.y}
									r={k.r}
									kind={k.kind}
									src={pic?.src ?? null}
									weapon={pic?.weapon}
									name={k.name}
									{gradient}
									gold={pick !== null && k.name === pick}
								/>
							</g>
						{/if}
					{/each}

					{#each pities as p (p.i)}
						<text class="tv-pity" x={p.x} y={p.y} text-anchor="middle">{p.n}</text>
					{/each}
				</svg>
			</div>
		</div>
	</div>

	<ul class="tv-key">
		{#if outcomes}
			<li>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="4" class="tv-k-lost" /></svg
				>{weapons ? m.tr_key_lost_weapon() : m.tr_key_lost()}
			</li>
			<li>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="4" class="tv-k-guarantee" /></svg
				>{m.tr_key_guarantee()}
			</li>
			<li>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="4" class="tv-k-won" /></svg
				>{weapons ? m.tr_legend_featured() : m.tr_legend_won()}
			</li>
			{#if !weapons}
				<li>
					<svg width="12" height="12" aria-hidden="true"
						><defs><FateGradient id="{gradient}-key" /></defs><circle
							cx="6"
							cy="6"
							r="4"
							fill="none"
							stroke="url(#{gradient}-key)"
							stroke-width="2"
						/></svg
					>{m.tr_legend_radiance()}
				</li>
			{/if}
			<li>
				<svg width="16" height="12" aria-hidden="true"
					><path d="M0,11L16,1V11Z" class="tv-climb is-held" /><path
						d="M0,11L16,1"
						class="tv-line"
					/></svg
				>{m.tr_legend_held()}
			</li>
		{:else}
			<li>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="4" class="tv-k-guarantee" /></svg
				>{m.tr_five_star()}
			</li>
		{/if}
		<li>
			<svg width="10" height="10" aria-hidden="true"
				><circle cx="5" cy="5" r={DOT_R} class="tv-dot" /></svg
			>{m.tr_legend_four()}
		</li>
	</ul>
</div>

<style>
	.tv {
		display: flex;
		flex-direction: column;
		gap: var(--inst-gap-in);
		min-height: 0;
		height: 100%;
	}
	.tv-bar {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	/* Buttons, not settings, so they stand off the bar, at its height. */
	.tv-zoom {
		display: flex;
		gap: 4px;
	}
	.tv-zoom > .btn {
		aspect-ratio: 1;
	}
	.tv-pick {
		gap: 0.4rem;
	}
	.tv-check {
		display: inline-flex;
		width: 14px;
	}
	.tv-scroll {
		flex: 1;
		min-width: 0;
		--scroll-fade: 24px;
		contain: size;
		min-height: var(--tv-floor, 340px);
		overflow-x: auto;
		overflow-y: hidden;
		overscroll-behavior-x: contain;
	}
	.tv-row {
		display: flex;
		width: max-content;
	}
	/* The axis stands beside the scroller, not over it, so nothing paints a
	   slab behind it; the scroller fades at an edge with more past it. */
	.tv-frame {
		display: flex;
		flex: 1;
		min-height: 0;
	}
	.tv-axis {
		flex: none;
	}
	.tv-axis text,
	.tv-tick-t {
		fill: var(--chart-dim);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.tv-plot {
		flex: none;
		touch-action: pan-x;
		cursor: crosshair;
	}
	.tv-plot:focus {
		outline: none;
	}
	.tv-plot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.tv-ver-t {
		fill: var(--text);
		font-size: 12px;
		font-weight: var(--fw-semibold);
	}
	.tv-ph {
		fill: color-mix(in srgb, var(--text) 7%, transparent);
	}
	.tv-ph.is-mine {
		fill: color-mix(in srgb, var(--text) 12%, transparent);
	}
	.tv-ph-t {
		fill: var(--chart-ink);
		font-size: 11px;
	}
	.tv-grid {
		stroke: var(--chart-grid);
	}
	.tv-soft {
		stroke: var(--chart-grid);
		stroke-dasharray: 3 4;
	}
	.tv-tick {
		stroke: var(--chart-dim);
	}
	/* 🎛️ The glass under a climb, and under one with the guarantee held. */
	.tv-climb {
		fill: color-mix(in srgb, var(--wish-guarantee) 14%, transparent);
	}
	.tv-climb.is-held {
		fill: color-mix(in srgb, var(--wish-guarantee) 34%, transparent);
	}
	.tv-halo {
		fill: color-mix(in srgb, var(--text) 22%, transparent);
		pointer-events: none;
	}
	.tv-pity {
		fill: var(--text);
		font-size: 12px;
		font-weight: var(--fw-semibold);
		font-variant-numeric: tabular-nums;
		pointer-events: none;
	}
	.tv-line {
		fill: none;
		stroke: var(--wish-guarantee);
		stroke-width: 1.5;
		stroke-linejoin: round;
	}
	.tv-lead {
		stroke: var(--wish-guarantee);
	}
	.tv-lead-at {
		fill: var(--wish-guarantee);
	}
	.tv-dot {
		fill: var(--wish-four);
	}
	.tv-dot.is-weapon {
		fill: color-mix(in srgb, var(--wish-four) 55%, var(--frame-bg));
	}
	.tv-cur {
		stroke: var(--text);
		stroke-opacity: 0.4;
		pointer-events: none;
	}
	.tv-key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.tv-key li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.tv-k-lost {
		fill: none;
		stroke: var(--wish-lost);
		stroke-width: 2;
	}
	.tv-k-guarantee {
		fill: none;
		stroke: var(--wish-guarantee);
		stroke-width: 2;
	}
	.tv-k-won {
		fill: none;
		stroke: var(--wish-won);
		stroke-width: 2;
	}
</style>
