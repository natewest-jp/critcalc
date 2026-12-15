<!-- The Timeline (docs/design/wish-history-plan.md §6): a line of pity through
	 every character banner wish. It climbs through a session, drops at each
	 5★, and runs flat while pity is held. Versions and banner periods sit
	 behind it, from the archive; a strip along the floor marks a held
	 guarantee. Spacing is the blend (`marks.ts` TIMELINE): part days, part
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
	import { tick, untrack, type Snippet } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import { formatDay } from '$lib/i18n/dates';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import RingAvatar from './RingAvatar.svelte';
	import FateGradient from './FateGradient.svelte';
	import { AVATAR_R, DOT_R, RING, TIMELINE } from './marks';
	import { characterIdOf } from './portraits';
	import { BANNERS, versionLabel } from './banners';
	import type { CharacterHistory, Five } from './history';
	import type { StepKind } from './wishHistory';
	import HighlightPicker from './HighlightPicker.svelte';
	import { copiesOf, cursorAt, cursorStops, pulledCharacters } from './readouts';

	let {
		history,
		pick = $bindable(null),
		focus,
		onFocus,
		tail
	}: {
		history: CharacterHistory;
		pick?: string | null;
		/** The wish the Tracker is on (-1: the newest). */
		focus: number;
		onFocus: (i: number) => void;
		/** Something quiet at the legend's end (the 3★ tally). */
		tail?: Snippet;
	} = $props();

	const pulled = $derived(pulledCharacters(history));
	const pickStar = $derived(pulled.find((p) => p.name === pick)?.star ?? null);
	/** How far a highlight dims everyone else. 🎛️ */
	const DIM_OTHERS = 0.3;

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// ── Geometry (🎛️ Nate's by eye) ───────────────────────────────────────
	const AXIS_W = 44;
	const PAD = 16;
	/** The version labels, then the banner lane, then the plot. */
	const LANE_Y = 19;
	const LANE_H = 18;
	const TOP = 52;
	const BOTTOM = 26;
	const PLOT_MIN = 180;
	const PLOT_MAX = 640;
	const SOFT_PITY = 74;
	const SCROLLBAR = 14;

	let boxH = $state(0);
	let boxW = $state(0);
	const plotH = $derived(Math.max(PLOT_MIN, Math.min(PLOT_MAX, boxH - TOP - BOTTOM - SCROLLBAR)));
	const Y0 = $derived(TOP + plotH);
	const y = (v: number) => Y0 - (v / 90) * plotH;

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
	/** Where a wish falls. */
	const xi = (i: number) => PAD + total * ((1 - s) * ((i + 0.5) / N) + s * ((T[i] - t0) / span));

	// ── Behind the line: versions and banner phases ─────────────────────────
	const phases = $derived(
		N
			? BANNERS.filter(
					(b) => b.kind === 'character' && b.end >= W[0].time && b.start <= W[N - 1].time
				)
			: []
	);
	const versions = $derived.by(() => {
		const out: { v: string; s: number }[] = [];
		for (const p of phases)
			if (out[out.length - 1]?.v !== p.version) out.push({ v: p.version, s: ms(p.start) });
		return out.map((v, i) => ({ ...v, e: i + 1 < out.length ? out[i + 1].s : tEnd }));
	});
	const fiveTimes = $derived(history.fives.map((f) => ms(f.time)));
	const fit = (text: string, w: number, em = 6.4) => text.length * em + 8 < w;
	/** How far the view is scrolled, so a label can hold to its left edge. */
	let scrollX = $state(0);
	/**
	 * A version's or banner's label: at its span's start, or held at the
	 * view's left edge while the span runs on past it, and never past its end.
	 */
	const pin = (x0: number, x1: number, text: string, em: number, inset: number) =>
		Math.max(x0 + inset, Math.min(scrollX + 8, x1 - text.length * em - inset));

	// ── The line ──────────────────────────────────────────────────────────
	// A wish climbs on a diagonal and time passes on a flat shelf (⚓ Nate's
	// idea 2026-12-14): from one wish to the next, the time between them is
	// level, then the wish itself rises to its pity. A 5★ drops back to 0.
	const path = $derived.by(() => {
		if (!N) return '';
		let d = `M${PAD},${y(0)}`;
		for (let i = 0; i < N; i++) {
			const x = xi(i);
			d += `H${(x - perWish).toFixed(1)}L${x.toFixed(1)},${y(W[i].pity).toFixed(1)}`;
			if (W[i].star === 5) d += `V${y(0)}`;
		}
		return d + `H${(xi(N - 1) + 2).toFixed(1)}`;
	});

	/** Spans where a guarantee was held: from a loss to the 5★ that paid it. */
	const held = $derived.by(() => {
		const out: { a: number; b: number }[] = [];
		const f = history.fives;
		for (let k = 0; k < f.length; k++)
			if (f[k].kind === 'lost') out.push({ a: f[k].i, b: f[k + 1]?.i ?? N - 1 });
		return out;
	});

	// ── Marks: 5★ avatars, and 4★ avatars or dots ────────────────────────
	/** 4★ characters and weapons by default: the cursor stops on both (⚓ Nate 2026-12-14). */
	let fourFilter = $state<'c' | 'all' | 'none'>('all');
	type MarkAt = {
		i: number;
		x: number;
		y: number;
		name: string;
		kind: StepKind | 'four';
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
		const five: MarkAt[] = [];
		for (const f of history.fives as Five[]) {
			const x = xi(f.i);
			const at = y(f.pity);
			// Lift it until it clears every avatar near it, always upward, so
			// it settles above a whole cluster.
			let yy = at;
			const near = five.filter((o) => Math.abs(o.x - x) < need);
			for (let moved = true; moved; ) {
				moved = false;
				for (const o of near)
					if (Math.hypot(o.x - x, o.y - yy) < need - 0.01) {
						yy = o.y - Math.sqrt(Math.max(0, need * need - (o.x - x) ** 2));
						moved = true;
					}
			}
			five.push({
				i: f.i,
				x,
				y: yy,
				name: f.name,
				kind: f.kind,
				r: fiveR,
				dot: false,
				dim: pick !== null && f.name !== pick,
				character: true,
				lead: yy === at ? undefined : at
			});
		}
		// A 4★ is an avatar where its ringed disc clears the last one placed,
		// and a dot where it would overlap.
		let last: { x: number; y: number; r: number } | null = null;
		// A highlighted 4★ is an avatar at every copy, whatever the filter;
		// the other 4★s step down to dots.
		const picked4 = pickStar === 4 ? pick : null;
		for (const w of W) {
			if (w.star !== 4) continue;
			const mine = w.name === picked4 && w.character;
			if (!mine && (fourFilter === 'none' || (fourFilter === 'c' && !w.character))) continue;
			const x = xi(w.i);
			const yy = y(w.pity);
			const r = fourR;
			const clear = (o: { x: number; y: number; r: number }) =>
				Math.hypot(o.x - x, o.y - yy) >= reach(o.r) + reach(r) + 1;
			const room =
				mine ||
				(pick === null &&
					w.character &&
					(!last || clear(last)) &&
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
			if (room) last = { x, y: yy, r };
		}
		// The highlighted copies draw last, over the dots.
		out.sort((a, b) => Number(a.name === picked4) - Number(b.name === picked4));
		return [...out, ...five];
	});

	const avatar = (name: string) => {
		const id = characterIdOf(name);
		return id && hasAvatar(id) ? getAvatar(id, $siteSettings.useNewOutfits, 'circle') : null;
	};

	// ── Month ticks ───────────────────────────────────────────────────────
	const months = $derived.by(() => {
		if (!N) return [];
		const out: { x: number; label: string }[] = [];
		const d0 = new Date(t0);
		let d = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1);
		while (d <= tEnd) {
			const iso = new Date(d).toISOString().slice(0, 10);
			const jan = new Date(d).getUTCMonth() === 0;
			out.push({
				x: xAt(d),
				label: formatDay(iso, jan ? { year: 'numeric' } : { month: 'short' })
			});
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
		{ id: 'c' as const, label: m.tr_fours_characters() },
		{ id: 'all' as const, label: m.tr_fours_all() },
		{ id: 'none' as const, label: m.tr_fours_hidden() }
	]);
