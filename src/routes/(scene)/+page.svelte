<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { fade } from 'svelte/transition';
	import { hrefTo } from '$lib/i18n/paths';
	import { goto, preloadData } from '$app/navigation';
	import {
		FADE_DURATION_MS,
		FADE_OUT_MS,
		revealDelayMs,
		sceneLayer,
		startSceneTransition
	} from '$lib/landing/transition';
	import {
		HERO_ART,
		PLATE_BACK,
		PLATE_BACK_PHONE,
		PLATE_H,
		PLATE_H_PHONE,
		PLATE_LINE,
		PLATE_LINE_PHONE,
		PLATE_VIEWBOX,
		PLATE_VIEWBOX_PHONE
	} from '$lib/landing/heroArt';

	// The label band, as shares of the plate, handed to CSS: 533–772 of 919,
	// and on the phone's shorter plate the room between the art and the tip.
	const share = (n: number, h: number) => `${((n / h) * 100).toFixed(3)}%`;
	const LABEL = { top: 533, h: 239 };
	const LABEL_PHONE = { top: 496, h: 170 }; // 🎛️
	// ⚠ -base and -phone names only: an inline declaration beats the phone
	// query, so the names the query overrides can't be set here.
	const plateVars = [
		`--label-top-base: ${share(LABEL.top, PLATE_H)}`,
		`--label-h-base: ${share(LABEL.h, PLATE_H)}`,
		`--label-top-phone: ${share(LABEL_PHONE.top, PLATE_H_PHONE)}`,
		`--label-h-phone: ${share(LABEL_PHONE.h, PLATE_H_PHONE)}`,
		`--plate-h-phone: ${PLATE_H_PHONE}`
	].join('; ');
	import { currentAnnouncements } from '$lib/landing/announcements';
	/** Between a line's parts: a no-break space before the dot and a plain
	 *  one after, so a line wraps after a dot, never before it. ⚠ An
	 *  expression, because Svelte trims the spaces of a literal " · " in the
	 *  span, which left no break between the nowrap parts and ran a
	 *  three-part line off a 320 phone. */
	const SEP = '\u00a0· ';
	import { openCoverage } from '$lib/coverage/openCoverage';
	import { onMount } from 'svelte';
	import HRule from '$lib/components/HRule.svelte';

	// The banner's entries are filtered by DATE, and the first paint must be
	// deterministic (SSR → hydrate): the prerender bakes the list as of build
	// time, and the client re-filters once mounted, so an entry that expired
	// between the build and the visit shows for one frame and then leaves —
	// the safe direction. ⛔ Never filter with `new Date()` inline in the
	// template; that is a hydration mismatch waiting for the first expiry.
	let announcements = $state(currentAnnouncements());
	onMount(() => {
		announcements = currentAnnouncements();
	});

	// Card order = the task narrative (build team → plan rotation → reference
	// shelf), matching the chrome switcher in toolChrome.ts left to right.
	//
	// Two names per card. `title` is the poetic one the card wears; `tool` is
	// what the thing is actually called everywhere else on the site, set small
	// above it so the card never costs anyone a guess about where it goes. The
	// plain name comes FIRST in the DOM, so that is also what a screen reader
	// announces for the link.
	//
	// The first three titles are instruments of observation in increasing scope
	// — identify → predict → examine. An ASTROLABE is a handheld instrument for
	// identifying individual bodies (who is this character, what can they do:
	// the Team Builder); an EPHEMERIS is a table of predicted positions over
	// time, read as exact numbers off rows rather than off a model (the
	// Rotation Planner); an OBSERVATORY is the house of many instruments
	// (the eight Visualizers). ⚓ Settled with Nate 2026-08-14, reaffirmed
	// 2026-09-16. The fourth is what they are pointed at: the RADIANT is the
	// point in the sky a meteor shower's trails fan out from (the Tracker, whose
	// wishes are the meteors; ⚓ Nate 2026-12-13).
	//
	// `art` names the card's drawing in HERO_ART. ⚓ It carries no geometry:
	// each art is drawn on the plate's OWN artboard, so where a figure sits and
	// how big it reads are decided in Affinity. ⛔ The per-card x/y/w/h panels
	// that used to live here are gone with the placeholder plate — never bring
	// them back to nudge a figure; that edit belongs in the artwork.
	const tools = [
		{
			id: 'builder',
			title: 'Astrolabe',
			tool: m.chrome_team_builder(),
			path: '/builder',
			art: 'astrolabe'
		},
		{
			id: 'planner',
			title: 'Ephemeris',
			tool: m.chrome_rotation_planner(),
			path: '/planner',
			art: 'ephemeris'
		},
		{
			id: 'visualizers',
			title: 'Observatory',
			tool: m.chrome_visualizers(),
			path: '/visualizers',
			art: 'observatory'
		},
		{
			id: 'tracker',
			title: 'Radiant',
			tool: m.chrome_wish_tracker(),
			path: '/tracker',
			art: 'radiant'
		}
	] as const;

	// Start the ascend immediately on click, then defer the actual navigation
	// by two animation frames. The camera runs its own rAF loop, and a normal
	// click would commit the navigation in the same task — the destination
	// tool's mount/hydration flooding the main thread on frame 0 before the
	// climb even starts. Deferring lets the first camera frames present before
	// the mount work lands. (Open question, Nate judges on real hardware: the
	// GL camera IS main-thread rAF now, so a heavy-enough mount block mid-pan
	// can still drop frames — the shell stays unpainted through the climb,
	// which removed the dominant cost; OffscreenCanvas-in-a-worker is the
	// escalation if the residual mount flood reads as stutter.)
	function navigateToTool(event: MouseEvent, path: (typeof tools)[number]['path']) {
		// Leave modified clicks (open-in-new-tab/window, middle-click) to the
		// browser — only intercept a plain primary-button click.
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		event.preventDefault();
		startSceneTransition(path);
		requestAnimationFrame(() => requestAnimationFrame(() => goto(hrefTo(path))));
	}

	// Warm the tool on press intent: preload the route's code + data so the
	// heavy module fetch/parse is out of the transition window by the time the
	// click commits (the trace showed the mount flood is the front-half judder
	// source). preloadData dedupes and no-ops if already warm, so firing on
	// every pointerdown is safe.
	function warmTool(path: (typeof tools)[number]['path']) {
		preloadData(hrefTo(path)).catch(() => {});
	}
