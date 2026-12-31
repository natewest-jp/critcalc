<script lang="ts">
	import type { Snippet } from 'svelte';
	import AsideSheet from '$lib/components/AsideSheet.svelte';
	import { ASIDE_W, COLUMN_GAP } from '$lib/toolColumns';

	// ---------------------------------------------------------------------------
	// THE TOOL COLUMNS — a tool surface split into a main box and an optional
	// aside box, with bare scene between them. See $lib/toolColumns.ts for the
	// diagram, the knobs, and why this is a shell rather than three arrangements.
	//
	// The shell owns GEOMETRY and the aside's ground; each tool supplies its own
	// main box (the planner's .rp-frame, the Team Builder's .tb-frame) and the
	// aside's contents.
	// ---------------------------------------------------------------------------

	let {
		main,
		aside,
		asideBare = false,
		asideSticky = false,
		sheet = false,
		asideTitle = '',
		asideWidth,
		onCloseAside
	}: {
		main: Snippet;
		/**
		 * The aside column's occupant. Absent = no second column at all, and the
		 * main box takes the full width — this is a presence test, not a
		 * visibility toggle, so a tool must not pass an empty snippet to "hide" it.
		 */
		aside?: Snippet;
		/**
		 * The aside is a GROUNDLESS gutter rather than a box (breathing-room
		 * round, 2026-08-08). For occupants that are a LIST OF GROUPS rather than
		 * one continuous reading: the filter rails paint their own sections, so
		 * the column becomes objects-on-the-scene instead of sections-in-a-box.
		 *
		 * The planner's NOTES keep the box — they are one continuous reading and
		 * would look shredded chopped into rows. So this is the occupant's call,
		 * which is why it is a prop and not a rule.
		 */
		asideBare?: boolean;
		/**
		 * The aside COLUMN stays on screen while a content-height tool scrolls
		 * (responsive sweep 2026-10-15, §3 item 11 — the planner). Its box sticks
		 * where the surface begins and is no taller than the screen below that,
		 * so a long aura log reads beside the chart instead of running past the
		 * fold; the main column scrolls on under it. The drawer is unaffected.
		 */
		asideSticky?: boolean;
		/**
		 * ══ THE SHEET (responsive round, 2026-09-05) ══════════════════════════
		 * Below BP.toolMin the aside is not a COLUMN but a DRAWER: the same
		 * occupant, portalled to <body> as a right-anchored panel over a scrim.
		 * The tool passes `below('toolMin')` here — a tool decides its own
		 * breakpoint no more than it decides its own column width, but the
		 * matchMedia flag has to be read in script and this component has no
		 * reason to own a listener of its own.
		 *
		 * WHY A DRAWER AND NOT A NARROWER COLUMN: the survey (§ 8.4) measured the
		 * aside buying 0px of minimum width, because at phone width a 262px rail
		 * beside a 358px tool leaves ~80px for the roster grid — one column of
		 * nothing. Its value at these widths is browsing DENSITY, and the only
		 * way to keep a 123-character roster browsable beside its filters is to
		 * put the filters somewhere else and bring them when asked.
		 *
		 * Presence is still the tool's call (`aside` absent = no drawer), and so
		 * is what closing means: the planner nulls its panel, the Team Builder
		 * drops its filters-open flag. The drawer only reports.
		 */
		sheet?: boolean;
		/** The aside's width as a CSS value, when its occupant wants other than
		 *  ASIDE_W — the Planner's inspector, stepped by screen (inspector
		 *  round). The drawer keeps its own. */
		asideWidth?: string;
		/** The drawer's heading — "Filters", "Notes", "Aura log". */
		asideTitle?: string;
		/** The drawer's close (scrim, ✕, Escape). */
		onCloseAside?: () => void;
	} = $props();

	// ── THE FOOT (⚓ Nate 2026-12-01) ──────────────────────────────────────────
	// An element in the main column marked `data-column-foot` (the planner's
	// composer) runs under the aside to the surface's right edge, and the aside
	// stops above it: the main column publishes how far it may reach
	// (`--tc-foot-reach`), and the aside's box is shortened by the foot's height
	// plus the gap (`--tc-foot-h`), measured here.
	let mainEl = $state<HTMLElement | null>(null);
	let footH = $state(0);
	let beside = $derived(!!aside && !sheet);
	$effect(() => {
		const foot = beside ? mainEl?.querySelector<HTMLElement>('[data-column-foot]') : null;
		if (!foot) {
			footH = 0;
			return;
		}
		const ro = new ResizeObserver(() => (footH = foot.offsetHeight));
		ro.observe(foot);
		return () => ro.disconnect();
	});