</script>

<div class="tv">
	<div class="tv-bar">
		<HighlightPicker {pulled} bind:pick />
		<div class="setup-bar" role="group" aria-label={m.tr_show_fours()}>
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
		<div class="setup-bar tv-zoom" role="group" aria-label={m.planner_zoom()}>
			<button
				class="btn btn--icon"
				aria-label={m.planner_zoom_out()}
				disabled={zoomAt <= fitZoom}
				onclick={() => zoomBy(1 / TIMELINE.step)}><Mark name="zoomOut" size={15} /></button
			>
			<button
				class="btn btn--icon"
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
			{#each [0, 45, SOFT_PITY, 90] as v (v)}
				<text x={AXIS_W - 6} y={y(v) + 4} text-anchor="end">{v}</text>
			{/each}
		</svg>
		<div
			class="tv-scroll"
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

					{#each versions as v, k (v.v + v.s)}
						{@const x0 = Math.max(PAD, xAt(v.s))}
						{@const x1 = Math.min(width - PAD, xAt(v.e))}
						{#if x1 - x0 >= 1}
							{#if k % 2 === 0}<rect class="tv-ver" x={x0} y="0" width={x1 - x0} height={Y0} />{/if}
							{#if fit(versionLabel(v.v), x1 - x0, 6.6)}
								<text class="tv-ver-t" x={pin(x0, x1, versionLabel(v.v), 6.6, 4)} y="13"
									>{versionLabel(v.v)}</text
								>
							{:else if fit(versionLabel(v.v, true), x1 - x0, 6.6)}
								<text class="tv-ver-t" x={pin(x0, x1, versionLabel(v.v, true), 6.6, 4)} y="13"
									>{versionLabel(v.v, true)}</text
								>
							{/if}
						{/if}
					{/each}

					{#each phases as p (p.start)}
						{@const ps = ms(p.start)}
						{@const pe = ms(p.end)}
						{@const x0 = Math.max(PAD, xAt(ps)) + 1}
						{@const x1 = Math.min(width - PAD, xAt(pe)) - 1}
						{#if x1 - x0 >= 1}
							{@const both = p.five.map((n) => n.split(' ')[0]).join(' · ')}
							{@const one = p.five[0].split(' ')[0]}
							<rect
								class="tv-ph"
								class:is-mine={fiveTimes.some((t) => t >= ps && t <= pe)}
								x={x0}
								y={LANE_Y}
								width={x1 - x0}
								height={LANE_H}
								rx="3"
							/>
							{#if fit(both, x1 - x0, 5.6)}
								<text class="tv-ph-t" x={pin(x0, x1, both, 5.6, 5)} y={LANE_Y + 13}>{both}</text>
							{:else if fit(one, x1 - x0, 5.6)}
								<text class="tv-ph-t" x={pin(x0, x1, one, 5.6, 5)} y={LANE_Y + 13}>{one}</text>
							{/if}
						{/if}
					{/each}

					{#each [0, 45, 90] as v (v)}
						<line class="tv-grid" x1={PAD} x2={width - PAD} y1={y(v)} y2={y(v)} />
					{/each}
					<line class="tv-soft" x1={PAD} x2={width - PAD} y1={y(SOFT_PITY)} y2={y(SOFT_PITY)} />

					{#each months as mo (mo.x)}
						<line class="tv-tick" x1={mo.x} x2={mo.x} y1={Y0} y2={Y0 + 4} />
						<text class="tv-tick-t" x={mo.x + 3} y={Y0 + 17}>{mo.label}</text>
					{/each}

					{#each held as h (h.a)}
						<rect
							class="tv-held"
							x={xi(h.a)}
							y={Y0 - 5}
							width={Math.max(2, xi(h.b) - xi(h.a))}
							height="5"
						/>
					{/each}

					<path class="tv-line" d={path} />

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
							<g opacity={k.dim ? DIM_OTHERS : 1}>
								<RingAvatar
									x={k.x}
									y={k.y}
									r={k.r}
									kind={k.kind}
									src={avatar(k.name)}
									name={k.name}
									{gradient}
									gold={pick !== null && k.name === pick}
								/>
							</g>
						{/if}
					{/each}

					<line class="tv-cur" x1={curX} x2={curX} y1={TOP - 4} y2={Y0} />
				</svg>
			</div>
		</div>
	</div>

	<ul class="tv-key">
		<li>
			<svg width="12" height="12" aria-hidden="true"
				><circle cx="6" cy="6" r="4" class="tv-k-lost" /></svg
			>{m.tr_key_lost()}
		</li>
		<li>
			<svg width="12" height="12" aria-hidden="true"
				><circle cx="6" cy="6" r="4" class="tv-k-guarantee" /></svg
			>{m.tr_key_guarantee()}
		</li>
		<li>
			<svg width="12" height="12" aria-hidden="true"
				><circle cx="6" cy="6" r="4" class="tv-k-won" /></svg
			>{m.tr_legend_won()}
		</li>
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
		<li>
			<svg width="18" height="8" aria-hidden="true"
				><rect y="2" width="18" height="5" class="tv-held" /></svg
			>{m.tr_legend_held()}
		</li>
		<li>
			<svg width="10" height="10" aria-hidden="true"
				><circle cx="5" cy="5" r={DOT_R} class="tv-dot" /></svg
			>{m.tr_legend_four()}
		</li>
		{#if tail}<li class="tv-tail">{@render tail()}</li>{/if}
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
	.tv-pick {
		gap: 0.4rem;
	}
	.tv-check {
		display: inline-flex;
		width: 14px;
	}
	.tv-tail {
		margin-left: auto;
	}
	.tv-scroll {
		flex: 1;
		min-width: 0;
		mask-image: linear-gradient(to right, transparent, #000 var(--tv-fade, 12px));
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
	   slab behind it; the scroller fades its first few pixels instead. */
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
	.tv-ver {
		fill: color-mix(in srgb, var(--text) 3%, transparent);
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
	.tv-held {
		fill: var(--wish-won);
		fill-opacity: 0.55;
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
		stroke-opacity: 0.55;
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
