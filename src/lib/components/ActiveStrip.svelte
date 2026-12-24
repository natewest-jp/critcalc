<!--
	One stay on field in a character's active row: the strip, and the input
	blocks on it (N, C, E, Q, movement, and Human timing's hatched pads).

	Drawn by the planner's timeline and by the Human timing preview in Settings,
	so the preview shows exactly what the chart will. The PNG export mirrors
	these styles in `timelineExport.ts`.

	Renders positioned siblings with no wrapper: the caller's row is the
	containing block, and `xForTime` maps frames to that row's pixels.
-->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { InputBlock } from '$lib/sim/types';
	import type { Element } from '$lib/types/ability';
	import { FPS } from '$lib/utils/frames';
	import Mark from './Mark.svelte';
	import { ENTRY_MARK_PX, ENTRY_MARK_GAP_PX } from '$lib/timeline/entryMark';

	type Props = {
		track: {
			activeStart: number;
			activeEnd: number;
			inputBlocks: InputBlock[];
			hasUnsetDuration: boolean;
		};
		/** Frames to x in the row's pixels. */
		xForTime: (frames: number) => number;
		/** The bar color an E, Q or elemental swing is mixed from. */
		barOf: (element: Element | undefined) => string;
		/** Not frame-curated: N/C/P timing is generic, so its labels say so,
		 *  except on a string with frames of its own (`InputBlock.measured`). */
		isApprox?: boolean;
		/** The strip's corners, where a swap connector meets it. */
		radius?: string;
	};
	let { track, xForTime, barOf, isApprox = false, radius }: Props = $props();

	const activeLeft = $derived(xForTime(track.activeStart));
	const activeW = $derived(Math.max(xForTime(track.activeEnd) - activeLeft, 4));

	/** The padding sliver's tooltip: how long, and what it followed. A swap's
	 *  pad is the wait for the incoming character to appear. */
	function padTitle(block: InputBlock): string {
		const frames = block.duration;
		const seconds = (frames / FPS).toFixed(2);
		// One whole sentence per action (`after` selects it), so a locale can
		// put the action anywhere in its sentence.
		return block.padAfter === 'swap'
			? m.planner_human_timing_f_frames_s_s_after_the_swap({ frames, seconds })
			: m.planner_human_timing_f_frames_s_s_after_what({
					frames,
					seconds,
					after: block.padAfter ?? 'action'
				});
	}
</script>

<!-- Dim background strip: visual grounding for gaps and dead time -->
<div
	class="rp-active-bg"
	class:rp-active-bg--unset={track.hasUnsetDuration}
	style:left="{activeLeft}px"
	style:width="{activeW}px"
	style:border-radius={radius}
></div>
<!-- Per-input building blocks -->
{#each track.inputBlocks as block, bi (bi)}
	{@const blockLeft = xForTime(block.start)}
	{@const blockW = Math.max(xForTime(block.start + block.duration) - blockLeft, 2)}
	{@const approx = isApprox && !block.measured && block.kind !== 'skill' && block.kind !== 'burst'}
	<div
		class="rp-input-block rp-input-block--{block.kind}"
		style:left="{blockLeft}px"
		style:width="{blockW}px"
		style:background={block.kind === 'skill' ||
		block.kind === 'burst' ||
		block.kind === 'elemental-normal'
			? `color-mix(in srgb, ${barOf(block.element)} 50%, var(--rp-active))`
			: undefined}
		style:border-right={bi === track.inputBlocks.length - 1 ? 'none' : undefined}
		title={block.kind === 'pad'
			? padTitle(block)
			: block.entry
				? m.planner_entry_skill_cast_automatically_by_swapping()
				: approx
					? m.planner_no_frame_data_yet_cast_animations_and()
					: undefined}
	>
		{#if block.entry}
			<!-- An entry skill: the swap cast it, no key did (`InputBlock.entry`). -->
			<span class="rp-entry-mark" style:margin-right="{ENTRY_MARK_GAP_PX}px">
				<Mark name="takesField" size={ENTRY_MARK_PX} />
			</span>
			<!-- The game's name on one line, cut with the buff labels' fade. -->
			<span class="rp-active-text rp-entry-name">{block.parts.join('')}</span>
		{:else}
			{#each block.parts as part (part)}
				<span class="rp-active-text" class:rp-active-text--danger={approx}>{part}</span>
			{/each}
		{/if}
	</div>
{/each}

<style>
	.rp-active-bg {
		position: absolute;
		top: 1px;
		height: calc(100% - 2px);
		background: var(--rp-active);
		z-index: 1;
		min-width: 4px;
		pointer-events: none;
	}
	/* ~?s unknown-duration strip: the original dashed border, now with a
	   semi-opaque fill so the strip reads as a real (if provisional) window
	   rather than an empty outline. */
	.rp-active-bg--unset {
		background: color-mix(in srgb, var(--rp-active) 60%, transparent);
		/* 1px, not 1.5 — Chrome floors border-width to whole CSS px, so this has
		   always painted 1px there; see the measurement at --inset-stroke. */
		border: 1px dashed var(--rp-active);
	}

	/* ── Input blocks ─────────────────────────────────────────── */
	.rp-input-block {
		position: absolute;
		top: 1px;
		height: calc(100% - 2px);
		border-right: 1px solid rgba(8, 18, 37, 0.2);
		box-sizing: border-box;
		z-index: 2;
		min-width: 2px;
		display: flex;
		align-items: center;
		padding: 0 4px;
		overflow: hidden;
	}
	/* Only the frameless N/C/P blocks, the pads and an entry skill's block carry
	   a `title`, so this precisely targets them: help cursor for the affordance. */
	.rp-input-block[title] {
		cursor: help;
	}
	.rp-input-block--normal {
		background: var(--rp-active);
	}
	/* Movement (dash/jump) and other non-infused inputs carry NO fill of
	   their own — the active strip's color IS the token surface; only an
	   elemental infusion may overlay it (the inline elemental-normal mix).
	   The old translucent fill here was the accident --rp-active's value
	   was sampled from. */
	.rp-input-block--movement {
		background: transparent;
		box-shadow: none;
	}
	.rp-input-block--unset {
		background: transparent;
		box-shadow: none;
	}
	/* Human timing's padding (2026-09-14): the time a player spent between two
	   inputs the game did not buffer. A hatched sliver OVER the active strip —
	   the character is on field and idle, so the strip shows through and the
	   hatch says "nothing was pressed". No divider: it is a gap, not a token.
	   Mirrored by the PNG export's `pad` branch. */
	.rp-input-block--pad {
		/* 🎛️ ⚓ Nate 2026-09-14: 2px at .12 on a 6px period — the first cut's
		   weight (he liked it) at roughly half its alpha (.22 was "slightly" too
		   loud). A 1px/.14/8px try read as texture and lost the weight; discarded.
		   The three numbers are mirrored by name in timelineExport's PAD_HATCH_*
		   constants. */
		background: repeating-linear-gradient(
			135deg,
			rgba(255, 255, 255, 0.12) 0 2px,
			transparent 2px 6px
		);
		box-shadow: none;
		border-right: none;
		padding: 0;
	}
	/* ↻ 2026-08-11: 0.85 white → full (⚓ Nate, "all labels back to white"). The
	   active strip is opaque so this is not a legibility-over-scene fix, but the
	   token names on it are the chart's most-read text and they now match every
	   other label rather than sitting a step below them for no reason. */
	.rp-entry-mark {
		display: inline-flex;
		flex: none;
		color: #fff;
	}
	/* Mirrors .rp-buff-label's truncation fade: the mask's transparent tail sits
	   in the padding, so a name that fits shows no fade and one that doesn't
	   dissolves instead of slicing mid-glyph. */
	.rp-entry-name {
		min-width: 0;
		overflow: hidden;
		white-space: nowrap;
		padding-right: var(--buff-label-fade, 12px);
		-webkit-mask-image: linear-gradient(
			to right,
			#000 calc(100% - var(--buff-label-fade, 12px)),
			transparent
		);
		mask-image: linear-gradient(
			to right,
			#000 calc(100% - var(--buff-label-fade, 12px)),
			transparent
		);
	}
	.rp-active-text {
		font-size: var(--fs-sm);
		font-weight: var(--fw-semibold);
		color: #fff;
	}
	/* N/C/P (everything but E/Q) tokens on a no-frame-map character: the
	   actions whose timing is generic. ↻ ⚓ Nate 2026-09-14: the ORDINARY strip
	   with its label in --ui-provisional, so the one mark that says
	   "approximate" is the word, not a wash behind it. Mirrored in the PNG
	   export (`approxToken`). */
	.rp-active-text--danger {
		color: var(--ui-provisional);
	}
</style>
