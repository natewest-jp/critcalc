<!-- The Tracker with no history to show: an invitation to add one, which the
	 tool is far richer with, and on the Overview, Odds already working under it,
	 for a player who doesn't track their wishes (⚓ Nate 2026-12-15).

	 The drawing is the tab's own chart, unlabeled, in its own colors: what an
	 export becomes. It has no names and no numbers, so nobody takes it for
	 their history. A file can be dropped anywhere on the panel. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Mark from '$lib/components/Mark.svelte';
	import FateGradient from './FateGradient.svelte';
	import NowTile from './NowTile.svelte';
	import type { Standing } from './readouts';

	let {
		body,
		art,
		reading,
		error = null,
		onChoose,
		onFile,
		odds,
		onOdds
	}: {
		body: string;
		art: 'chases' | 'timeline';
		reading: boolean;
		error?: string | null;
		onChoose: () => void;
		onFile: (file: File | undefined) => void;
		/** Odds' own settings, on the Overview. */
		odds?: Standing;
		onOdds?: () => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// 🎛️ The drawing, left to right: a chase's wishes before a loss, the wishes
	// in all, and how it ended.
	const CHASES: { lost?: number; total: number; kind: 'won' | 'guarantee' | 'radiance' }[] = [
		{ total: 62, kind: 'won' },
		{ lost: 70, total: 136, kind: 'guarantee' },
		{ total: 34, kind: 'won' },
		{ lost: 48, total: 121, kind: 'guarantee' },
		{ lost: 76, total: 154, kind: 'guarantee' },
		{ total: 78, kind: 'radiance' },
		{ total: 74, kind: 'won' },
		{ lost: 25, total: 96, kind: 'guarantee' },
		{ total: 52, kind: 'won' },
		{ lost: 79, total: 157, kind: 'guarantee' },
		{ total: 80, kind: 'won' }
	];
	const TALLEST = Math.max(...CHASES.map((c) => c.total));
	let w = $state(0);
	let h = $state(0);
	const step = $derived(w / CHASES.length);
	const barW = $derived(step * 0.68);
	const bars = $derived(
		CHASES.map((c, k) => {
			const y = (v: number) => h - (v / TALLEST) * h;
			return {
				...c,
				x: step * k + (step - barW) / 2,
				top: y(c.total),
				seam: c.lost ? y(c.lost) : h
			};
		})
	);
	/** A few of the same runs as climbs: up to each 5★, then from the floor again. */
	const RING = 7;
	const climbs = $derived.by(() => {
		const runs = CHASES.slice(2, 8).flatMap((c) =>
			c.lost
				? [
						{ n: c.lost, kind: 'lost' },
						{ n: c.total - c.lost, kind: c.kind }
					]
				: [{ n: c.total, kind: c.kind }]
		);
		const all = runs.reduce((s, r) => s + r.n, 0);
		const px = Math.max(0, w - RING * 2) / all;
		let x = RING;
		return runs.map((r) => {
			const x0 = x;
			x += r.n * px;
			return { ...r, x0, x1: x, y: h - (r.n / 90) * (h - RING * 2) };
		});
	});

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
		e.preventDefault();
		dropping = false;
		onFile(e.dataTransfer?.files[0]);
	}
</script>

