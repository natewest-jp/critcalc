<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import {
		BANNERS,
		cdfAt,
		cdfStats,
		clampPity,
		COUNTER_FULL,
		COUNTERS,
		likeliest,
		sumCdf,
		walkCopies,
		worstCasePulls,
		type BannerDef,
		type BannerId,
		type CounterReading,
		type CounterSpread,
		type Outcome,
		type RadianceCounter
	} from './wish';
	import FateGradient from './FateGradient.svelte';
	import type { Standing } from './readouts';
	import { counterNote } from './counterText';
	import type { HistoryOdds } from './history';
	import { formatChance } from '../../visualizers/lib/chance';
	import Mark from '$lib/components/Mark.svelte';
	import { columns } from '$lib/i18n/columns';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import InstrumentSlider from '../../visualizers/lib/kit/InstrumentSlider.svelte';
	import Msg from '$lib/components/Msg.svelte';
	import { m } from '$lib/paraglide/messages';

	let {
		fromHistory = null,
		follow = $bindable(false),
		onImport,
		tabs,
		side = null
	}: {
		/** What the profile's wish history says now, or null with no history. */
		fromHistory?: HistoryOdds | null;
		/**
		 * Read pity, the guarantee, and the counter from the history, and keep
		 * them in step with it (⚓ Nate 2026-12-14). Editing any of them stops
		 * it, so the odds can show any situation; turning it back on returns
		 * to the history's.
		 */
		follow?: boolean;
		/** Import an export into the profile's history: a file dropped, or none to choose one. */
		onImport?: (file?: File) => void;
		/** Whose numbers these are: the tabs at the control row's end. */
		tabs?: Snippet;
		/** The sidebar those tabs head, beside the chart; null while it is closed. */
		side?: Snippet | null;
	} = $props();

	/** The most pulls the instrument takes, typed or shared. */
	const MAX_PULLS = 2000;

	// ── What you're pulling for ──────────────────────────────────────────────
	// `pair` is a 5★ character AND their weapon: two banners, two pities, and
	// the total is the sum of the pulls each goal takes on its own.
	type Target = 'character' | 'fourStar' | 'weapon' | 'pair';
	const TARGETS: { id: Target; label: string }[] = [
		{ id: 'character', label: m.vz_wish_featured_5() },
		{ id: 'fourStar', label: m.vz_wish_featured_4() },
		{ id: 'weapon', label: m.vz_wish_charted_weapon() },
		{ id: 'pair', label: m.vz_wish_5_and_weapon() }
	];

	/**
	 * One banner's state. `have`/`goal` count COPIES: 0 = not owned, 1 = C0 (or
	 * R1). `counter` is Capturing Radiance's (character banner only); null is
	 * "Don't know", which takes every 50/50 as the official 55%. `spread` is
	 * there when a history or the player's line of 5★s left the counter open between values:
	 * the odds take the whole of it, and `counter` is its likeliest.
	 */
	type BannerState = {
		pity: number;
		guaranteed: boolean;
		have: number;
		goal: number;
		counter: RadianceCounter | null;
		spread: CounterSpread | null;
	};
	const fresh = (): BannerState => ({
		pity: 0,
		guaranteed: false,
		have: 0,
		goal: 1,
		counter: null,
		spread: null
	});
	/** The counter as the model takes it. */
	const reading = (s: BannerState): CounterReading | null => s.spread ?? s.counter;

	const DEFAULT_PULLS = 90;
	let target = $state<Target>('character');
	let pulls = $state(DEFAULT_PULLS);
	const states = $state<Record<BannerId, BannerState>>({
		character: fresh(),
		fourStar: fresh(),
		weapon: fresh()
	});

	/** C6 is the 7th copy; R5 the 5th. */
	const maxCopies = (id: BannerId) => (id === 'weapon' ? 5 : 7);
	// R1–R5 reads the same in every locale; C0–C6 is 0命–6命 in Chinese.
	const levelName = (id: BannerId, copies: number) =>
		id === 'weapon' ? `R${copies}` : m.con_c_n({ n: copies - 1 });
	const haveName = (id: BannerId, copies: number) =>
		copies === 0 ? m.vz_wish_not_owned() : levelName(id, copies);

	function setHave(id: BannerId, copies: number) {
		const s = states[id];
		s.have = copies;
		if (s.goal <= copies) s.goal = copies + 1;
	}

	const blocks = $derived<BannerId[]>(target === 'pair' ? ['character', 'weapon'] : [target]);

	// ── The curves: one per level up to the goal, or (pair) each goal + both ─
	/** `worst`: the most pulls this level can take (null: uncapped), so a chance past it reads as certain. */
	type Curve = {
		label: string;
		cdf: number[];
		primary: boolean;
		worst: number | null;
		/** The goal's chance on each pull, split by how its last copy came. */
		last?: Record<Outcome, number[]>;
	};

	function levelCurves(id: BannerId): Curve[] {
		const s = states[id];
		const banner = BANNERS[id];
		const need = s.goal - s.have;
		const { cdfs, last } = walkCopies(banner, need, s.pity, s.guaranteed, reading(s));
		return Array.from({ length: need }, (_, i) => ({
			label: levelName(id, s.have + i + 1),
			cdf: cdfs[i + 1],
			primary: i + 1 === need,
			last: i + 1 === need ? last : undefined,
			worst: worstCasePulls(banner, i + 1, s.pity, s.guaranteed, reading(s))
		}));
	}

	const curves = $derived.by<Curve[]>(() => {
		if (target !== 'pair') return levelCurves(target);
		const c = levelCurves('character').at(-1)!;
		const w = levelCurves('weapon').at(-1)!;
		return [
			{ ...c, primary: false, last: undefined },
			{ ...w, primary: false, last: undefined },
			{
				label: `${c.label}${w.label}`,
				cdf: sumCdf(c.cdf, w.cdf),
				primary: true,
				// two banners pulled one after the other: their worst cases add
				worst: c.worst === null || w.worst === null ? null : c.worst + w.worst
			}
		];
	});
	const goal = $derived(curves.find((c) => c.primary)!);
	/** P(done within n pulls); certain once n reaches the level's worst case. */
	const chanceAt = (c: Curve, n: number) =>
		c.worst !== null && n >= c.worst ? 1 : cdfAt(c.cdf, n);
	const rows = $derived(
		curves.map((c) => ({ ...c, stats: cdfStats(c.cdf), chance: chanceAt(c, pulls) }))
	);
	const goalRow = $derived(rows.find((r) => r.primary)!);

	// ── Following the wish history ───────────────────────────────────────────
	// The profile's history (the page reads it) sets the character banner's
	// pity, guarantee, and counter, and the weapon banner's pity, while
	// `follow` is on, and again whenever the history changes.
	$effect(() => {
		const h = fromHistory;
		if (!follow || !h) return;
		untrack(() => {
			const c = states.character;
			c.pity = clampPity(BANNERS.character, h.pity);
			c.guaranteed = h.guaranteed;
			c.counter = h.counter;
			c.spread = h.spread;
			if (h.weaponPity !== null) states.weapon.pity = clampPity(BANNERS.weapon, h.weaponPity);
		});
	});
	/**
	 * The player's own numbers, kept while the history's are on the chart, so
	 * going back and forth loses neither (⚓ Nate 2026-12-31). Null when there is
	 * nothing of their own yet: their side then starts from the history's.
	 */
	type Own = Standing & { weaponPity: number };
	let own = $state<Own | null>(null);
	const following = $derived(follow && !!fromHistory);

	/** Turn the chart to the wish history's numbers, or back to the player's own. */
	export function followHistory(on: boolean) {
		if (on === follow) return;
		const c = states.character;
		if (on) {
			const h = fromHistory;
			const mine: Own = {
				pity: c.pity,
				guaranteed: c.guaranteed,
				counter: c.counter,
				spread: $state.snapshot(c.spread) as CounterSpread | null,
				weaponPity: states.weapon.pity
			};
			const untouched = !mine.pity && !mine.guaranteed && mine.counter === null && !mine.weaponPity;
			// A copy of the history's isn't the player's own, and would only go stale.
			const copied =
				!!h &&
				mine.pity === clampPity(BANNERS.character, h.pity) &&
				mine.guaranteed === h.guaranteed &&
				mine.counter === h.counter &&
				JSON.stringify(mine.spread) === JSON.stringify(h.spread) &&
				(h.weaponPity === null || mine.weaponPity === clampPity(BANNERS.weapon, h.weaponPity));
			own = untouched || copied ? null : mine;
		} else if (own) {
			c.pity = own.pity;
			c.guaranteed = own.guaranteed;
			c.counter = own.counter;
			c.spread = own.spread;
			states.weapon.pity = own.weaponPity;
			own = null;
		}
		follow = on;
	}
	/** The player's own counter, on the chart or not. */
	export function ownCounter(): Pick<Standing, 'counter' | 'spread'> {
		return following && own ? own : states.character;
	}

	/** A hand on a setting the history sets makes the numbers the player's own,
	 *  from the history's with that one change. */
	function edited(id: BannerId, what: 'pity' | 'guaranteed') {
		if (id === 'character' || (id === 'weapon' && what === 'pity')) {
			follow = false;
			own = null;
		}
	}

	// Dropping an export on the character banner's bar imports it.
	let dropping = $state(false);
	function onDragOver(e: DragEvent) {
		if (!e.dataTransfer?.types.includes('Files')) return;
		e.preventDefault();
		e.dataTransfer.dropEffect = 'copy';
		dropping = true;
	}
	function onDragLeave(e: DragEvent) {
		if (!(e.currentTarget as Node).contains(e.relatedTarget as Node | null)) dropping = false;
	}
	function onDrop(e: DragEvent) {
		if (!e.dataTransfer?.types.includes('Files')) return;
		e.preventDefault();
		dropping = false;
		onImport?.(e.dataTransfer.files[0]);
	}

	// The axis runs to where the goal is 99.9% done, in whole tens — the 4★
	// chain never strictly ends, and the slider's ceiling follows it — or to
	// the goal's worst case where it has one, so "at most" is on the axis.
	const domain = $derived.by(() => {
		let n = goal.cdf.findIndex((p) => p >= 0.999);
		if (n < 0) n = goal.cdf.length - 1;
		if (goal.worst !== null) n = Math.max(n, goal.worst);
		return Math.max(10, Math.ceil(n / 10) * 10);
	});
	const shownPulls = $derived(Math.min(pulls, domain));

	// Soft pity, only where it reads: the very next 5★ copy on one banner.
	const softAt = $derived.by(() => {
		if (target === 'pair' || target === 'fourStar' || curves.length !== 1) return 0;
		const b = BANNERS[target];
		return b.softStart - clampPity(b, states[target].pity);
	});

	// ── Geometry ─────────────────────────────────────────────────────────────
	// Top to bottom: the main plot (the chance by each pull), the companion
	// strip on the same x axis (the chance on each pull), then the axis's
	// numbers. The handle (Pulls saved) sits under the SVG, its track lined up
	// with the plot's x range.
	let graphW = $state(720);
	let graphH = $state(0);
	/**
	 * 🎛️ THE CHART'S SIDE EDGES (Nate 2026-11-03: its text stuck out past the
	 * plot). The left margin is what the y axis's numbers need ("100%"), so
	 * the widest starts on the stage's edge, under the headline; the right
	 * keeps half the last x label. Every other word on the chart starts at the
	 * plot's left edge (PADL), never in the margin.
	 */
	const PADL = 34;
	const PADR = 12;
	const TOP = 16;
	/** The plot's height at its least — the chart grows from here into the tile. */
	const PLOT_MIN = 230;
	/** 🎛️ The companion strip's height (design §7: at most one, on the main x axis). */
	const COMP_H = 72;
	/** 🎛️ Between the plot and the strip; the strip's label sits in it. */
	const COMP_GAP = 24;
	/** The axis's numbers and its name, under the strip. */
	const AXIS_H = 30;
	const CHROME_H = TOP + COMP_GAP + COMP_H + AXIS_H;
	const plotH = $derived(Math.max(PLOT_MIN, graphH - CHROME_H));
	const plotY1 = $derived(TOP + plotH);
	const compY0 = $derived(plotY1 + COMP_GAP);
	const compY1 = $derived(compY0 + COMP_H);
	const H = $derived(compY1 + AXIS_H);
	/** Half the slider thumb's 15px (app.css `.slider`): the handle's track runs
	 *  this far past each end of the axis, so the thumb's centre lands on the
	 *  marker line at every value. */
	const THUMB_R = 7.5;
	/** Axis labels stay at least this far apart (as in the ICD Timeline). */
	const MIN_TICK_PX = 44;
	const TICK_STEPS = [5, 10, 20, 25, 50, 100, 200, 250, 500];

	const plotW = $derived(Math.max(1, graphW - PADL - PADR));
	const xOf = $derived((k: number) => PADL + (k / domain) * plotW);
	const yOf = $derived((p: number) => plotY1 - p * (plotH - 8));

	const xTicks = $derived.by(() => {
		const step = TICK_STEPS.find((s) => (s / domain) * plotW >= MIN_TICK_PX) ?? TICK_STEPS.at(-1)!;
		return Array.from({ length: Math.floor(domain / step) + 1 }, (_, i) => i * step);
	});

	function pathOf(cdf: number[]) {
		let d = `M${xOf(0).toFixed(1)},${yOf(0).toFixed(1)}`;
		for (let k = 1; k <= domain; k++)
			d += ` L${xOf(k).toFixed(1)},${yOf(cdfAt(cdf, k)).toFixed(1)}`;
		return d;
	}

	// Each curve is named where it crosses a height, just left of the line.
	// Levels of one goal cross 50% in order; a pair's two goals cross at 75%
	// and 25% so their (often equal) medians don't print on top of each other.
	/** Clear space kept between two labels on one row. */
	const LABEL_PAD_PX = 5;
	/** A condensed 11px glyph, generously (a CJK one counts two, `columns`) — only
	 *  decides which side a label sits. */
	const LABEL_CHAR_PX = 7;
	const labels = $derived.by(() => {
		const heights = target === 'pair' ? [0.75, 0.25, 0.5] : curves.map(() => 0.5);
		const placed = curves.map((c, i) => {
			const h = heights[i];
			const k = c.cdf.findIndex((p) => p >= h);
			const x = xOf(k < 0 ? domain : k);
			const w = columns(c.label) * LABEL_CHAR_PX;
			// a label that would run into the y axis's numbers goes right of its line
			const right = x - 6 - w < PADL;
			const x0 = right ? x + 6 : x - 6 - w;
			return {
				text: c.label,
				x: right ? x + 6 : x - 6,
				// the curve rises past it, so the clear side is above on the
				// left and below on the right
				y: yOf(h) + (right ? 12 : -3),
				anchor: right ? 'start' : 'end',
				primary: c.primary,
				x0,
				x1: x0 + w
			};
		});
		// A crowded fan keeps the goal's label first, then each other label that
		// clears every one already kept on its row.
		const kept: typeof placed = [];
		for (const l of [...placed].sort((a, b) => Number(b.primary) - Number(a.primary))) {
			const clear = kept.every(
				(k) => k.y !== l.y || l.x1 + LABEL_PAD_PX < k.x0 || k.x1 + LABEL_PAD_PX < l.x0
			);
			if (clear) kept.push(l);
		}
		return kept;
	});

	// Drag scrubs the pulls-saved marker
	let scrubbing = $state(false);
	function markerFrom(e: PointerEvent) {
		const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
		const frac = Math.min(1, Math.max(0, (e.clientX - rect.left - PADL) / plotW));
		pulls = Math.round(frac * domain);
	}
	function onDown(e: PointerEvent) {
		scrubbing = true;
		markerFrom(e);
		(e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
	}
	function onMove(e: PointerEvent) {
		if (scrubbing) markerFrom(e);
	}
	function onUp(e: PointerEvent) {
		scrubbing = false;
		const el = e.currentTarget as SVGSVGElement;
		if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
	}

	// ── The answer as geometry (design §6, §7: the chance-curve family) ──────
	// The goal's Half by and Unlucky tenth are where its curve crosses 50% and
	// 90%: a dot on the curve, a drop line to the axis, and the figure at the
	// line's FOOT, just above the axis, as Artifact odds has them: the figure
	// is an x value, and the space under the curve is empty. Right of its
	// line, or left near the plot's right edge; a label that would run into
	// the one before steps up a row.
	const crossings = $derived.by(() => {
		const { median, p90 } = goalRow.stats;
		const placed: { x0: number; x1: number; row: number }[] = [];
		return [
			{
				key: 'half',
				k: median,
				text: m.vz_wish_half_by_median({ median }),
				title: m.vz_wish_half_of_players_get_there_within_this()
			},
			{
				key: 'tenth',
				k: p90,
				text: m.vz_wish_unlucky_tenth_p90({ p90 }),
				title: m.vz_wish_the_unluckiest_10_of_players_need_this()
			}
		]
			.filter((c) => c.k > 0 && c.k <= domain)
			.map((c) => {
				const x = xOf(c.k);
				const w = columns(c.text) * LABEL_CHAR_PX;
				const right = x + 5 + w <= graphW - PADR;
				const x0 = right ? x + 5 : x - 5 - w;
				let row = 0;
				while (placed.some((b) => b.row === row && x0 < b.x1 + 4 && b.x0 < x0 + w + 4)) row++;
				placed.push({ x0, x1: x0 + w, row });
				return {
					...c,
					x,
					y: yOf(cdfAt(goal.cdf, c.k)),
					lx: right ? x + 5 : x - 5,
					ly: plotY1 - 6 - row * 14,
					anchor: right ? 'start' : 'end'
				};
			});
	});

	// With more than one level on the chart, each level's dot carries its
	// chance (the head speaks for the goal's). Beside the marker, on the side
	// with room, nudged apart where two would touch.
	/** 🎛️ The least gap between two dot labels, in px. */
	const DOT_LABEL_GAP = 13;
	const dotLabels = $derived.by(() => {
		if (rows.length < 2) return [];
		const x = xOf(shownPulls);
		const left = shownPulls > domain * 0.7;
		const placed = rows
			.filter((r) => !r.primary)
			.map((r) => ({
				key: r.label,
				text: `${r.label} ${formatChance(r.chance)}`,
				y: yOf(r.chance)
			}))
			.sort((a, b) => a.y - b.y);
		for (let i = 1; i < placed.length; i++)
			placed[i].y = Math.max(placed[i].y, placed[i - 1].y + DOT_LABEL_GAP);
		// the goal's dot is unlabeled (the head speaks for it) but not to be
		// written over: a label that lands on it steps above it
		const goalY = yOf(goalRow.chance);
		for (const l of placed) if (Math.abs(l.y - goalY) < DOT_LABEL_GAP) l.y = goalY - DOT_LABEL_GAP;
		// Levels with next to no chance crowd the floor: they stack up from it,
		// never down into the strip.
		let floor = plotY1 - 5;
		for (const l of placed.toReversed()) {
			l.y = Math.min(l.y, floor);
			floor = l.y - DOT_LABEL_GAP;
		}
		// A dot label that would sit on a crossing's label goes to the marker's
		// other side (a low chance puts it down at the feet).
		const boxes = crossings.map((c) => {
			const w = columns(c.text) * LABEL_CHAR_PX;
			const x0 = c.anchor === 'start' ? c.lx : c.lx - w;
			return { x0, x1: x0 + w, y0: c.ly - 11, y1: c.ly + 2 };
		});
		return placed.map((l) => {
			const w = columns(l.text) * LABEL_CHAR_PX;
			const at = (onLeft: boolean) => {
				const x0 = onLeft ? x - 8 - w : x + 8;
				return { x0, x1: x0 + w, y0: l.y + 3.5 - 11, y1: l.y + 3.5 + 2 };
			};
			const hits = (b: { x0: number; x1: number; y0: number; y1: number }) =>
				boxes.some((c) => b.x0 < c.x1 + 4 && c.x0 < b.x1 + 4 && b.y0 < c.y1 + 4 && c.y0 < b.y1 + 4);
			const side = hits(at(left)) && !hits(at(!left)) ? !left : left;
			return {
				...l,
				x: side ? x - 8 : x + 8,
				y: l.y + 3.5,
				anchor: side ? 'end' : 'start'
			};
		});
	});

	// The distribution's two landmarks, on the strip that draws it: the
	// average, and the worst case where the strip runs out.
	const stripMarks = $derived.by(() => {
		const marks: { key: string; x: number; text: string; anchor: 'middle' | 'end' }[] = [];
		const mean = Math.round(goalRow.stats.mean);
		if (mean > 0 && mean <= domain)
			marks.push({
				key: 'mean',
				x: xOf(mean),
				text: m.vz_wish_average_mean({ mean }),
				anchor: 'middle'
			});
		if (goalRow.worst !== null && goalRow.worst <= domain)
			marks.push({
				key: 'worst',
				x: xOf(goalRow.worst),
				text: m.vz_wish_at_most_worst({ worst: goalRow.worst }),
				anchor: 'end'
			});
		return marks;
	});

	// The companion strip: the chance the goal is done ON each pull, the
	// main curve's slope. Its spikes are why the curve jumps (soft pity, the
	// hard pity wall). Scaled to its own peak, so it shows shape, not size.
	// Each pull's chance is split by how the goal's last copy came, stacked
	// and painted as the Overview and the Chases paint an outcome. A pair's
	// goal ends on two banners' outcomes at once, so its strip stays plain.
	const uid = $props.id();
	type Band = { id: Outcome | 'plain'; d: string };
	/** Stacked from the strip's floor up. */
	const STACK: Outcome[] = ['guarantee', 'won', 'radiance'];
	const strip = $derived.by(() => {
		const cdf = goal.cdf;
		const total = (k: number) => (k < cdf.length ? cdf[k] - cdf[k - 1] : 0);
		let peak = 0;
		for (let k = 1; k <= domain; k++) peak = Math.max(peak, total(k));
		if (!(peak > 0)) return { bands: [] as Band[], fate: undefined };
		const y = (p: number) => compY1 - (p / peak) * (COMP_H - 4);
		const x = (k: number) => xOf(Math.min(domain, Math.max(0, k)));
		const last = goal.last;
		const parts: { id: Band['id']; at: (k: number) => number }[] = last
			? STACK.filter((o) => last[o].some((p) => p > 1e-9)).map((o) => ({
					id: o,
					at: (k) => last[o][k] ?? 0
				}))
			: [{ id: 'plain', at: total }];
		const floor = new Array<number>(domain + 1).fill(0);
		const bands = parts.map(({ id, at }): Band => {
			// a step per pull, centred on its pull, as the marker line is; out
			// along the band's top, and back along the one under it
			let out = `M${x(0).toFixed(1)},${compY1}`;
			let back = '';
			for (let k = 1; k <= domain; k++) {
				const under = y(floor[k]).toFixed(1);
				floor[k] += at(k);
				const over = y(floor[k]).toFixed(1);
				const a = x(k - 0.5).toFixed(1);
				const b = x(k + 0.5).toFixed(1);
				out += ` L${a},${over} L${b},${over}`;
				back = ` L${b},${under} L${a},${under}${back}`;
			}
			return { id, d: `${out}${back} Z` };
		});
		// Each Radiance spike gets the whole gradient: a run of pulls over half
		// its tallest, and a little past it each side.
		const rad = last?.radiance ?? [];
		const half = Math.max(0, ...rad) / 2;
		const spans: [number, number][] = [];
		if (half > 0)
			for (let k = 1; k <= domain; k++) {
				if ((rad[k] ?? 0) < half) continue;
				const from = k;
				while ((rad[k + 1] ?? 0) >= half) k++;
				const pad = (k - from + 1) * 0.3;
				spans.push([x(from - 0.5 - pad), x(k + 0.5 + pad)]);
			}
		const fate = spans.length ? spans : undefined;
		return { bands, fate };
	});
	/** As the spikes stand on the strip, left to right. */
	const KEY_ORDER: Outcome[] = ['won', 'radiance', 'guarantee'];
	/** What each color on the strip says, in the words the other tabs use. */
	const stripKey = $derived(
		KEY_ORDER.flatMap((o) => strip.bands.filter((b) => b.id === o)).flatMap((b) =>
			b.id === 'plain'
				? []
				: [
						{
							id: b.id,
							label:
								b.id === 'radiance'
									? m.tr_legend_radiance()
									: b.id === 'won'
										? target === 'weapon'
											? m.tr_legend_no_fate()
											: m.tr_legend_won()
										: target === 'weapon'
											? m.vz_wish_fate_point()
											: m.tr_key_guarantee()
						}
					]
		)
	);

	const pullsPhrase = (n: number) => m.vz_wish_n_pulls({ count: n });
	const headParts = $derived(
		m.vz_wish_chance_chance_of_label_within_pulls.parts({
			chance: formatChance(goalRow.chance),
			goal: goalRow.label,
			pulls: pullsPhrase(pulls)
		})
	);

	/** `held` is the guarantee chip's word; `guarantee` says in full what it means
	 *  (its tooltip and accessible name). */
	const RULES: Record<
		BannerId,
		{ kicker: string; pityAria: string; held: string; guarantee: string }
	> = {
		character: {
			kicker: m.vz_wish_character_event(),
			pityAria: m.vz_wish_pulls_since_your_last_five_star(),
			held: m.vz_wish_guarantee(),
			guarantee: m.vz_wish_guarantee_held_lost_the_last_50_50()
		},
		fourStar: {
			kicker: m.vz_wish_character_event(),
			pityAria: m.vz_wish_pulls_since_your_last_four_star(),
			held: m.vz_wish_guarantee(),
			guarantee: m.vz_wish_guarantee_held_last_4_wasn_t_featured()
		},
		weapon: {
			kicker: m.vz_wish_weapon_event(),
			pityAria: m.vz_wish_pulls_since_your_last_five_star_weapon(),
			held: m.vz_wish_fate_point(),
			guarantee: m.vz_wish_fate_point_held()
		}
	};

	// ── Workspace handle (share + reset) ─────────────────────────────────────
	export function reset() {
		follow = false;
		own = null;
		target = 'character';
		pulls = DEFAULT_PULLS;
		for (const id of Object.keys(states) as BannerId[]) states[id] = fresh();
	}

	/** The character banner as it is set here, for the Overview with no history. */
	export function standing(): Standing {
		const { pity, guaranteed, counter, spread } = states.character;
		return { pity: clampPity(BANNERS.character, pity), guaranteed, counter, spread };
	}

	/** What the tabs hold here: the counter and the history on the character
	 *  banner, the history alone on the weapon's, and nothing on the 4★s'. */
	export function tabsFor(): 'both' | 'history' | null {
		return blocks.includes('character') ? 'both' : target === 'weapon' ? 'history' : null;
	}

	/** Set the player's counter from its panel; a line of 5★s says whether a guarantee is held, too. */
	export function setRadiance(to: Pick<Standing, 'counter' | 'spread'> & { guaranteed?: boolean }) {
		const c = states.character;
		if (following) {
			own = {
				pity: own?.pity ?? c.pity,
				guaranteed: to.guaranteed ?? own?.guaranteed ?? c.guaranteed,
				counter: to.counter,
				spread: to.spread,
				weaponPity: own?.weaponPity ?? states.weapon.pity
			};
			return;
		}
		c.counter = to.counter;
		c.spread = to.spread;
		if (to.guaranteed !== undefined) c.guaranteed = to.guaranteed;
		follow = false;
	}

	export function getShareState() {
		return {
			v: 4,
			target,
			pulls,
			banners: $state.snapshot(states),
			follow,
			own: $state.snapshot(own)
		};
	}

	/** A shared or saved spread, brought back to a sum of 1; null for anything else. */
	function readSpread(raw: unknown): CounterSpread | null {
		if (!Array.isArray(raw) || raw.length !== COUNTERS.length) return null;
		if (!raw.every((w) => typeof w === 'number' && Number.isFinite(w) && w >= 0)) return null;
		const sum = raw.reduce((s, w) => s + w, 0);
		return sum > 0 ? raw.map((w) => w / sum) : null;
	}

	function readBanner(id: BannerId, raw: unknown, version: number) {
		const s = parseBanner(id, raw, version);
		if (s) states[id] = s;
	}

	function parseBanner(id: BannerId, raw: unknown, version: number): BannerState | null {
		if (typeof raw !== 'object' || raw === null) return null;
		const r = raw as Record<string, unknown>;
		const b: BannerDef = BANNERS[id];
		const int = (v: unknown, lo: number, hi: number) =>
			typeof v === 'number' && Number.isFinite(v)
				? Math.min(hi, Math.max(lo, Math.round(v)))
				: undefined;
		const s = fresh();
		s.pity = int(r.pity, 0, b.hard - 1) ?? 0;
		s.guaranteed = r.guaranteed === true;
		s.have = int(r.have, 0, maxCopies(id) - 1) ?? 0;
		s.goal = Math.max(s.have + 1, int(r.goal, 1, maxCopies(id)) ?? 1);
		// The Radiance counter (character banner only; absent or null is "Don't
		// know"). v3 counted 0 to 3 in steps of one loss, and a loss is 3 now.
		if (id === 'character') {
			const counter =
				version < 4 ? (int(r.counter, 0, 3) ?? null) : (int(r.counter, 0, COUNTER_FULL) ?? null);
			s.spread = counter === null ? null : readSpread(r.spread);
			s.counter = s.spread
				? likeliest(s.spread)
				: ((counter !== null && version < 4 ? counter * 3 : counter) as RadianceCounter | null);
		}
		return s;
	}

	export function applyShareState(state: unknown) {
		if (typeof state !== 'object' || state === null) return;
		const s = state as Record<string, unknown>;
		const readPulls = (v: unknown) => {
			if (typeof v === 'number' && Number.isFinite(v))
				pulls = Math.min(MAX_PULLS, Math.max(0, Math.round(v)));
		};
		// v1 (before 2026-10-04): one featured item, `banner` + flat state
		if (s.v === 1) {
			reset();
			const id: BannerId = s.banner === 'weapon' ? 'weapon' : 'character';
			target = id;
			readBanner(id, s, 1);
			readPulls(s.pulls);
			return;
		}
		if (s.v !== 2 && s.v !== 3 && s.v !== 4) return;
		const version = s.v;
		if (TARGETS.some((t) => t.id === s.target)) target = s.target as Target;
		const banners = (s.banners ?? {}) as Record<string, unknown>;
		for (const id of Object.keys(states) as BannerId[]) readBanner(id, banners[id], version);
		readPulls(s.pulls);
		// absent in states saved before the history, and false in a copied link
		follow = s.follow === true;
		const mine = follow ? parseBanner('character', s.own, version) : null;
		own = mine && {
			pity: mine.pity,
			guaranteed: mine.guaranteed,
			counter: mine.counter,
			spread: mine.spread,
			weaponPity:
				parseBanner('weapon', { pity: (s.own as { weaponPity?: unknown }).weaponPity }, version)
					?.pity ?? 0
		};
	}
</script>

{#snippet bannerNote(id: BannerId)}
	<!-- What the banner's rules come to from here, in the guarantee's popover. -->
	{@const s = states[id]}
	{#if id === 'character'}
		<p class="wi-hint">{counterNote(reading(s), s.guaranteed)}</p>
	{:else if id === 'fourStar'}
		<p class="wi-hint">
			<Msg parts={m.vz_wish_without_a_guarantee_each_4_you_pull_has.parts()} tags={{ fine }} />
			{#snippet fine(text: string)}<span class="wi-fine">{text}</span>{/snippet}
		</p>
	{:else}
		<p class="wi-hint">
			{m.vz_wish_without_a_fate_point_each_5_you_pull_has()}
		</p>
	{/if}
{/snippet}

{#snippet viewTabs()}
	<!-- What you're pulling for picks what the chart draws: the instrument's
	     view tabs, leading the chart's toolbar. -->
	<div class="segment stage-tabs" role="radiogroup" aria-label={m.vz_wish_pulling_for()}>
		{#each TARGETS as t (t.id)}
			<button
				class="btn"
				class:is-active={target === t.id}
				role="radio"
				aria-checked={target === t.id}
				onclick={() => (target = t.id)}
			>
				{t.label}
			</button>
		{/each}
	</div>
{/snippet}

<!-- THE STAGE (design §6, the first instrument on it). One box: the chart
     head (the headline), the chart's toolbar on its top edge (the view tabs and
     the setup bar), the chart with its companion, and the handle on its bottom
     edge. No answer card: what the card held is
     drawn on the chart, or sits in the popover of the setting it explains. -->
<div class="stage-root">
	<div class="stage ctx-dark">
		<!-- THE CHART HEAD (design §6): the answer, on a row of its own at the
		     stage's top left, the first thing read and the largest type on the
		     screen. It follows the handle and a drag on the chart. -->
		<p class="readout-head stage-head">
			<Msg parts={headParts} tags={{ sentence }} />
			{#snippet sentence(text: string)}<span class="readout-sentence">{text}</span>{/snippet}
		</p>

		<!-- THE CHART'S TOOLBAR, on its top edge (Nate: the bottom edge is the
		     handle's): everything that changes what the chart draws. The view
		     tabs where the instrument has them, then the setup bar; chart tools,
		     where an instrument has them, at the far end. Left aligned on the
		     stage's one left edge, so an instrument with no tabs starts with its
		     setup bar and nothing else moves. -->
		<div class="wi-top">
			<div class="stage-toolbar">
				{@render viewTabs()}
				{#each blocks as id (id)}
					{@const s = states[id]}
					{@const b = BANNERS[id]}
					<!-- THE SETUP BAR: one plate per banner, a setting per segment, each
				     showing its value and opening its setting. Dropping a file on the
				     character banner's bar is a pointer shortcut for "Read a Paimon.moe
				     export", which stays the accessible path. -->
					<div
						class="setup-bar"
						class:is-dropping={id === 'character' && dropping}
						role="group"
						aria-label={RULES[id].kicker}
						ondragover={id === 'character' ? onDragOver : undefined}
						ondragleave={id === 'character' ? onDragLeave : undefined}
						ondrop={id === 'character' ? onDrop : undefined}
					>
						{#if blocks.length > 1}
							<span class="setup-bar-name">{RULES[id].kicker}</span>
						{/if}

						<BandMenu
							role="dialog"
							align="start"
							ariaLabel={m.vz_wish_current_pity_pity({ pity: clampPity(b, s.pity) })}
						>
							{#snippet face()}
								<span class="setup-key">{m.vz_wish_pity()}</span>
								<span class="setup-val setup-val--num">{clampPity(b, s.pity)}</span>
							{/snippet}
							{#snippet items()}
								<div class="setup-pop">
									<InstrumentSlider
										label={m.vz_wish_current_pity()}
										aria={RULES[id].pityAria}
										bind:value={
											() => clampPity(b, states[id].pity),
											(v) => {
												states[id].pity = v;
												edited(id, 'pity');
											}
										}
										min={0}
										max={b.hard - 1}
										step={1}
									/>
								</div>
							{/snippet}
						</BandMenu>

						<BandMenu
							role="dialog"
							align="start"
							ariaLabel="{RULES[id].held}: {s.guaranteed ? m.vz_wish_held() : m.vz_wish_none()}"
						>
							{#snippet face()}
								<span class="setup-key">{RULES[id].held}</span>
								<span class="setup-val">{s.guaranteed ? m.vz_wish_held() : m.vz_wish_none()}</span>
							{/snippet}
							{#snippet items()}
								<div class="setup-pop">
									<div class="wi-block">
										<label class="check">
											<input
												type="checkbox"
												bind:checked={
													() => states[id].guaranteed,
													(v) => {
														states[id].guaranteed = v;
														edited(id, 'guaranteed');
													}
												}
											/>
											<span class="check-box"></span>
											{RULES[id].guarantee}
										</label>
										{@render bannerNote(id)}
									</div>
								</div>
							{/snippet}
						</BandMenu>

						<BandMenu
							role="dialog"
							align="start"
							ariaLabel={m.vz_wish_goal_have_to_goal({
								have: haveName(id, s.have),
								goal: levelName(id, s.goal)
							})}
						>
							{#snippet face()}
								<span class="setup-key">{m.vz_wish_goal()}</span>
								<span class="setup-val"
									>{haveName(id, s.have)}<Mark name="forwardSlim" size={11} />{levelName(
										id,
										s.goal
									)}</span
								>
							{/snippet}
							{#snippet items()}
								<div class="setup-pop">
									<div class="wi-pop wi-levels">
										<span class="slider-label" id="wi-have-{id}">{m.vz_wish_you_have()}</span>
										<div class="chips wi-level-chips" role="group" aria-labelledby="wi-have-{id}">
											{#each Array.from({ length: maxCopies(id) }, (_, i) => i) as copies (copies)}
												<button
													class="chip chip--control"
													class:active={s.have === copies}
													aria-pressed={s.have === copies}
													onclick={() => setHave(id, copies)}
												>
													{haveName(id, copies)}
												</button>
											{/each}
										</div>
										<span class="slider-label" id="wi-goal-{id}">{m.vz_wish_aiming_for()}</span>
										<div class="chips wi-level-chips" role="group" aria-labelledby="wi-goal-{id}">
											{#each Array.from({ length: maxCopies(id) }, (_, i) => i + 1) as copies (copies)}
												<button
													class="chip chip--control"
													class:active={s.goal === copies}
													aria-pressed={s.goal === copies}
													disabled={copies <= s.have}
													onclick={() => (states[id].goal = copies)}
												>
													{levelName(id, copies)}
												</button>
											{/each}
										</div>
									</div>
								</div>
							{/snippet}
						</BandMenu>
					</div>
				{/each}
			</div>
			<!-- At the row's end, over the sidebar they open, which starts under
			     them: opening it narrows the chart and moves nothing in this row. -->
			<div class="wi-tabs">{@render tabs?.()}</div>
		</div>

		<div class="wi-body" class:has-side={side}>
			<div class="wi-chart">
				<div
					class="stage-graph"
					style:--graph-min="{PLOT_MIN + CHROME_H}px"
					bind:clientWidth={graphW}
					bind:clientHeight={graphH}
				>
					<svg
						width={graphW}
						height={H}
						role="img"
						aria-label={m.vz_wish_chance_of_reaching_each_level_within_a()}
						onpointerdown={onDown}
						onpointermove={onMove}
						onpointerup={onUp}
						onpointercancel={onUp}
						style:cursor="ew-resize"
					>
						<!-- X grid (pulls from now), through the plot and the strip -->
						{#each xTicks as t (t)}
							<line x1={xOf(t)} y1={TOP} x2={xOf(t)} y2={plotY1} stroke="var(--chart-grid)" />
							<line x1={xOf(t)} y1={compY0} x2={xOf(t)} y2={compY1} stroke="var(--chart-grid)" />
							<text
								x={xOf(t)}
								y={compY1 + 15}
								fill="var(--chart-ink)"
								font-size="10"
								text-anchor="middle"
							>
								{t}
							</text>
						{/each}
						<text
							x={graphW - PADR}
							y={compY1 + 27}
							fill="var(--chart-dim)"
							font-size="10"
							text-anchor="end"
						>
							{m.vz_wish_pulls_from_now()}
						</text>

						<!-- Y grid: cumulative chance -->
						{#each [0.25, 0.5, 0.75, 1] as p (p)}
							<line
								x1={PADL}
								y1={yOf(p)}
								x2={graphW - PADR}
								y2={yOf(p)}
								stroke={p === 1 ? 'var(--chart-rule)' : 'var(--chart-grid)'}
							/>
							<text
								x={PADL - 7}
								y={yOf(p) + 3.5}
								fill="var(--chart-ink)"
								font-size="10"
								text-anchor="end"
							>
								{Math.round(p * 100)}%
							</text>
						{/each}
						<text x={PADL} y={TOP - 4} fill="var(--chart-dim)" font-size="10" text-anchor="start">
							{m.vz_wish_chance_by_then()}
						</text>

						{#if softAt > 0 && softAt < domain}
							<line
								x1={xOf(softAt)}
								y1={TOP}
								x2={xOf(softAt)}
								y2={plotY1}
								stroke="var(--chart-rule)"
								stroke-dasharray="4 4"
							/>
							<line
								x1={xOf(softAt)}
								y1={compY0}
								x2={xOf(softAt)}
								y2={compY1}
								stroke="var(--chart-rule)"
								stroke-dasharray="4 4"
							/>
							<text
								class="stage-word"
								x={xOf(softAt) + 5}
								y={yOf(1) + 14}
								fill="var(--chart-dim)"
								font-size="10"
							>
								{m.vz_wish_soft_pity()}
							</text>
						{/if}

						<!-- The companion: the chance on each pull -->
						<line x1={PADL} y1={compY1} x2={graphW - PADR} y2={compY1} stroke="var(--chart-rule)" />
						<defs><FateGradient id="{uid}-fate" spans={strip.fate} width={graphW} /></defs>
						{#each strip.bands as b (b.id)}
							<path
								class="wi-band is-{b.id}"
								style:fill={b.id === 'radiance' ? `url(#${uid}-fate)` : undefined}
								d={b.d}
							/>
						{/each}
						<text
							x={PADL}
							y={compY0 - 6}
							fill="var(--chart-dim)"
							font-size="10"
							text-anchor="start"
						>
							{m.vz_wish_chance_on_each_pull()}
						</text>
						{#each stripMarks as mk (mk.key)}
							<line
								x1={mk.x}
								y1={compY0}
								x2={mk.x}
								y2={compY1}
								stroke="var(--chart-ink)"
								stroke-dasharray="2 3"
							/>
							<text
								class="stage-word"
								x={mk.x}
								y={compY0 - 6}
								fill="var(--chart-ink)"
								font-size="11"
								text-anchor={mk.anchor}
							>
								{mk.text}
							</text>
						{/each}

						<!-- One line per level; the goal's is the bold one -->
						{#each curves as c (c.label)}
							<path
								d={pathOf(c.cdf)}
								fill="none"
								stroke={c.primary ? 'var(--text)' : 'var(--chart-ink)'}
								stroke-width={c.primary ? 2 : 1.25}
								stroke-linejoin="round"
							/>
						{/each}
						{#each labels as l (l.text)}
							<text
								class="stage-word"
								x={l.x}
								y={l.y}
								fill={l.primary ? 'var(--text)' : 'var(--chart-ink)'}
								font-size="11"
								font-weight={l.primary ? 600 : 400}
								text-anchor={l.anchor}
							>
								{l.text}
							</text>
						{/each}

						<!-- The goal's Half by and Unlucky tenth, drawn where they are -->
						{#each crossings as c (c.key)}
							<line
								x1={c.x}
								y1={c.y}
								x2={c.x}
								y2={plotY1}
								stroke="var(--chart-ink)"
								stroke-dasharray="2 3"
							/>
							<circle
								cx={c.x}
								cy={c.y}
								r="3"
								fill="var(--frame-bg)"
								stroke="var(--text)"
								stroke-width="1.5"
							/>
							<text
								class="stage-word"
								x={c.lx}
								y={c.ly}
								fill="var(--chart-ink)"
								font-size="11"
								text-anchor={c.anchor}
							>
								{c.text}<title>{c.title}</title>
							</text>
						{/each}

						<!-- Pulls-saved marker: a dot where it crosses each line, down through
				     the strip to the handle under the chart -->
						<line
							x1={xOf(shownPulls)}
							y1={TOP}
							x2={xOf(shownPulls)}
							y2={compY1}
							stroke="var(--chart-ink)"
							stroke-width="1.5"
						/>
						{#each rows as r (r.label)}
							<circle
								cx={xOf(shownPulls)}
								cy={yOf(r.chance)}
								r={r.primary ? 4.5 : 3}
								fill={r.primary ? 'var(--accent)' : 'var(--chart-ink)'}
								style="stroke: var(--frame-bg)"
								stroke-width="1.5"
							/>
						{/each}
						{#each dotLabels as l (l.key)}
							<text
								class="stage-word"
								x={l.x}
								y={l.y}
								fill="var(--chart-ink)"
								font-size="11"
								text-anchor={l.anchor}
							>
								{l.text}
							</text>
						{/each}
					</svg>
				</div>

				<!-- THE HANDLE (design §6): the live control is the x axis's. Its track
		     runs the plot's width, so the thumb sits under the marker line.
		     Typed, it runs past the chart (to MAX_PULLS), where every goal is past
		     99.9%: the head answers, the marker waits at the axis's end. -->
				<div
					class="stage-handle"
					style:--stage-handle-l="{PADL - THUMB_R}px"
					style:--stage-handle-r="{PADR - THUMB_R}px"
				>
					<InstrumentSlider
						label={m.vz_wish_pulls_saved()}
						aria={m.vz_wish_pulls_you_have_saved()}
						bind:value={pulls}
						min={0}
						max={domain}
						step={1}
						fieldMax={MAX_PULLS}
					/>
				</div>

				{#if stripKey.length}
					<ul class="wi-key">
						{#each stripKey as k (k.id)}
							<li><span class="wi-sw is-{k.id}"></span>{k.label}</li>
						{/each}
					</ul>
				{/if}

				<!-- The fine print: what no part of the chart can show. -->
				{#if target === 'pair'}
					<p class="stage-fine">
						{m.vz_wish_your_character_and_weapon_banners_keep()}
					</p>
				{/if}
			</div>
			{#if side}<div class="wi-side"><div class="wi-side-box">{@render side()}</div></div>{/if}
		</div>
	</div>
</div>

<style>
	/* The strip, painted as the Overview's curve is. */
	.wi-band {
		fill: var(--wish-guarantee);
	}
	.wi-band.is-won {
		fill: var(--wish-won);
	}
	.wi-band.is-plain {
		fill: var(--chart-ink);
		fill-opacity: 0.45;
	}
	/* The strip's colors, as the Chases' and the Timeline's legends stand. */
	.wi-key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.wi-key li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.wi-sw {
		width: 9px;
		height: 9px;
		border-radius: 2px;
		background: var(--wish-guarantee);
	}
	.wi-sw.is-won {
		background: var(--wish-won);
	}
	.wi-sw.is-radiance {
		background: linear-gradient(
			135deg,
			var(--wish-radiance-from),
			var(--wish-radiance-mid),
			var(--wish-radiance-to)
		);
	}
	/* ── The control row, and the sidebar under its end ──
	   🎛️ --wi-side-w (the sidebar and the tabs over it) and --wi-side-gap (the
	   night between it and the chart). From the Tracker's 1024px the tabs keep
	   that width whether the sidebar is open or not; below it they are one more
	   plate in the row, and the sidebar is a drawer (`+page.svelte`). */
	.stage {
		--wi-side-w: 23rem;
		--wi-side-gap: 1.5rem;
	}
	.wi-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: calc(var(--stage-toolbar-gap) - var(--inst-gap-control));
	}
	.wi-top > .stage-toolbar {
		display: contents;
	}
	.wi-tabs {
		display: flex;
		min-width: 0;
	}
	.wi-tabs:empty {
		display: none;
	}
	.wi-body,
	.wi-chart {
		display: flex;
		flex: 1;
		min-width: 0;
	}
	.wi-chart {
		flex-direction: column;
		gap: var(--inst-gap-control);
	}
	@media (min-width: 1024px) {
		.wi-top {
			display: grid;
			grid-template-columns: minmax(0, 1fr) var(--wi-side-w);
			align-items: end;
			column-gap: var(--wi-side-gap);
		}
		.wi-top > .stage-toolbar {
			display: flex;
			margin-bottom: 0;
		}
		.wi-tabs,
		.wi-tabs:empty {
			display: flex;
		}
		.wi-body.has-side {
			column-gap: var(--wi-side-gap);
		}
		/* The chart sets the height: what is in the sidebar never grows the stage. */
		.wi-side {
			position: relative;
			flex: none;
			width: var(--wi-side-w);
			margin-top: calc(-1 * var(--stage-toolbar-gap));
		}
		.wi-side-box {
			position: absolute;
			inset: 0;
			container: odds-side / size;
		}
	}

	/* Label above its chips: a row of eight needs the panel's whole width */
	.wi-levels {
		display: grid;
		gap: 0.35rem;
	}

	.wi-levels .wi-level-chips + .slider-label {
		margin-top: 0.4rem;
	}

	.wi-level-chips {
		gap: 0.2rem;
	}

	.wi-level-chips :global(.chip) {
		font-family: var(--font-condensed);
		text-transform: none;
		letter-spacing: var(--ls-mid);
		/* tight enough that "Not owned … C5" holds one row in half a shared tile, down
		   to two tiles at 1360 (272px for the row) */
		padding-inline: 0.35rem;
	}

	/* Fine print inside a hint (the 4★ note's last line): its own line */
	.wi-fine {
		display: block;
		margin-top: 0.3rem;
	}

	/* A popover's contents (BandMenu, portalled: the band menu's own surface),
	   inside .setup-pop, which pads it and sets its width. */
	.wi-pop {
		display: grid;
		gap: var(--inst-gap-control);
	}

	.wi-block {
		display: grid;
		gap: var(--inst-gap-in);
		min-width: 0;
	}

	.wi-hint {
		margin: 0;
		font-size: var(--fs-md);
		line-height: var(--lh-snug);
		color: var(--muted);
	}

	/* A file dragged over the character banner's bar: it takes the drop */
	.setup-bar.is-dropping {
		outline: 1px solid var(--accent);
		outline-offset: 4px;
	}
</style>