</script>

<!-- in: delayed to end just past camera settle on the descend (the shared
	 reveal timing — the returning world arrives, then its UI does); out:
	 starts immediately on the ascend so the cards clear during the gentle
	 first leg and only sky is on screen through the fast frames. Through
	 both, the sceneLayer WAAPI ride keeps the composition world-locked to
	 the camera, so the fade happens on a surface moving WITH the scene. -->
<div
	class="composition"
	style={plateVars}
	use:sceneLayer={'composition'}
	in:fade|global={{ duration: FADE_DURATION_MS, delay: revealDelayMs() }}
	out:fade|global={{ duration: FADE_OUT_MS }}
>
	<div class="composition-inner">
		<!-- The status line — "is this current?" answered ABOVE the cards, ONE
			 centred stack on the page's own axis (everything on the landing is
			 symmetric about the card group; a left/right split was tried and
			 was the one thing off-axis). The version in gold on its own line,
			 its fine print in the chrome's voice beneath — two lines BY DESIGN,
			 because one line of ~100 characters is the group's whole width at a
			 laptop and wraps mid-phrase the moment it is short of it. Renders ONLY while an entry is live
			 ($lib/landing/announcements.ts carries the rule and the expiry); an
			 empty slot is worse than none, a stale one is worse than empty. -->
		{#if announcements.length}
			<ul class="notices" aria-label={m.landing_announcements()}>
				{#each announcements as a (a.id)}
					<li class="notice">
						<span class="notice__text">{a.text}</span>
						{#each a.lines as line (line.parts.join())}
							{#snippet parts()}
								{#each line.parts as part, i (part)}
									{#if i > 0}<span class="notice__sep" aria-hidden="true">{SEP}</span>{/if}<span
										class="notice__part">{part}</span
									>
								{/each}
							{/snippet}
							{#if line.href === '/coverage'}
								<a
									class="notice__detail link link--quiet"
									href={hrefTo('/coverage')}
									onclick={(e) => openCoverage(e)}>{@render parts()}</a
								>
							{:else if line.href === '/builder'}
								<a
									class="notice__detail link link--quiet"
									href={hrefTo('/builder')}
									onclick={(e) => navigateToTool(e, '/builder')}>{@render parts()}</a
								>
							{:else}
								<span class="notice__detail">{@render parts()}</span>
							{/if}
						{/each}
					</li>
				{/each}
			</ul>
		{/if}

		<nav class="heroes" aria-label={m.landing_critcalc_tools()}>
			{#each tools as tool (tool.id)}
				{@const art = HERO_ART[tool.art]}
				<a
					class="hero"
					href={hrefTo(tool.path)}
					onpointerdown={() => warmTool(tool.path)}
					onkeydown={(e) => e.key === 'Enter' && warmTool(tool.path)}
					onclick={(e) => navigateToTool(e, tool.path)}
				>
					<!-- One artboard, painted back to front: a dark GLASS interior
						 (⚓ Nate 2026-09-16 — the toplight is gone; the fill is denser
						 than the site's other glass because the landing scene is bright
						 and carries no dim), then the figure's decorative rings, the
						 figure itself in full gold, and the card's inner line LAST so
						 the border sits over everything. No outer edge: the near-opaque
						 glass seats itself against the sky. Every gold thing on the
						 card is ONE color at different alphas, so the drawing reads
						 as one set — heroArt.ts says why none of that paint is in the
						 data.

						 The art needs no placement: each figure is drawn on a copy of
						 this same 511 × 919 plate, so its own coordinates say where it
						 sits. ⚠️ fill-rule is evenodd for the whole tree — the rings
						 and the inner line are two-contour bands. -->
					<svg class="hero__plate" viewBox={PLATE_VIEWBOX} aria-hidden="true" focusable="false">
						<path class="plate-fill" d={PLATE_BACK} />
						{#each art as layer (layer.role)}
							<path class="art art--{layer.role}" d={layer.d} />
						{/each}
						<path class="plate-line" d={PLATE_LINE} />
					</svg>
					<!-- The phone's shorter plate (heroArt.ts), shown by CSS alone, so
						 the first paint is right on any screen. -->
					<svg
						class="hero__plate hero__plate--phone"
						viewBox={PLATE_VIEWBOX_PHONE}
						aria-hidden="true"
						focusable="false"
					>
						<path class="plate-fill" d={PLATE_BACK_PHONE} />
						{#each art as layer (layer.role)}
							<path class="art art--{layer.role}" d={layer.d} />
						{/each}
						<path class="plate-line" d={PLATE_LINE_PHONE} />
					</svg>

					<!-- Label block: the plate's 108–152 band (60%–84%), under the art.
						 Kicker (the tool's real name) → the site's centre-mark rule → the
						 poetic name. The kicker is gold, the name is not — the site's own
						 rule that gold names a BLOCK, never a word. The rule belongs to
						 the ARTWORK (the outer ring's color), not to the label. -->
					<span class="hero__label">
						<span class="hero__kicker">{tool.tool}</span>
						<span class="hero__rule"><HRule variant="center" /></span>
						<span class="hero__name">{tool.title}</span>
					</span>
				</a>
			{/each}
		</nav>
	</div>
</div>

<style>
	.composition {
		/* Single source of truth for hero card geometry.
		   Brand mark and heroes derive their horizontal extent from these,
		   so any change to height/aspect/gap ripples through automatically.

		   The proportion is now the ARTWORK'S — 511 × 919 (1:1.7984), straight
		   off heroArt.ts's PLATE_VIEWBOX. It lands within a pixel of the 1:1.8
		   that was DERIVED from the phone (`docs/rounds/landing-card-round.md`:
		   three cards across a 360px viewport with 16px gutters and 10px gaps
		   leaves 102px per card, and the art + two-line label block need 172px
		   of height — 1:1.69 with zero slack, plus ~7% air), so every size that
		   derivation quotes still holds. Height-driven so the clamp is in the
		   axis that decides legibility: a 900px-tall laptop gets a 414 × 230
		   card, the max clamp 480 × 267, and the group settles ~880px wide on a
		   1440 screen.
		   ⚠ Written as literals because they have to reach calc() and
		   aspect-ratio, which the TS constants cannot — re-copy PLATE_W/PLATE_H
		   here if a redraw ever changes the artboard. */
		--plate-w: 511;
		--plate-h: 919;
		--card-h-tall: clamp(17rem, 46vh, 30rem);
		/* FOUR ACROSS, and where the window is narrow the WIDTH binds: whatever
		   the columns and their gaps can have of the viewport inside a 16px
		   gutter each side. 🎛️ --cols is the arrangement, and every
		   size below follows them; the phone query sets its own. */
		--cols: 4;
		--card-w: min(
			calc(var(--card-h-tall) * var(--plate-w) / var(--plate-h)),
			calc((100vw - 2rem - (var(--cols) - 1) * var(--gap)) / var(--cols))
		);
		--card-h: calc(var(--card-w) * var(--plate-h) / var(--plate-w));
		--gap: clamp(1rem, 2.6vw, 2.5rem);
		--group-w: calc(var(--cols) * var(--card-w) + (var(--cols) - 1) * var(--gap));
		--group-h: var(--card-h);
		/* The air between the doors and the band that captions them. */
		--caption-gap: 1.5rem;
		/* 🎛️ Where the card group's CENTRE sits, top to bottom — the cards and
		   the band under them both read it (see .heroes for the 46%). */
		--group-y: 46%;
		--label-top: var(--label-top-base);
		--label-h: var(--label-h-base);
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		/* Composition only mounts at the landing route (panY = 0), so its rest
		   state is always translateX(-50%) — set here as a static default so
		   the first paint after SSR is already centered. The sceneLayer action
		   overrides this with `translate(-50%, 0dvh)` (equivalent) at mount,
		   and WAAPI drives the transform from there during pans. */
		transform: translateX(-50%);
		width: var(--group-w);
		will-change: transform, opacity;
	}

	/* Counter-parallax layer. Fills .composition (inset:0) so the brand mark and
	   heroes anchor exactly as before; the parallax controller writes a small
	   opposing translate here each frame. Identity transform when parallax is off
	   (touch / reduced-motion / mid-transition). */
	.composition-inner {
		position: absolute;
		inset: 0;
		transform: translate3d(0, 0, 0);
		will-change: transform;
	}

	.heroes {
		position: absolute;
		/* Vertically: the cards sit a little above centre so the GROUPING —
		   cards plus the status band under them (~86px: gap + two lines) — is
		   what centres. Between chrome and footer the frame's centre is 50%;
		   the composite's centre is the cards' + 43px, so 46% puts it at ~51%
		   on a 900px frame, and the bottom points land ~69% down, past the
		   horizon at ~63%, so the cards still stand on the ground. ↻ 50% was
		   right with the band ABOVE (⚓ Nate moved it below, 2026-09-16); the
		   portrait composition is a separate item. */
		top: var(--group-y);
		transform: translateY(-50%);
		left: 0;
		right: 0;
		height: var(--group-h);
		display: grid;
		grid-template-columns: repeat(var(--cols), var(--card-w));
		grid-auto-rows: var(--card-h);
		gap: var(--gap);
	}

	/* The card is a frame around a plate, not a box: no background, no border
	   and no radius of its own — the SVG silhouette IS the shape, and the
	   element is only the hit target and the label's positioning context.

	   Note what is NOT here: a filter. A drop-shadow bloom is the obvious way
	   to make these glow on hover, and it is exactly the cost we took out of
	   the chrome — a filter on a hovered element promotes it and re-rasterizes
	   the whole card each frame. Everything below is paint on shapes that were
	   going to be painted anyway. */
	.hero {
		/* ⚓ HOVER LIGHTS THE CARD'S GOLD (⚓ Nate 2026-09-21). Everything gold
		   that is the card's own CONTENT — the silhouette, the kicker and its
		   rule — steps a rung UP the ramp to --hero-lit. The two things that
		   are not content rise in DENSITY instead: the chrome name from .85 to
		   full, and the inner line --inset-line-quiet → --inset-line, staying
		   on the accent rung so the frame never competes with what it frames.
		   ⚓ The figure rests at FULL strength — it is the card's subject, so
		   it is LIT rather than faded, and its whole answer is the hue.
		   ↻ 2026-09-30 (⚓ Nate): the label's rule left this set — it is the
		   HRule centre mark in the outer ring's color now, and like the rings
		   it does not answer hover.
		   ⚓ THE RINGS DO NOT MOVE (⚓ Nate). They are the artwork's fixed
		   decorative ladder — they exist to balance a sparse drawing by filling
		   its empty middle, so they belong to the figure's WEIGHT, not to the
		   card's state. Lighting them too would read as the whole card
		   brightening, which is the placeholder's gesture from when there were
		   only two gold things on it.
		   ⚠ The line's two ends are ROLES, not numbers, and both carry alpha at
		   :root on purpose — the card is glass over an unknown ground (app.css,
		   § the night stop). */
		--ink-figure: var(--accent);
		/* The label block's .85 as PAINT, one stop per color in it, because
		   there is no single fill a text block can carry an alpha on.
		   ⛔ No color here may wear a second mix — a color-mix fed by a
		   color-mix crashes WebKit. ⚠ EVERY end mixes
		   a var that resolves to a LITERAL, which is what keeps that true:
		   --accent is gold-400, --hero-lit is gold-300, --chrome is #ffffff. */
		--ink-kicker: color-mix(in srgb, var(--accent) 85%, transparent);
		--ink-name: color-mix(in srgb, var(--chrome) 85%, transparent);

		position: relative;
		height: var(--card-h);
		aspect-ratio: var(--plate-w) / var(--plate-h);
		min-width: 0;
		display: block;
		text-decoration: none;
		color: var(--chrome);
		/* Hover lifts the card by exactly 1px — barely there, and that is the
		   point. The lighting change is what reads; the travel is only there so
		   the card feels answerable to the cursor. Transform + paint alpha only,
		   so the whole hover is compositor work plus a repaint of the plate. */
		transform: none;
		/* ⚠⚠ PROMOTED ON PURPOSE — this is a SAFARI fix (⚓ Nate saw it live,
		   2026-09-21). The card is a great deal of fine vector detail now, and
		   through the 1px lift WebKit was re-rasterizing all of it at each new
		   sub-pixel offset: every gold stroke crawls on its own, which reads as
		   the whole card dancing. Promoting it hands the translate to the
		   compositor, so the artwork rasterizes ONCE and is then just moved.
		   ⛔ Never promote .hero__plate instead. A promoted CHILD of a
		   transform-animated parent gets positioned at ROUNDED coordinates —
		   that is the same snapping this exists to cure, and it would move the
		   artwork relative to the label besides.
		   ⚠ Translate only, never scale, so nothing ever resamples; and three
		   cards is three textures, which is why this is affordable here and
		   would not be on a roster grid. */
		will-change: transform;
		/* Only the transform animates HERE. The alpha knobs are plain
		   unregistered custom properties, so they switch instantly — what eases
		   is each child's own paint property, which sees a new computed value
		   and runs its own transition. Declaring them here would do nothing. */
		transition: transform var(--t-snap);
	}

	.hero:hover,
	.hero:focus-visible {
		--ink-figure: var(--hero-lit);
		--ink-kicker: var(--hero-lit);
		--ink-name: var(--chrome);
		transform: translateY(-1px);
		outline: none;
	}

	.hero:hover .plate-line,
	.hero:focus-visible .plate-line {
		fill: var(--inset-line);
	}

	.hero__plate {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		/* ⚠ LOAD-BEARING, and inherited by every path below. The rings and the
		   inner line are two-contour bands; under nonzero, contours wound the
		   same way fill solid and the band becomes a disc. The exports declare
		   it at their own root, so this matches the drawing. (The older, much
		   simpler silhouettes measured identical either way — that note does
		   not transfer to this artwork.) */
		fill-rule: evenodd;
	}

	/* Dark glass, denser than the site's panels (.58) and wells (.45): the
	   landing scene is bright and wears no dim, so the card needs to be nearly
	   opaque to hold gold text, while a tenth of the sky (and the odd star)
	   still carries through to place it IN the scene rather than on it.
	   Flat, not a ramp — WebKit renders a long gradient at 8 bit with no
	   dithering and bands it, and grain was tried and rejected on sight (reads
	   as paper stock at card scale). The toplight that used to sit over this
	   is gone by Nate's call, 2026-09-16. */
	.plate-fill {
		fill: var(--glass-plate);
	}

	/* The inset frame in gold — the same idea as `--inset-line` on a panel,
	   carried further because on the card it IS the border. ⚓ A drawn BAND
	   now, not a stroke, which is what retired the old INSET_TRANSFORM: the
	   hairline gap is even because Nate drew it even, not because a per-axis
	   scale was solved for one proportion. */
	.plate-line {
		fill: var(--inset-line-quiet);
		transition: fill var(--t-snap);
	}

	/* The figure and its rings, all one gold at four alphas. ⚓ The rings are a
	   fixed decorative ladder — they balance a sparse drawing by filling the
	   empty middle, so they belong to the ARTWORK's weight, not to the card's
	   state, and nothing about hover or focus touches them. */
	.art {
		fill: var(--accent);
	}

	.art--outer-ring {
		fill-opacity: 0.09;
	}

	.art--middle-ring {
		fill-opacity: 0.06;
	}

	.art--inner-ring {
		fill-opacity: 0.03;
	}

	/* The figure is the one part of the drawing that answers the cursor, and
	   it answers in HUE rather than alpha — it carries no fill-opacity at all,
	   resting at full --accent and stepping a rung up on hover.
	   ⚠ Compound selector: a lone modifier TIES with .art on specificity and
	   would be left to source order, the same trap as .panel--paper. */
	.art.art--figure {
		fill: var(--ink-figure);
		transition: fill var(--t-snap);
	}

	.hero__label {
		position: absolute;
		/* The 104–151 band of the plate's 180: under the art, above the bottom
		   point, centred on the straight-sided flank. */
		top: var(--label-top);
		height: var(--label-h);
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.45em;
		padding: 0 8%;
		text-align: center;
		/* ⛔ NO OPACITY HERE, AND NONE ON ITS CHILDREN — each color carries
		   its own alpha in the paint (--ink-* on .hero) and rises with the
		   figure on hover. This block was element opacity .85 with the rule's
		   .6 nested inside it: two stacked rasterization units inside a card
		   the parallax controller re-places every frame the pointer moves.
		   ⚠ That is the sub-pixel law's case, and it is NOT only a hover-time
		   one, as the note that used to sit here claimed. */
	}

	/* Small, wide-tracked and gold — the tool's real name, read on the way to
	   the poetic one. Both label sizes follow the CARD, not the viewport: the
	   card is what the text has to fit, and it is 102px wide on a phone and
	   267 at the max clamp. The kicker is allowed to wrap ("ROTATION PLANNER"
	   runs out of card below a ~150px plate) — and when space runs out it
	   drops DECORATION, never meaning: below `compact` it loses its wide
	   tracking first (⚓ `docs/rounds/landing-card-round.md`). */
	.hero__kicker {
		/* Small caps in the body face, not mono (⚓ Nate 2026-09-21).
		   ⚠ The body face is VARIABLE, so --fw-semibold is a REAL 600 here.
		   The pair was mono at --fw-bold, where 700 quietly FOLDED to the
		   static cut's 600 — moving to Plex Sans is what makes the weight the
		   one that was asked for. (app.css § the weight ladder.) */
		font-family: var(--font-body);
		font-size: var(--kicker-fs, clamp(0.5rem, calc(var(--card-w) * 0.048), var(--fs-sm)));
		font-weight: var(--fw-semibold);
		letter-spacing: var(--ls-wider);
		line-height: var(--lh-tight);
		text-transform: uppercase;
		color: var(--ink-kicker);
		transition: color var(--t-snap);
	}

	/* `compact` — 40rem, $lib/breakpoints.ts (custom properties do not work
	   in media queries, so the literal is written here and cites the table). */
	@media (max-width: 40rem) {
		.hero__kicker {
			letter-spacing: var(--ls-wide);
		}
	}

	.hero__plate.hero__plate--phone {
		display: none;
	}
	/* ⚓ ON A PHONE THE CARDS STAND TWO BY TWO (Nate 2026-12-16: four across
	   leaves each 82px at 390, and "Observatory" runs out of its card), and
	   the horizon crosses the lower pair at the same place on every screen
	   (Nate: the iPhone SE's balance, everywhere): --horizon-cross of the way
	   down the card. --horizon-y is the scene layout's own (its distance from
	   the BOTTOM, the same plate maths the renderer runs), so this is exact
	   from the first paint, with no script. ⚠ The scene is 100lvh tall and
	   this page 100dvh, so the horizon is measured in lvh: with Safari's bars
	   showing, the two differ by the bars.

	   The card is the shorter phone plate (heroArt.ts), without the label's
	   rule (Nate), so it reaches toward the screen's edges. It is the smallest
	   of three sizes: what the width holds, what fits between the bar and the horizon, and what leaves room for the
	   band and the footer. `compact` — 40rem, $lib/breakpoints.ts. */
	@media (max-width: 40rem) {
		.composition {
			--cols: 2;
			--horizon-cross: 0.53; /* 🎛️ down the lower card, 0 its top and 1 its tip */
			--plate-h: var(--plate-h-phone);
			--label-top: var(--label-top-phone);
			--label-h: var(--label-h-phone);
			--gap: 0.75rem; /* 🎛️ between the cards, and between the rows' points (Nate) */
			--top-air: 0.75rem; /* 🎛️ between the bar and the upper pair's points */
			--below: 10.5rem; /* the band, its gap, and the footer */
			--caption-gap: 1rem;
			/* 🎛️ The floor is for the smallest phones, whose cards are ~90px wide. */
			--name-fs: clamp(0.8rem, calc(var(--card-w) * 0.1), 1.5rem);
			--kicker-fs: clamp(0.5rem, calc(var(--card-w) * 0.06), var(--fs-sm)); /* 🎛️ */

			--top-edge: calc(var(--ui-bar-h) + var(--top-air));
			--group-h: calc(2 * var(--card-h) + var(--gap));
			--card-h-tall: min(
				(100lvh - var(--horizon-y) - var(--top-edge) - var(--gap)) / (1 + var(--horizon-cross)),
				(100dvh - var(--top-edge) - var(--gap) - var(--below)) / 2
			);
			/* The horizon's place, or higher where the band would meet the footer. */
			--group-y: calc(
				min(
						100lvh - var(--horizon-y) + (1 - var(--horizon-cross)) * var(--card-h),
						100% - var(--below)
					) -
					var(--group-h) / 2
			);
		}
		.hero__plate:not(.hero__plate--phone),
		.composition .hero__rule {
			display: none;
		}
		.hero__plate.hero__plate--phone {
			display: block;
		}
		/* The band is wider than the pair of cards: the screen less its gutters.
		   ⚠ Compound, because .notices' own rule comes later in this file. */
		.composition .notices {
			left: 50%;
			right: auto;
			width: calc(100vw - 2rem);
			transform: translateX(-50%);
		}
	}

	/* The label's rule: the site's centre-mark HRule (⚓ Nate 2026-09-30) —
	   decorative ink like the rings, so like them it never answers hover.
	   ⚠ OPAQUE — `--hero-rule` (app.css) says why.
	   Width: the mark is 28px, so the rule needs room for a line either side
	   on the 102px phone card. */
	.hero__rule {
		display: block;
		width: 52%;
		--rule-tint: var(--hero-rule);
	}

	.hero__name {
		font-family: var(--font-display);
		font-size: var(--name-fs, clamp(0.8rem, calc(var(--card-w) * 0.095), 1.5rem));
		font-weight: var(--fw-semibold);
		letter-spacing: var(--ls-tight);
		line-height: var(--lh-tight);
		color: var(--ink-name);
		transition: color var(--t-snap);
		/* All four names are single words, so nothing wraps; the label's own
		   padding is the only constraint they need. */
		max-width: 100%;
	}

	/* ── The status band under the doors ─────────────────────────────────────
	   Hangs off the card group's own bottom edge (its centre is at 46%, its
	   half-height is --group-h / 2), so it travels with the cards through every
	   clamp. ↻ It sat above them for a cut; below, on the ground, it reads as
	   the doors' footing rather than their lintel. Plex Sans in sentence case with NORMAL tracking — the wide
	   tracking belongs to the uppercase kickers, and on body text it read
	   loose. The ladder: names 22 Bitter semibold → status 16 sans → kickers
	   11 mono. ↻ A tagline under the doors was cut 2026-09-16 (⚓ Nate: it
	   fits the OG card, the landing does not need it — if a sentence is ever
	   needed here it should be a different one). */
	.notices {
		position: absolute;
		left: 0;
		right: 0;
		top: calc(var(--group-y) + var(--group-h) / 2 + var(--caption-gap));
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.5rem;
	}

	/* A BAND that fades to nothing at both ends (⚓ Nate: a boxed band walled
	   the cards in and took from the scene). Well glass (.45) — a step lighter
	   than the cards' plate, so the cards stay the densest thing on the page —
	   with NO edge at all: no hairline, no radius. It is exactly the group's
	   width (⚓ Nate) and MASKED over its outer 15% each side, so the glass
	   dissolves toward the first and third card's outer edges; the plateau is
	   ~70% of the group, about the width of the longer line, so the text sits
	   on solid glass. A mask rather than a gradient fill so the fade is one
	   ramp on one alpha (the scrollFade rule). */
	.notice {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15em;
		padding: 0.6rem 1rem;
		background: var(--glass-well);
		mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
		font-family: var(--font-body);
		font-size: var(--fs-xl);
		line-height: var(--lh-snug);
		text-align: center;
		color: var(--chrome);
	}

	/* The fact is gold and a weight up; the fine print recedes. */
	/* ⚓ The headline a rung ABOVE its lines — 18 over 16 (14 over 12 on a
	   phone) — so the band reads as a title with fine print (Nate 2026-10-18). */
	.notice__text {
		font-size: var(--fs-2xl);
		font-weight: var(--fw-medium);
		color: var(--accent);
		white-space: nowrap;
	}

	.notice__detail {
		opacity: 0.75;
		text-wrap: balance;
	}

	/* `compact` — 40rem, $lib/breakpoints.ts. The card names are ~13px on a
	   phone, so the captions step down to stay subordinate to them. */
	@media (max-width: 40rem) {
		.notice {
			font-size: var(--fs-lg);
		}
		/* 🎛️ Headline 14 over fine print 12 — the desktop's one-rung step (⚓
		   Nate 2026-10-18: the band's text outweighed the card names, ~13px on
		   a phone). ↻ With the Theater (2026-11-11) the endgame line no longer
		   fits one row at 320 and wraps after a dot (`SEP`), balanced. */
		.notice__text {
			font-size: var(--fs-lg);
		}
		.notice__detail {
			font-size: var(--fs-md);
		}
	}
	/* Wide: a part never breaks inside itself; the line wraps between parts. */
	.notice__part {
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: reduce) {
		.hero,
		.hero:hover,
		.hero:focus-visible {
			transform: none;
		}
	}
</style>