</script>

<div
	class="tool-columns"
	style:--aside-w={asideWidth ?? `${ASIDE_W}px`}
	style:--column-gap="{COLUMN_GAP}px"
	style:--tc-foot-h={footH ? `calc(${footH}px + var(--tc-foot-gap))` : '0px'}
>
	<div class="tc-main" class:tc-main--beside={beside} bind:this={mainEl}>{@render main()}</div>

	<!-- Always here, so its own `open` plays its fade both ways. -->
	<AsideSheet open={!!aside && sheet} title={asideTitle} bare={asideBare} onClose={onCloseAside}>
		{@render aside?.()}
	</AsideSheet>
	{#if aside && !sheet}
		<!-- The wrapper reserves the width and stretches to the row's height; the
		     BOX inside it is absolutely positioned against that. Both halves are
		     load-bearing:
		     - the wrapper's own content height is 0, so on a content-height tool
		       (the planner) a long notes column can never grow the surface — the
		       main box alone sets the height, exactly as the old absolute panel
		       guaranteed inside the track area;
		     - the box then has a definite height to bound its own scroller
		       against, on a viewport-fit tool (the Team Builder) and a
		       content-height one alike.
		     A plain stretched flex child would do neither: its content height
		     joins the row's max() and the surface grows to fit the notes. -->
		<div class="tc-aside" class:tc-aside--sticky={asideSticky}>
			<div class="tc-aside-box ctx-dark" class:tc-aside-box--bare={asideBare}>
				{@render aside()}
			</div>
		</div>
	{/if}
</div>

<style>
	.tool-columns {
		display: flex;
		flex-direction: row;
		align-items: stretch;
		gap: var(--column-gap);
		/* Harmless on the planner (a block parent ignores flex:1) and required on
		   the Team Builder, whose ToolStack --fill surface is a flex column. */
		flex: 1;
		min-width: 0;
		min-height: 0;
	}

	/* A flex column so a viewport-fit main box (.tb-frame is flex:1) can fill the
	   row; a content-height one (.rp-root) just sits at its natural height. */
	.tc-main {
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	/* The room ToolStack publishes, narrowed to the column gap on the two
	   faces that meet (app.css § THE FADE ENDS AT THE NEIGHBOUR). */
	.tc-main--beside {
		--room-right: var(--column-gap);
		--tc-foot-reach: calc(var(--aside-w) + var(--column-gap));
	}
	/* 🎛️ The scene between the aside's foot and the foot element under it. */
	.tool-columns {
		--tc-foot-gap: var(--column-gap);
	}

	.tc-aside {
		flex: 0 0 var(--aside-w);
		position: relative;
		--room-left: var(--column-gap);
	}

	.tc-aside-box {
		position: absolute;
		inset: 0;
		bottom: var(--tc-foot-h, 0px);
		/* The RAISED rung, not .frame's --frame-bg: the aside is a peer of the
		   main box, and on the planner --frame-bg is the CHART WELL's color — an
		   aside painted in it would read as a second well floating beside the
		   frame rather than as a frame of its own. Mirrors .rp-frame's override. */
		background: var(--surface-raised);
		border-radius: var(--r-sm);
		/* Clips the occupant's square scroll box to the rounded corners. */
		overflow: hidden;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	/* ── THE STICKY COLUMN (`asideSticky`) ──────────────────────────────────
	   The box joins the flow so it can stick, which would let its content grow
	   the row — the very thing the absolute box exists to prevent (above).
	   `contain: size` keeps that guarantee instead: the wrapper's own content
	   size is zero, so the main box alone still sets the row's height, and the
	   stretched wrapper is a definite height for the box's 100% to resolve
	   against.
	   · top: where the surface begins on screen — the chrome, the shell's top
	     pad and the stack above the surface (ToolStack's --stack-to-surface) —
	     so at rest it sits exactly where it always did, and from the first
	     pixel of scroll it stays there.
	   · height: the main column's, or the screen below that line less the
	     shell's bottom pad if that is shorter — the viewport-fit calc
	     .tool-stack--fill uses (100svh, the aside-column round's ⚠). So its
	     ground ends at the screen's foot while the main column continues, and
	     a short rotation's column is the height it always was.
	   It leaves with the main column's end, like any sticky box. */
	.tc-aside--sticky {
		contain: size;
		--aside-top: calc(
			var(--chrome-h, 64px) + var(--tool-pad-top, 0px) + var(--stack-to-surface, 0px)
		);
	}
	.tc-aside--sticky .tc-aside-box {
		position: sticky;
		inset: auto;
		top: var(--aside-top);
		height: calc(
			min(100%, calc(100svh - var(--aside-top) - var(--tool-pad-bottom, 1.5rem))) -
				var(--tc-foot-h, 0px)
		);
	}

	/* ── TRIAL: THE COLUMN RIDES UP TO THE CHROME (responsive sweep 2026-10-15
	   item 11 follow-up, ⚓ Nate) ─────────────────────────────────────────────
	   Held at the surface's start, the column left a slab of night above it
	   once the chart rode up. Here it rides up WITH the page until its top
	   meets the chrome's foot plus the bands' gap (--aside-low), then holds,
	   and its height grows by exactly the distance it rose (--aside-rise), so
	   its foot stays --tool-pad-bottom above the screen's the whole way.
	   · The rise is a SCROLL-DRIVEN animation of one registered length
	     (app.css @property --aside-rise) on the tool shell's named timeline
	     (--tool-scroll, the tools layout), over the first --aside-top −
	     --aside-low px of scroll — pure CSS, no listener.
	   · Inside @supports: an engine without scroll timelines keeps the rule
	     above, the column held at the surface's start.
	   · The box still never outgrows the wrapper (min(100%, …)), so the page's
	     scroll height cannot change. */
	@supports (animation-timeline: scroll()) {
		.tc-aside--sticky {
			--aside-low: calc(var(--chrome-h, 64px) + var(--band-gap, 6px));
		}
		.tc-aside--sticky .tc-aside-box {
			top: var(--aside-low);
			height: calc(
				min(
						100%,
						calc(100svh - var(--aside-top) - var(--tool-pad-bottom, 1.5rem) + var(--aside-rise))
					) -
					var(--tc-foot-h, 0px)
			);
			animation: tc-aside-rise linear both;
			animation-timeline: --tool-scroll;
			animation-range: 0px calc(var(--aside-top) - var(--aside-low));
		}
	}
	@keyframes tc-aside-rise {
		from {
			--aside-rise: 0px;
		}
		to {
			--aside-rise: calc(var(--aside-top) - var(--aside-low));
		}
	}

	/* Groundless: the column stops being a box and becomes a gutter its occupant
	   fills with its own objects. Keeps the context (the sections inside still
	   read the dark palette) and keeps min-height/flex — it loses only the paint
	   and the corner, since there is no longer an edge for a radius to round. */
	.tc-aside-box--bare {
		background: none;
		border-radius: 0;
		/* The clip existed to round the occupant's square scroll box. With no
		   ground there is nothing to clip TO, and clipping here would eat the
		   focus rings the rail's own gutter is there to protect. */
		overflow: visible;
	}
</style>
