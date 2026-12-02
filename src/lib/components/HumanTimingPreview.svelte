<!--
	Human timing's preview in Settings (⚓ Nate 2026-12-02): one short stay on
	field, drawn by the planner's own active row (`ActiveStrip`) and timed by the
	planner's own parse at the reader's settings, so it shows exactly what the
	switches do to a rotation. ⛔ Not a mockup: hand-kept numbers would drift
	from the frame data.

	The scale is the planner's zoom (⚓ Nate 2026-12-02), so the row is as long
	as it would be on the reader's own chart: a landmark to compare against.
	It holds while the settings change, so a setting that lengthens the
	rotation visibly lengthens the row; rescaling per setting would hide the
	very thing it shows. Where the longest the row can get (the slider's top
	and Full animations on) would overflow at that zoom, the scale shrinks to
	fit that longest row instead. ⛔ No minimum: zoomed out, the row is as
	cramped as the chart is, which is the point of matching it.

	The parser and Sucrose's data load after mount: Settings renders on every
	page, and neither belongs in that page's bundle. Until then the row's
	frame holds its height, so nothing shifts when it fills.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { siteSettings } from '$lib/stores';
	import {
		HUMAN_PAD_MAX_F,
		HUMAN_TIMING_PREVIEW_NOTATION,
		humanTimingOf,
		type HumanTiming
	} from '$lib/sim/humanTiming';
	import type { ParsedRotation } from '$lib/utils/notationParser';
	import type { CharacterData } from '$lib/types/character';
	import { elementPalette } from '$lib/utils/elementColors';
	import { characterName } from '$lib/i18n/gameNames';
	import { FPS } from '$lib/utils/frames';
	import { plannerView } from '$lib/plannerView.svelte';
	import { xForTime as projectX } from '$lib/timeline/barGeometry';
	import ActiveStrip from './ActiveStrip.svelte';

	type Parse = (ht: HumanTiming | null) => ParsedRotation;
	let parse = $state<Parse | null>(null);
	let element = $state<string | undefined>(undefined);
	let width = $state(0);

	onMount(() => {
		let live = true;
		void Promise.all([
			import('$lib/utils/notationParser'),
			import('$lib/data/characters/sucrose.json')
		]).then(([{ parseNotation }, json]) => {
			if (!live) return;
			const sucrose = json.default as unknown as CharacterData;
			const lookup = (name: string) => (name === sucrose.displayName ? sucrose : null);
			element = sucrose.element;
			parse = (ht) =>
				parseNotation(
					HUMAN_TIMING_PREVIEW_NOTATION,
					lookup,
					0,
					undefined,
					undefined,
					undefined,
					ht
				);
		});
		return () => {
			live = false;
		};
	});

	/** The parse can't throw the page down: a failure draws an empty row. */
	function safely(p: Parse, ht: HumanTiming | null): ParsedRotation | null {
		try {
			return p(ht);
		} catch {
			return null;
		}
	}

	const rotation = $derived(parse ? safely(parse, humanTimingOf($siteSettings)) : null);
	/** The longest this row can be, which the scale is fixed to. */
	const longest = $derived(
		parse
			? (safely(parse, { padFrames: HUMAN_PAD_MAX_F, fullAnimations: true })?.totalDuration ?? 0)
			: 0
	);
	const track = $derived.by(() => {
		const t = rotation?.tracks[0];
		if (!t) return null;
		// The pad sliver is a display choice, stripped the way the timeline does.
		return $siteSettings.showHumanPadding
			? t
			: { ...t, inputBlocks: t.inputBlocks.filter((b) => b.kind !== 'pad') };
	});
	/** px per second: the planner's zoom, or what fits the longest row when
	 *  the zoom would overflow. */
	const scale = $derived(
		longest > 0 && (longest / FPS) * plannerView.scale > width
			? width / (longest / FPS)
			: plannerView.scale
	);
	// The timeline's own projection, so a block lands on the chart's pixels.
	const xForTime = $derived((f: number) => projectX(f / FPS, scale));
	const bar = $derived(elementPalette(element).bar);
	const frames = $derived(rotation?.totalDuration ?? 0);
</script>

<div class="htp">
	<div class="htp-caption">
		<span class="htp-who">{characterName('sucrose')}</span>
		<span class="htp-notation">{HUMAN_TIMING_PREVIEW_NOTATION.replace(/^\S+\s/, '')}</span>
		{#if rotation}
			<span class="htp-total">{frames}f · {(frames / FPS).toFixed(2)}s</span>
		{/if}
	</div>
	<div class="htp-row" bind:clientWidth={width}>
		{#if track && width > 0}
			<ActiveStrip {track} {xForTime} barOf={() => bar} />
		{/if}
	</div>
</div>

<style>
	.htp {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		width: 100%;
		min-width: 0;
	}
	.htp-caption {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		font-size: var(--fs-md);
		color: var(--muted);
	}
	.htp-who {
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.htp-notation {
		font-family: var(--font-mono);
	}
	/* The reading, at the slider readings' weight and ink, beside the notation
	   rather than at the column's end: at the planner's zoom the row is
	   short, and a reading out at the edge was nowhere near it. */
	.htp-total {
		font-weight: var(--fw-semibold);
		white-space: nowrap;
	}
	/* 🎛️ The planner's active row height (`ACTIVE_ROW_H`, 30px), so the
	   blocks and their labels sit exactly as they do on the chart. */
	.htp-row {
		position: relative;
		height: var(--htp-row-h, 30px);
	}
</style>