<div class="nh" class:has-odds={odds}>
	<div
		class="nh-invite ctx-glass"
		class:is-dropping={dropping}
		role="region"
		aria-label={m.vz_wish_your_wish_history()}
		ondragover={onDragOver}
		ondragleave={onDragLeave}
		ondrop={onDrop}
	>
		<div class="nh-words">
			<h2 class="nh-title">{m.vz_wish_your_wish_history()}</h2>
			<p class="nh-body">{body}</p>
			<button class="btn btn--primary nh-add" disabled={reading} onclick={onChoose}>
				<Mark name="addFile" size={18} />
				{m.vz_wish_read_a_paimon_moe_export()}
			</button>
			<p class="nh-note nh-drop">{m.tr_empty_drop()}</p>
			<p class="nh-note nh-tap">{m.vz_wish_the_file_stays_on_your_device()}</p>
			{#if error}<p class="nh-error" role="alert">{error}</p>{/if}
		</div>
		<div class="nh-art" bind:clientWidth={w} bind:clientHeight={h} aria-hidden="true">
			{#if w && h}
				<svg width={w} height={h}>
					<defs><FateGradient id={gradient} /></defs>
					{#if art === 'chases'}
						{#each bars as b, k (k)}
							{#if b.lost}
								<rect class="is-lost" x={b.x} y={b.seam} width={barW} height={h - b.seam} />
							{/if}
							<rect
								class="is-{b.kind}"
								style:fill={b.kind === 'radiance' ? `url(#${gradient})` : undefined}
								x={b.x}
								y={b.top}
								width={barW}
								height={b.seam - b.top - (b.lost ? 2 : 0)}
							/>
						{/each}
					{:else}
						{#each climbs as c, k (k)}
							<path class="nh-climb" d="M{c.x0},{h}L{c.x1},{c.y}V{h}Z" />
							<path class="nh-line" d="M{c.x0},{h}L{c.x1},{c.y}" />
						{/each}
						{#each climbs as c, k (k)}
							<circle
								class="is-{c.kind}"
								style:fill={c.kind === 'radiance' ? `url(#${gradient})` : undefined}
								cx={c.x1}
								cy={c.y}
								r={RING}
							/>
						{/each}
					{/if}
				</svg>
			{/if}
		</div>
	</div>

	{#if odds && onOdds}
		<NowTile
			standing={odds}
			assumed={null}
			intro={{ title: m.tr_ov_odds_alone(), body: m.tr_ov_odds_alone_sub() }}
			onOpen={onOdds}
		/>
	{/if}
</div>

<style>
	/* 🎛️ The invitation's least height on a desk, the width its words keep to,
	   and the drawing's strength and tallest. Its inset is the Overview's
	   tiles', so its words stand over Odds' figures. */
	.nh {
		--nh-row: 16rem;
		--nh-words: 34rem;
		--nh-art: 0.8;
		--nh-art-h: 26rem;
		display: grid;
		gap: 1.25rem;
		grid-template-columns: minmax(0, 1fr);
	}
	.nh-invite {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-width: 0;
		overflow: hidden;
		border-radius: var(--r-sm);
		background: var(--glass-panel);
	}
	.nh-invite.is-dropping {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.nh-words {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		gap: 1rem;
		max-width: var(--nh-words);
		box-sizing: border-box;
		padding: 1.5rem var(--ov-inset);
	}
	.nh-words p {
		margin: 0;
	}
	.nh-title {
		margin: 0;
		font-size: var(--ov-title);
		line-height: 1.1;
	}
	.nh-body {
		font-size: var(--fs-xl);
		color: var(--text);
		text-wrap: pretty;
	}
	.nh-words > .nh-add {
		gap: 0.6rem;
		margin-top: 0.5rem;
		padding: 0.75rem 1.25rem;
		font-size: var(--fs-xl);
	}
	.nh-note {
		font-size: var(--fs-md);
		color: var(--chart-ink);
	}
	/* Dropping a file takes a pointer that can drag one. */
	.nh-words > .nh-drop {
		display: none;
	}
	@media (hover: hover) {
		.nh-words > .nh-drop {
			display: block;
		}
		.nh-words > .nh-tap {
			display: none;
		}
	}
	.nh-error {
		color: var(--ui-danger);
	}

	/* ── The drawing ── It stands on the panel's floor, under the words, or
	   beside them where there's room. Measured, then drawn to fit. */
	.nh-art {
		contain: size;
		min-width: 0;
		height: 6rem;
		align-self: end;
		margin-inline: var(--ov-inset);
	}
	.nh-art svg {
		display: block;
	}
	.nh-art rect {
		fill-opacity: var(--nh-art);
	}
	.is-guarantee {
		fill: var(--wish-guarantee);
	}
	.is-lost {
		fill: var(--wish-lost);
	}
	.is-won {
		fill: var(--wish-won);
	}
	.nh-climb {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
	}
	.nh-line {
		fill: none;
		stroke: var(--wish-guarantee);
		stroke-width: 1.5;
	}
	@container (min-width: 60rem) {
		.nh {
			min-height: 100%;
			grid-template-rows: minmax(var(--nh-row), 1fr);
		}
		/* Odds takes a little less of the height than the invitation. */
		.nh.has-odds {
			grid-template-rows: minmax(var(--nh-row), 1.4fr) minmax(min-content, 1fr);
		}
		.nh-invite {
			grid-template-columns: var(--nh-words) minmax(0, 1fr);
		}
		.nh-art {
			height: min(78%, var(--nh-art-h));
			margin-inline-start: 0;
		}
	}
</style>
