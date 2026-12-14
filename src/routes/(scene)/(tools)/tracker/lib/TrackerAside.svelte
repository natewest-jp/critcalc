<!-- The Tracker's side column (round 2's second pass, § Next): the same in
	 every view, so the frame never changes shape. Groundless on night, as
	 the Crit heatmap's side is. From the top: where the history stands now,
	 the 50/50 record, the highlighted character's copies, and what the
	 view has chosen (a chase, or the cursor's session: its 4★s and 5★s). A wish
	 named here is a button that takes the charts to it. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { formatDay } from '$lib/i18n/dates';
	import Mark from '$lib/components/Mark.svelte';
	import { bannerAt, characterBannerOf, versionLabel } from './banners';
	import type { CharacterHistory } from './history';
	import type { StepKind } from './wishHistory';
	import {
		chaseColumns,
		columnOf,
		copiesOf,
		defaultColumn,
		fiftyFiftyRecord,
		sessionOf
	} from './readouts';

	let {
		history,
		view,
		focus,
		pick,
		follow = $bindable(false),
		canFollow = false,
		onFocus
	}: {
		history: CharacterHistory;
		view: 'odds' | 'chases' | 'timeline';
		/** The wish the charts are on; -1 for their default. */
		focus: number;
		pick: string | null;
		/** Odds' From history, shown in Odds only. */
		follow?: boolean;
		canFollow?: boolean;
		onFocus: (i: number) => void;
	} = $props();

	const W = $derived(history.wishes);
	const day = (t: string) =>
		formatDay(t.slice(0, 10), { year: 'numeric', month: 'short', day: 'numeric' });
	const kindWord: Record<StepKind, () => string> = {
		lost: () => m.tr_kind_lost(),
		guarantee: () => m.tr_kind_guarantee(),
		won: () => m.tr_kind_won(),
		radiance: () => m.tr_kind_radiance()
	};

	// ── Now, and the record ──────────────────────────────────────────────
	const record = $derived(fiftyFiftyRecord(history));
	const span = $derived(
		W.length
			? m.tr_summary({ count: W.length, first: day(W[0].time), last: day(W[W.length - 1].time) })
			: ''
	);

	// ── The view's choice ────────────────────────────────────────────────
	const cols = $derived(chaseColumns(history));
	const col = $derived.by(() => {
		const k = focus >= 0 ? columnOf(cols, focus) : -1;
		return cols[k >= 0 ? k : defaultColumn(cols)];
	});
	const chase = $derived.by(() => {
		const c = col;
		if (!c) return null;
		if (c.open) {
			const n = history.open!.wishes;
			return {
				where: '',
				how: c.lost
					? m.tr_chase_open_held({ count: n, lost: c.lost.name })
					: m.tr_chase_open({ count: n })
			};
		}
		const top = c.top!;
		const b = characterBannerOf(top.time, top.name);
		const how = c.lost
			? m.tr_chase_lost({ lost: c.lost.name, lostPity: c.lost.pity, pity: top.pity })
			: top.kind === 'radiance'
				? m.tr_chase_radiance({ pity: top.pity })
				: top.kind === 'won'
					? m.tr_chase_won({ pity: top.pity })
					: m.tr_chase_guarantee({ pity: top.pity });
		return {
			where: b ? `${versionLabel(b.version)}, ${b.banner}` : '',
			how,
			when: day(top.time)
		};
	});

	const wishAt = $derived(focus >= 0 && focus < W.length ? focus : W.length - 1);
	const session = $derived.by(() => {
		const sn = history.sessions[sessionOf(history, wishAt)];
		if (!sn) return null;
		const a = W[sn.from];
		const before = sn.from > 0 && W[sn.from - 1].star !== 5 ? W[sn.from - 1].pity : 0;
		const ph = bannerAt('character', a.time);
		return {
			head: m.tr_session_head({
				day: day(a.time),
				time: a.time.slice(11, 16),
				count: sn.to - sn.from + 1,
				from: before
			}),
			where: ph ? `${ph.names.join(' · ')} · ${versionLabel(ph.version)}` : '',
			// 4★s and 5★s, and the wish the cursor is on; pity says how many
			// 3★s fell between them.
			rows: W.slice(sn.from, sn.to + 1)
				.filter((w) => w.star > 3 || w.i === wishAt)
				.map((w) => ({
					...w,
					kind: w.star === 5 ? history.fives.find((f) => f.i === w.i)?.kind : undefined
				}))
		};
	});

	// ── The highlight ────────────────────────────────────────────────────
	const copies = $derived(pick ? copiesOf(history, pick) : []);
</script>

<aside class="ta" aria-label={m.tr_details()}>
	<section class="ta-sec">
		<h2 class="ta-h">{m.tr_now()}</h2>
		<dl class="ta-dl">
			<dt>{m.vz_wish_pity()}</dt>
			<dd>{history.pity}</dd>
			<dt>{m.vz_wish_guarantee()}</dt>
			<dd>{history.guaranteed ? m.tr_held() : m.vz_wish_none()}</dd>
			{#if history.counter !== null}
				<dt>{m.vz_wish_radiance_counter()}</dt>
				<dd class="ta-counter">
					<svg width="14" height="14" aria-hidden="true">
						{#each [1, 2, 3] as j (j)}
							<rect
								class="ta-strip"
								class:is-on={history.counter >= j}
								x="0"
								y={14 - j * 4 - (j - 1)}
								width="14"
								height="3"
								rx="1"
							/>
						{/each}
					</svg>
					{history.counter}
				</dd>
			{/if}
		</dl>
		{#if view === 'odds' && canFollow}
			<button
				class="btn btn--sm btn--glass ta-follow"
				class:is-active={follow}
				aria-pressed={follow}
				onclick={() => (follow = !follow)}
			>
				<Mark name="log" size={12} />
				{m.tr_odds_follow()}
			</button>
		{/if}
	</section>

	<section class="ta-sec">
		<h2 class="ta-h">{m.tr_record()}</h2>
		<dl class="ta-dl">
			<dt><span class="ta-sw is-won"></span>{m.tr_record_won()}</dt>
			<dd>{record.won}</dd>
			<dt><span class="ta-sw is-lost"></span>{m.tr_record_lost()}</dt>
			<dd>{record.lost}</dd>
			<dt><span class="ta-sw is-radiance"></span>{m.tr_legend_radiance()}</dt>
			<dd>{record.radiance}</dd>
			{#if record.chases}
				<dt>{m.tr_record_average()}</dt>
				<dd>{Math.round(record.average)}</dd>
			{/if}
		</dl>
		<p class="ta-fine">{span}</p>
	</section>

	{#if view !== 'odds' && pick}
		<section class="ta-sec">
			<h2 class="ta-h">
				{pick}
				<span class="ta-count"
					>{copies.length > 7
						? m.tr_copy_count_past_c6({ count: copies.length })
						: m.tr_copy_count({ count: copies.length })}</span
				>
			</h2>
			<ol class="ta-list">
				{#each copies as c, k (c.i)}
					<li>
						<button
							class="ta-row is-copy"
							class:is-at={c.i === wishAt}
							onclick={() => onFocus(c.i)}
						>
							<span class="ta-ord">{k + 1}</span>
							<span class="ta-name">{day(c.time)}</span>
							<span class="ta-how"
								>{c.kind === 'lost'
									? m.tr_copy_lost({ pity: c.pity })
									: c.kind
										? m.tr_copy_five({ kind: kindWord[c.kind](), pity: c.pity })
										: m.tr_copy_four({ pity: c.pity })}</span
							>
						</button>
					</li>
				{/each}
			</ol>
		</section>
	{/if}
	{#if view === 'chases' && chase}
		<section class="ta-sec" aria-live="polite">
			<h2 class="ta-h">{m.tr_this_chase()}</h2>
			{#if chase.where}<p class="ta-line">{chase.where}</p>{/if}
			<p class="ta-line ta-dim">{chase.how}</p>
			{#if chase.when}<p class="ta-fine">{chase.when}</p>{/if}
		</section>
	{:else if view === 'timeline' && session}
		<section class="ta-sec" aria-live="polite">
			<h2 class="ta-h">{m.tr_this_session()}</h2>
			<p class="ta-line">{session.head}</p>
			{#if session.where}<p class="ta-fine">{session.where}</p>{/if}
			<ol class="ta-list">
				{#each session.rows as w (w.i)}
					<li>
						<button
							class="ta-row"
							class:is-five={w.star === 5}
							class:is-four={w.star === 4}
							class:is-at={w.i === wishAt}
							class:is-pick={pick !== null && w.name === pick}
							onclick={() => onFocus(w.i)}
						>
							<span class="ta-name">{w.name}</span>
							<span class="ta-n">{w.pity}</span>
						</button>
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</aside>

<style>
	/* One column beside the chart; under it (below 1024px), its sections
	   side by side as many as fit, so no row runs the page's width. */
	.ta {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		align-items: start;
		gap: var(--ta-gap, 1.4rem) 2.5rem;
		min-width: 0;
		font-size: var(--fs-md);
		line-height: var(--lh-snug);
		color: var(--text);
	}
	.ta-sec {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-width: 0;
	}
	.ta-h {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0;
		font-size: var(--fs-md);
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.ta-count {
		font-weight: normal;
		color: var(--chart-ink);
		font-variant-numeric: tabular-nums;
	}
	.ta-dl {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.25rem 1rem;
		margin: 0;
	}
	.ta-dl dt {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		color: var(--chart-ink);
	}
	.ta-dl dd {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4rem;
		margin: 0;
		font-weight: var(--fw-semibold);
		font-variant-numeric: tabular-nums;
	}
	.ta-strip {
		fill: color-mix(in srgb, var(--wish-guarantee) 22%, transparent);
	}
	.ta-strip.is-on {
		fill: var(--wish-guarantee);
	}
	/* The record's swatches are the Chases' bar colors. */
	.ta-sw {
		flex: none;
		width: 9px;
		height: 9px;
		border-radius: 2px;
	}
	.ta-sw.is-won {
		background: var(--wish-won);
	}
	.ta-sw.is-lost {
		background: var(--wish-lost);
	}
	.ta-sw.is-radiance {
		background: linear-gradient(
			135deg,
			var(--wish-radiance-from),
			var(--wish-radiance-mid),
			var(--wish-radiance-to)
		);
	}
	.ta-follow {
		align-self: flex-start;
		margin-top: 0.3rem;
	}
	.ta-line {
		margin: 0;
	}
	.ta-dim {
		color: var(--chart-ink);
	}
	.ta-fine {
		margin: 0;
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.ta-list {
		display: flex;
		flex-direction: column;
		margin: 0.2rem 0 0;
		padding: 0;
		list-style: none;
	}
	.ta-row {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		width: 100%;
		padding: 0.18rem 0.4rem;
		margin-inline: -0.4rem;
		box-sizing: content-box;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--chart-dim);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	.ta-row:hover {
		background: color-mix(in srgb, var(--text) 7%, transparent);
	}
	.ta-row.is-four {
		color: var(--wish-four);
	}
	.ta-row.is-five {
		color: var(--wish-won);
		font-weight: var(--fw-semibold);
	}
	.ta-row.is-at {
		box-shadow: inset 2px 0 0 var(--accent);
	}
	.ta-row.is-pick .ta-name {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.ta-name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: inherit;
	}
	.ta-ord,
	.ta-n {
		font-variant-numeric: tabular-nums;
	}
	.ta-ord {
		min-width: 1.2em;
		color: var(--chart-ink);
	}
	.ta-row.is-copy {
		color: var(--text);
	}
	.ta-how {
		color: var(--chart-ink);
		white-space: nowrap;
	}
</style>
