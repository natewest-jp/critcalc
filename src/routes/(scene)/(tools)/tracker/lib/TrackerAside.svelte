<!-- The history beside the Chases and the Timeline: a log of what came, newest
	 first, and the one place the eye goes for an answer (⚓ Nate 2026-12-14).
	 It speaks the Overview's language (⚓ Nate 2026-12-15): sheer glass, faces
	 in the charts' rings, so a ring says the same thing in both, white names,
	 and bold numbers. A 5★ or a chase takes two lines and a 4★ one, so the 5★s
	 stand out down the list. The chosen row opens up: a larger face, the
	 number as a figure, and the run on a track, painted as the Chases paint it.

	 The Timeline lists every 4★ and 5★, the Chases every chase. A highlighted
	 character filters the list to their copies in either view. A row is a
	 button that takes the charts to it. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { formatDay } from '$lib/i18n/dates';
	import { htmlLang } from '$lib/i18n/locale';
	import { scrollFade } from '$lib/actions/scrollFade';
	import { siteSettings } from '$lib/stores';
	import { bannerAt, versionLabel } from './banners';
	import FateGradient from './FateGradient.svelte';
	import type { FiveKind, WishHistory } from './history';
	import { DOT_R, LOG_FACE, RING, type RingKind } from './marks';
	import { faceOf, shownName } from './portraits';
	import RingAvatar from './RingAvatar.svelte';
	import { BANNERS as MODEL } from './wish';
	import {
		chaseColumns,
		columnOf,
		cursorAt,
		cursorStops,
		defaultColumn,
		type HotChase
	} from './readouts';

	let {
		history,
		view,
		focus,
		pick,
		hot = $bindable(null),
		onFocus
	}: {
		history: WishHistory;
		view: 'chases' | 'timeline';
		/** The wish the charts are on; -1 for their default. */
		focus: number;
		pick: string | null;
		/** The chase under the pointer, here or in the Chases. */
		hot?: HotChase;
		onFocus: (i: number) => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;
	/** The weapon banner's outcomes are a 75/25's, and its hard pity is lower. */
	const weapons = $derived(history.banner === 'weapon');
	const HARD = $derived(weapons ? MODEL.weapon.hard : MODEL.character.hard);

	const W = $derived(history.wishes);
	// A day without its time (no answer here turns on the minute). The chosen
	// row carries its year when it isn't this year's; the list has a heading
	// where the year changes.
	const thisYear = String(new Date().getFullYear());
	const shortDay = (t: string) => formatDay(t.slice(0, 10), { month: 'short', day: 'numeric' });
	const day = (t: string) =>
		formatDay(t.slice(0, 10), {
			year: t.startsWith(thisYear) ? undefined : 'numeric',
			month: 'short',
			day: 'numeric'
		});
	const andList = (names: string[]) =>
		new Intl.ListFormat(htmlLang(), { type: 'conjunction' }).format(names);
	const kindWord: Record<FiveKind, () => string | undefined> = {
		lost: () => (weapons ? m.tr_kind_lost_weapon() : m.tr_kind_lost()),
		guarantee: () => m.tr_kind_guarantee(),
		won: () => (weapons ? m.tr_kind_featured() : m.tr_kind_won()),
		radiance: () => m.tr_kind_radiance(),
		plain: () => undefined
	};
	const kinds = $derived(new Map(history.fives.map((f) => [f.i, f.kind])));
	const picture = (name: string) => faceOf(name, $siteSettings.useNewOutfits);

	// ── The rows ────────────────────────────────────────────────────────
	/** One stretch of the chosen row's track, in wishes. */
	type Run = { n: number; paint: RingKind | 'open' };
	/** One row: a wish (Timeline) or a chase (Chases), newest first. */
	type Row = {
		key: number;
		/** The wish a click takes the charts to. */
		to: number;
		/** As the export names it, for the face and the highlight. */
		name: string;
		shown: string;
		n: number;
		/** The face's ring; a weapon with no icon is the chart's dot, a chase under way a dashed circle. */
		mark: RingKind | 'weapon' | 'open';
		/** How a 5★ went, under its name. */
		tag?: string;
		/** A weapon, whose long name may take two lines. */
		weapon?: boolean;
		time: string;
		/** The chosen row: the line under its name, the track, and the line under that. */
		when: string;
		runs: Run[];
		/** A 4★'s place in its own ten, drawn as steps rather than a track. */
		step?: number;
		how: string;
	};
	const cols = $derived(chaseColumns(history));
	const stops = $derived(cursorStops(history));
	/** The chosen chase: the one the wish falls in, else the newest finished. */
	const colAt = $derived.by(() => {
		const k = focus >= 0 ? columnOf(cols, focus) : -1;
		return k >= 0 ? k : defaultColumn(cols);
	});
	/** The cursor's wish, or in the Chases with none chosen, the chosen chase's 5★. */
	const cur = $derived(
		cursorAt(
			stops,
			focus >= 0 && focus < W.length
				? focus
				: view === 'chases'
					? (cols[defaultColumn(cols)]?.to ?? -1)
					: -1
		)
	);

	/** The banner a wish was made on; nothing for the standard banner, which never changes. */
	const banners = (t: string) => {
		if (history.banner === 'standard') return '';
		const ph = bannerAt(history.banner, t);
		if (!ph) return '';
		const version = versionLabel(ph.version);
		if (ph.kind === 'chronicled') return m.tr_on_chronicled({ name: ph.names[0], version });
		const names = andList(ph.five.map(shownName));
		return ph.kind === 'weapon'
			? m.tr_on_weapon_banner({ names, version })
			: m.tr_on_banners({ count: ph.five.length, names, version });
	};
	const wishRows = $derived.by((): Row[] =>
		stops
			.slice()
			.reverse()
			.map((i) => {
				const w = W[i];
				const k = w.star === 5 ? kinds.get(i) : undefined;
				const tag = k && kindWord[k]();
				return {
					key: i,
					to: i,
					name: w.name,
					shown: shownName(w.name),
					n: w.pity,
					mark: k ?? (w.character || picture(w.name) ? 'four' : 'weapon'),
					weapon: !w.character,
					tag,
					time: w.time,
					when: tag ?? '',
					step: k ? undefined : w.pity4,
					runs: [{ n: w.pity, paint: k ?? 'four' }],
					how: banners(w.time)
				};
			})
	);
	const chaseRows = $derived.by((): Row[] =>
		cols
			.map((c, k): Row => {
				const runs: Run[] = c.lost ? [{ n: c.lost.pity, paint: 'lost' }] : [];
				if (c.open)
					return {
						key: k,
						to: c.to,
						name: '',
						shown: m.tr_row_open(),
						n: c.total,
						mark: 'open',
						time: W[c.to].time,
						when: '',
						runs: [...runs, { n: c.total - (c.lost?.pity ?? 0), paint: 'open' }],
						how: c.lost
							? (weapons ? m.tr_row_open_lost_weapon : m.tr_row_open_lost)({
									lost: shownName(c.lost.name),
									pity: c.lost.pity
								})
							: m.tr_hd_open({ count: c.total })
					};
				const top = c.top!;
				const b = bannerAt(weapons ? 'weapon' : 'character', top.time);
				return {
					key: k,
					to: c.to,
					name: top.name,
					shown: shownName(top.name),
					n: c.total,
					mark: top.kind,
					tag: kindWord[top.kind](),
					weapon: !top.character,
					time: top.time,
					when: b ? versionLabel(b.version) : '',
					runs: [...runs, { n: top.pity, paint: top.kind }],
					how: c.lost
						? (weapons ? m.tr_chase_lost_weapon : m.tr_chase_lost)({
								lost: shownName(c.lost.name),
								lostPity: c.lost.pity,
								pity: top.pity
							})
						: top.kind === 'radiance'
							? m.tr_chase_radiance({ pity: top.pity })
							: top.kind === 'won'
								? (weapons ? m.tr_chase_featured : m.tr_chase_won)({ pity: top.pity })
								: m.tr_chase_guarantee({ pity: top.pity })
				};
			})
			.reverse()
	);
	/** A highlighted character's copies: wishes with their pity, in either view. */
	const copyRows = $derived(pick ? wishRows.filter((r) => r.name === pick) : []);
	/** How a highlighted one's copies are counted: past C6, or past R5, or plainly. */
	const copyCount = $derived(
		copyRows.length > (copyRows[0]?.weapon ? 5 : 7)
			? copyRows[0].weapon
				? m.tr_copy_count_past_r5
				: m.tr_copy_count_past_c6
			: m.tr_copy_count
	);
	const rows = $derived(pick ? copyRows : view === 'chases' ? chaseRows : wishRows);
	const asChases = $derived(view === 'chases' && !pick);
	/** The track's full length: hard pity, or for a chase two of them. */
	const full = $derived(asChases ? HARD * 2 : HARD);
	/**
	 * The chosen row. Filtered, it is the copy the cursor is on, or in the
	 * Chases the newest copy in the chosen chase; none when the charts are on
	 * someone else, rather than a copy they aren't on.
	 */
	const atKey = $derived.by(() => {
		if (!pick) return view === 'chases' ? colAt : cur;
		if (view === 'timeline') return copyRows.some((r) => r.key === cur) ? cur : -1;
		const c = cols[colAt];
		return c ? (copyRows.find((r) => r.key >= c.from && r.key <= c.to)?.key ?? -1) : -1;
	});
	const atRow = $derived(rows.find((r) => r.key === atKey));
	/** What a screen reader hears as the chosen row changes. */
	const spoken = $derived(
		atRow
			? [`${atRow.shown} ${atRow.n}`, day(atRow.time), atRow.when, atRow.how]
					.filter(Boolean)
					.join('. ')
			: ''
	);
	/** The year a row opens, when it isn't the year of the row above it. */
	const yearOver = (k: number) => {
		const y = rows[k].time.slice(0, 4);
		return y === (rows[k - 1]?.time.slice(0, 4) ?? thisYear) ? null : rows[k].time.slice(0, 10);
	};

	/**
	 * The chosen row's line with its day, for one that isn't its day's first:
	 * the date it hangs from may have scrolled away.
	 */
	const dated = (r: Row) =>
		asChases && r.when
			? m.tr_chase_when({ day: day(r.time), version: r.when })
			: [day(r.time), r.when].filter(Boolean).join(' · ');
	/** Whether two rows fell on one day. */
	const sameDay = (a: Row | undefined, b: Row | undefined) =>
		!!a && !!b && a.time.slice(0, 10) === b.time.slice(0, 10);
	/** The steps a 4★ is drawn on: ten, or eleven where a 5★ took the tenth. */
	const stepsOf = (n: number) => Math.max(10, Math.min(n, 11));

	/** The column a row belongs to: its own chase's, or the one a copy came in. */
	const colOf = (r: Row) => (asChases ? r.key : columnOf(cols, r.key));
	const hotCol = $derived(view === 'chases' && hot ? hot.col : -1);

	let list = $state<HTMLOListElement>();
	// A bar under the pointer brings its row into view, by as little as it
	// takes; leaving the chart puts the list back where it was. The chart
	// never scrolls for a row: a click on the row takes it there.
	let before: number | null = null;
	$effect(() => {
		const el = list;
		const h = hot;
		if (!el) return;
		if (h?.from !== 'chart') {
			if (h === null && before !== null) el.scrollTop = before;
			before = null;
			return;
		}
		const li = el.querySelector<HTMLElement>('.is-hot')?.closest('li');
		if (!li) return;
		before ??= el.scrollTop;
		const top = li.offsetTop - LOG_FACE.pin;
		const bottom = li.offsetTop + li.offsetHeight + LOG_FACE.pin - el.clientHeight;
		if (el.scrollTop > top) el.scrollTop = top;
		else if (el.scrollTop < bottom) el.scrollTop = bottom;
	});
	// Bring the chosen row to the pin whenever the choice moves, so stepping
	// through the charts changes what is there and not where to look. The
	// newest rows and the oldest stay where the list's ends put them.
	// Scrolling by hand is free until the choice moves again.
	$effect(() => {
		const el = list;
		const key = atKey;
		void rows;
		if (!el) return;
		const row = el.querySelector<HTMLElement>(`[data-k="${key}"]`);
		if (row) el.scrollTop = row.offsetTop - LOG_FACE.pin;
		// The list belongs here now, not where it was before the hover.
		before = null;
	});
</script>

{#snippet face(r: Row, size: number)}
	{@const c = size / 2}
	{@const radius = c - RING.gap - RING.width}
	{@const pic = picture(r.name)}
	<svg class="ta-face" width={size} height={size} aria-hidden="true">
		{#if r.mark === 'weapon'}
			<circle class="ta-weapon" cx={c} cy={c} r={DOT_R} />
		{:else if r.mark === 'open'}
			<circle class="ta-open" cx={c} cy={c} r={radius} />
		{:else}
			<RingAvatar
				x={c}
				y={c}
				r={radius}
				kind={r.mark}
				src={pic?.src ?? null}
				weapon={pic?.weapon}
				name={r.shown}
				{gradient}
			/>
		{/if}
	</svg>
{/snippet}

<aside class="ta ctx-glass" aria-label={m.tr_details()}>
	<svg class="ta-defs" width="0" height="0" aria-hidden="true"
		><defs><FateGradient id={gradient} /></defs></svg
	>
	<h2 class="ta-h">
		{#if pick}
			<span class="ta-title">{shownName(pick)}</span>
			<span class="ta-count">{copyCount({ count: copyRows.length })}</span>
		{:else}
			<span class="ta-title">{view === 'chases' ? m.tr_view_chases() : m.tr_record_title()}</span>
		{/if}
		<span class="ta-h-n" aria-hidden="true">{asChases ? m.tr_col_wishes() : m.vz_wish_pity()}</span>
	</h2>
	<p class="ta-spoken" aria-live="polite">{spoken}</p>
	<ol class="ta-list scroll-fade" use:scrollFade bind:this={list}>
		{#each rows as r, k (r.key)}
			{@const at = r.key === atKey}
			{@const year = yearOver(k)}
			{#if year}<li class="ta-year">{formatDay(year, { year: 'numeric' })}</li>{/if}
			{@const first = !sameDay(rows[k - 1], r)}
			{@const last = !sameDay(r, rows[k + 1])}
			<li class="ta-item" class:is-at={at} data-k={r.key}>
				<!-- The day, once; with more wishes on it, a line hangs from the date
				     and turns in at the last of them. -->
				<span
					class="ta-day"
					class:is-from={first && !last}
					class:is-through={!first && !last}
					class:is-to={!first && last}
					>{#if first}<span class="ta-date">{shortDay(r.time)}</span>{/if}</span
				>
				<button
					class="ta-row"
					class:is-at={at}
					class:is-hot={hotCol >= 0 && colOf(r) === hotCol}
					class:is-four={!at && (r.mark === 'four' || r.mark === 'weapon')}
					class:is-open={r.mark === 'open'}
					class:is-weapon={r.weapon}
					aria-current={at ? 'true' : undefined}
					onclick={() => onFocus(r.to)}
					onpointerenter={(e) => {
						if (view === 'chases' && e.pointerType === 'mouse')
							hot = { col: colOf(r), from: 'panel' };
					}}
					onpointerleave={() => {
						if (hot?.from === 'panel') hot = null;
					}}
				>
					<span class="ta-slot"
						>{@render face(
							r,
							at && r.mark !== 'weapon'
								? LOG_FACE.chosen
								: r.mark === 'four' || r.mark === 'weapon'
									? LOG_FACE.four
									: LOG_FACE.five
						)}</span
					>
					<span class="ta-words">
						<span class="ta-name">{r.shown}</span>
						{#if at}
							{@const when = first ? r.when : dated(r)}
							{#if when}<span class="ta-sub">{when}</span>{/if}
						{:else if r.tag}
							<span class="ta-sub">{r.tag}</span>
						{/if}
					</span>
					<span class="ta-n">{r.n}</span>
					{#if at}
						{#if r.step}<span class="ta-steps" aria-hidden="true">
								{#each { length: stepsOf(r.step) }, j}<span class:is-on={j < r.step}></span>{/each}
							</span>{:else}<span class="ta-track" aria-hidden="true">
								{#each r.runs as run, j (j)}
									{#if run.n > 0}<span
											class="ta-run is-{run.paint}"
											style:width="{(Math.min(run.n, full) / full) * 100}%"
										></span>{/if}
								{/each}
							</span>{/if}
						<span class="ta-how" class:is-two={asChases || weapons}>{r.how}</span>
					{/if}
				</button>
			</li>
		{/each}
	</ol>
</aside>

<style>
	/* 🎛️ The glass, the chosen row's plate and figure, its track, and the
	   panel's inset. The faces' sizes and the pin are `marks.ts` LOG_FACE. */
	.ta {
		--ta-glass: var(--glass-sheer);
		--ta-plate: color-mix(in srgb, var(--text) 9%, transparent);
		--ta-fig: 2.25rem;
		--ta-bar: 6px;
		--ta-pad: 0.75rem;
		--ta-list-h: 24rem;
		--ta-date-w: 3.25rem;
		--ta-thread: color-mix(in srgb, var(--text) 38%, transparent);
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		box-sizing: border-box;
		overflow: hidden;
		border-radius: var(--r-sm);
		background: var(--ta-glass);
		font-size: var(--fs-lg);
		line-height: var(--lh-snug);
		color: var(--text);
	}
	.ta-defs {
		position: absolute;
	}
	.ta-spoken {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* ── The heading ── Its number column is named over the rows' own. */
	.ta-h {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0;
		padding: 1rem calc(var(--ta-pad) + 0.5rem) 0.6rem;
		font-family: var(--font-body);
		font-size: var(--fs-sm);
		font-weight: normal;
		color: var(--chart-ink);
	}
	.ta-title {
		min-width: 0;
		overflow: hidden;
		font-size: var(--fs-xl);
		font-weight: var(--fw-semibold);
		color: var(--text);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ta-count {
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.ta-h-n {
		margin-left: auto;
	}

	/* ── The list ── It runs to the panel's foot, so its fade ends there. */
	.ta-list {
		--scroll-fade: 64px;
		position: relative;
		flex: 1;
		height: var(--ta-list-h);
		min-height: 0;
		margin: 0;
		padding: 0 var(--ta-pad) var(--ta-pad) 0.4rem;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
		list-style: none;
	}
	.ta-year {
		padding: 0.75rem 0.5rem 0.25rem;
		font-size: var(--fs-sm);
		font-weight: var(--fw-semibold);
		color: var(--chart-ink);
		font-variant-numeric: tabular-nums;
	}

	/* ── A day ── The date stands on its first row's face line. The line hangs
	   from under it in the date's own ink, and ends in a turn toward the
	   day's last face, so it reads as that date's and no other's.
	   🎛️ --ta-date-w (the date column), --ta-thread (the line's ink).
	   ⚠️ Every row's height is a whole number of pixels (`--ta-h`, over what
	   its content needs), or WebKit shows a joint in the line at each row. */
	.ta-item {
		--ta-mid: 50%;
		display: grid;
		grid-template-columns: var(--ta-date-w) minmax(0, 1fr);
	}
	.ta-day {
		position: relative;
		font-size: var(--fs-sm);
		line-height: 1;
		color: var(--chart-ink);
		font-variant-numeric: tabular-nums;
	}
	.ta-date {
		position: absolute;
		top: var(--ta-mid);
		left: 50%;
		transform: translate(-50%, -50%);
		white-space: nowrap;
	}
	.ta-day::after {
		position: absolute;
		left: 50%;
		border-left: 1px solid var(--ta-thread);
	}
	.ta-day.is-from::after {
		content: '';
		top: calc(var(--ta-mid) + 0.75em);
		bottom: 0;
	}
	.ta-day.is-through::after {
		content: '';
		top: 0;
		bottom: 0;
	}
	.ta-day.is-to::after {
		content: '';
		top: 0;
		right: 0;
		height: var(--ta-mid);
		box-sizing: border-box;
		border-bottom: 1px solid var(--ta-thread);
		border-bottom-left-radius: 5px;
	}

	/* ── A row ── Face, words, number: the faces share a centre line, whatever
	   their size, so the 4★s hang on the same spine as the 5★s. */
	.ta-row {
		display: grid;
		grid-template-columns: 2.25rem minmax(0, 1fr) auto;
		align-items: center;
		column-gap: 0.6rem;
		width: 100%;
		box-sizing: border-box;
		min-height: var(--ta-h, 48px);
		padding: 4px 0.5rem;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	@media (hover: hover) {
		.ta-row:hover {
			background: color-mix(in srgb, var(--text) 6%, transparent);
		}
	}
	.ta-row.is-hot:not(.is-at) {
		background: color-mix(in srgb, var(--text) 6%, transparent);
	}
	.ta-row:focus-visible {
		outline: 1.5px solid var(--accent);
		outline-offset: -1.5px;
	}
	.ta-slot {
		display: grid;
		place-items: center;
	}
	.ta-face {
		display: block;
	}
	.ta-weapon {
		fill: color-mix(in srgb, var(--wish-four) 55%, var(--frame-bg));
	}
	.ta-open {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
		stroke: var(--chart-ink);
		stroke-dasharray: 3 3;
	}
	.ta-words {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.ta-name {
		overflow: hidden;
		font-weight: var(--fw-semibold);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ta-sub {
		overflow: hidden;
		font-size: var(--fs-sm);
		color: var(--chart-ink);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ta-n {
		font-size: var(--fs-xl);
		font-weight: var(--fw-bold);
		font-variant-numeric: tabular-nums;
	}
	/* A 4★: one line, quieter than a 5★. */
	.ta-row.is-four {
		--ta-h: 31px;
		padding-block: 2px;
	}
	.ta-row.is-four .ta-name {
		font-weight: normal;
	}
	.ta-row.is-four .ta-n {
		min-width: 2ch;
		font-size: var(--fs-lg);
		font-weight: normal;
		text-align: right;
		color: var(--chart-ink);
	}
	.ta-row.is-open:not(.is-at) {
		color: var(--chart-ink);
	}

	/* ── The chosen row ── The same height whatever is chosen, so nothing under
	   it moves: a chase's last line keeps room for two, and so does the weapon
	   banner's, which names two weapons. */
	.ta-row.is-at {
		grid-template-columns: auto minmax(0, 1fr) auto;
		column-gap: 0.7rem;
		--ta-h: 110px;
		align-content: start;
		padding: 11px 0.6rem 0;
		background: var(--ta-plate);
	}
	.ta-item.is-at {
		--ta-mid: 39px;
	}
	.ta-item.is-at .ta-row {
		margin-block: 4px;
	}
	.ta-row.is-at .ta-name {
		font-size: var(--fs-2xl);
	}
	/* A weapon's name is long, so it may take two lines in the same room. */
	.ta-row.is-at.is-weapon .ta-words {
		justify-content: center;
		min-height: 48px;
	}
	.ta-row.is-at.is-weapon .ta-name {
		display: -webkit-box;
		font-size: var(--fs-xl);
		line-height: 1.15;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		white-space: normal;
	}
	.ta-row.is-at .ta-n {
		font-size: var(--ta-fig);
		line-height: 1;
	}
	.ta-track {
		grid-column: 1 / -1;
		display: flex;
		gap: 2px;
		height: var(--ta-bar);
		margin-top: 0.65rem;
		overflow: hidden;
		border-radius: var(--r-round);
		background: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
	}
	/* A 4★'s ten: steps, so it never reads as the 5★s' 90. */
	.ta-steps {
		grid-column: 1 / -1;
		display: flex;
		gap: 3px;
		height: var(--ta-bar);
		margin-top: 0.65rem;
	}
	.ta-steps > span {
		flex: 1;
		border-radius: 2px;
		background: color-mix(in srgb, var(--wish-four) 18%, transparent);
	}
	.ta-steps > .is-on {
		background: var(--wish-four);
	}
	.ta-run {
		background: var(--wish-guarantee);
	}
	.ta-run:last-child {
		border-radius: 0 var(--r-round) var(--r-round) 0;
	}
	.ta-run.is-lost {
		background: var(--wish-lost);
	}
	.ta-run.is-won {
		background: var(--wish-won);
	}
	.ta-run.is-four {
		background: var(--wish-four);
	}
	.ta-run.is-radiance {
		background: linear-gradient(
			135deg,
			var(--wish-radiance-from),
			var(--wish-radiance-mid),
			var(--wish-radiance-to)
		);
	}
	.ta-run.is-open {
		background: color-mix(in srgb, var(--wish-guarantee) 45%, transparent);
	}
	.ta-how {
		grid-column: 1 / -1;
		min-height: calc(1em * var(--lh-snug));
		margin-top: 0.45rem;
		font-size: var(--fs-sm);
		color: var(--chart-ink);
		text-wrap: pretty;
	}
	.ta-row.is-at:has(.is-two) {
		--ta-h: 127px;
	}
	.ta-how.is-two {
		min-height: calc(2em * var(--lh-snug));
	}

	/* Fitted beside the chart (the Tracker's 1024px), the panel is the row's
	   height. */
	@media (min-width: 1024px) {
		.ta {
			height: 100%;
		}
		.ta-list {
			height: auto;
		}
	}
</style>
