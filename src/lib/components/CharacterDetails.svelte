<script lang="ts">
	import { hrefTo, routeOf } from '$lib/i18n/paths';
	import { page } from '$app/state';
	import { feedbackToolForPath } from '$lib/feedback';
	import ReportLink from '$lib/components/ReportLink.svelte';
	import { openCoverage } from '$lib/coverage/openCoverage';
	import { getCharacterIndexEntry } from '$lib/data/characterLookup';
	import { getLoadedCharacter, loadCharacter } from '$lib/data/characterData';
	import { constellations, ownership, loadout } from '$lib/stores';
	import { library } from '$lib/library.svelte';
	import LoadoutPanel from '$lib/components/LoadoutPanel.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import { elementColors, type ElementKey } from '$lib/utils/elementColors';
	import {
		deriveCharacterCapabilities,
		type DerivedCapability
	} from '$lib/capabilities/deriveCapabilities';
	import type { ConMode } from '$lib/capabilities/facets';
	import { conCapFor } from '$lib/capabilities/facets';
	import {
		KIND_LABEL,
		KIND_ORDER,
		TARGET_LABEL,
		capDetailText,
		caveatText
	} from '$lib/capabilities/capabilityText';
	import type { Snippet } from 'svelte';
	import Msg from '$lib/components/Msg.svelte';
	import { m } from '$lib/paraglide/messages';
	import { abilityName } from '$lib/i18n/abilityNames';
	import { factionBonusName } from '$lib/i18n/gameNames';

	/**
	 * A CHARACTER'S DETAILS, the body without a shell (inspector round,
	 * 2026-10-23). Lifted out of `DetailCard` so the Planner's inspector pane and
	 * the modal both tools open read ONE component: the same character can never
	 * say two things in two places. The shell owns the header, the close and the
	 * ground; this owns everything below the header.
	 *
	 * ⚠ The `dc-` class names stayed with the markup, so the e2e locators that
	 * reach into the modal (`.dc-panel .dc-caps`) still find it there.
	 */
	let {
		id,
		conMode,
		defaultBuild = true,
		rotationNote = !defaultBuild,
		compact = false,
		rotationLevel,
		rosterLine = true,
		onLeave,
		afterRoster
	}: {
		id: string;
		conMode: ConMode;
		/** The roster's Layer-1 loadout, editable (the Team Builder) — see
		 *  DetailCard's note on the prop's history. */
		defaultBuild?: boolean;
		/** The Planner's "for this rotation only" pointer to the bench. Defaults
		 *  to the old rule (shown wherever the default build is not). */
		rotationNote?: boolean;
		/** A narrow column (the inspector pane): capability rows stack. */
		compact?: boolean;
		/** The level the ROTATION draws this character at (the Planner's
		 *  inspector, 2026-10-28). Given, it leads the card and the capabilities
		 *  lock against it; the roster's own level drops to a secondary line, since
		 *  the timeline beside it can draw a level the roster does not hold. */
		rotationLevel?: number;
		/** The roster line, hidden where there is no roster to speak of
		 *  (Theorycraft). */
		rosterLine?: boolean;
		/** Called before a link here takes the reader elsewhere — the modal
		 *  closes behind Edit in Roster and See coverage. */
		onLeave?: () => void;
		/** Rendered at the end of the roster section (the inspector's notes). */
		afterRoster?: Snippet;
	} = $props();

	const entry = $derived(getCharacterIndexEntry(id));
	const color = $derived(
		(elementColors[(entry?.element ?? 'none') as ElementKey] ?? elementColors.none).main
	);

	// Full payload — lazy chunk, reactive once landed.
	$effect(() => {
		void loadCharacter(id);
	});
	const data = $derived(getLoadedCharacter(id));

	const myCon = $derived($constellations[id] ?? 0);
	const myOwnership = $derived($ownership[id]);

	const viewCon = $derived(rotationLevel ?? conCapFor(conMode, myCon));
	const leadsWithRotation = $derived(rotationLevel !== undefined && !entry?.noConstellations);

	// Full provenance derivation, client-side from the loaded payload — the same
	// brain as the build-time index, so badges and card can never disagree.
	const capabilities = $derived(data ? deriveCharacterCapabilities(data).capabilities : []);
	const sortedCaps = $derived(
		[...capabilities].sort(
			(a, b) =>
				KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
				a.minConstellation - b.minConstellation
		)
	);

	// Convention (settled 2026-05-12): the planner hides locked effects; the
	// Team Builder shows everything with a locked badge.
	const locked = (cap: DerivedCapability) => cap.minConstellation > viewCon;

	function sectionLabel(cap: DerivedCapability): string {
		const { section, abilityName: english, variant } = cap.source;
		if (section === 'factionBonus')
			return m.tb_name_team_bonus({ name: factionBonusName(english) });
		const label = variant ? `${english} (${variant})` : english;
		const name = data ? abilityName(data.id, label) : label;
		if (section === 'passive') return m.tb_name_passive({ name });
		return name;
	}

	// Timing reference — skill/burst rows.
	const castAbilities = $derived(
		(data?.abilities ?? []).filter((a) => a.abilityType === 'skill' || a.abilityType === 'burst')
	);

	/**
	 * "See coverage" opens the About overlay (or the menu state's Coverage), and
	 * a modal host CLOSES behind it, as it does for "Edit in Roster". Closed only
	 * when the overlay actually opened (a ⌘-click is left to open its new tab).
	 *
	 * ⚠ Bound as onclickCAPTURE: out of the app root, a delegated onclick runs
	 * only at `document`, AFTER SvelteKit's router has taken the click at
	 * <html> and navigated to /coverage. A capture handler sits on the anchor
	 * itself, so openCoverage's preventDefault lands first.
	 */
	function seeCoverage(e: MouseEvent) {
		if (!entry) return;
		openCoverage(e, [entry.id]);
		if (e.defaultPrevented) onLeave?.();
	}
</script>

<div class="dc-body" class:dc-body--compact={compact} style:--el-color={color}>
	{#if entry && !entry.curated}
		<!-- ⚠ onclickCAPTURE, not onclick — see seeCoverage. -->
		{#snippet link(text: string)}<a
				class="link dc-stub-link"
				href="{hrefTo('/coverage')}?c={entry.id}"
				onclickcapture={seeCoverage}>{text}</a
			>{/snippet}
		{#if entry.caps.length === 0}
			<p class="dc-stub-note">
				<Msg parts={m.tb_kit_not_yet_curated_capability_data.parts()} tags={{ link }} />
			</p>
		{:else}
			<p class="dc-stub-note">
				<Msg parts={m.tb_capabilities_below_are_complete_frame.parts()} tags={{ link }} />
			</p>
		{/if}
	{/if}

	<!-- ── Your roster ────────────────────────────────────── -->
	<!-- ⚓ READ-ONLY (lineups design §11.6 item 2): the Library's Roster tab is
	     the one place the roster is edited, so details in both tools say what
	     it holds and link there, arriving on this character. -->
	<!-- " · C2" is notation, the same in every language. -->
	{#snippet rosterState()}{#if myOwnership === 'owned'}<Mark name="check" size={13} />
			{m.tb_owned_b62f()}{#if !entry?.noConstellations}{` · ${m.con_c_n({ n: myCon })}`}{/if}{:else if myOwnership === 'wishlist'}<Mark
				name="wish"
				size={13}
				filled="solid"
			/>
			{m.tb_on_your_wishlist()}{:else}{m.tb_not_owned_ffff()}{/if}{/snippet}
	{#snippet editInRoster(cls: string)}
		<button
			class={cls}
			onclick={() => {
				// ⚠ Read the id BEFORE leaving: props are live, and a modal host
				// clears the one this card was opened with.
				const target = id;
				onLeave?.();
				library.openRoster(target);
			}}>{m.tb_edit_in_roster()}</button
		>
	{/snippet}
	{#if leadsWithRotation}
		<!-- The level the timeline draws (the bench card's picker), and the
		     roster's only as an aside: the two differ for a character you don't
		     own, and inside a Theorycraft copy. -->
		<section>
			<p class="kicker">{m.tb_this_rotation()}</p>
			<!-- C2; Chinese writes 2命 (m.con_c_n). -->
			<p class="dc-roster"><span class="dc-roster-state">{m.con_c_n({ n: viewCon })}</span></p>
			{#if rosterLine}
				<p class="dc-roster-aside">
					<span class="dc-roster-state">{m.tb_your_roster_d858()} {@render rosterState()}</span>
					· {@render editInRoster('link link--quiet')}
				</p>
			{/if}
		</section>
	{:else if rosterLine}
		<section>
			<p class="kicker">{m.tb_your_roster_7d53()}</p>
			<p class="dc-roster">
				<span class="dc-roster-state">{@render rosterState()}</span>
				{@render editInRoster('btn btn--sm')}
			</p>
			{#if rotationNote}
				<p class="note dc-note">
					{m.tb_to_set_this_character_s_constellation()}
				</p>
			{/if}
			<!-- The roster's LOADOUT (Layer 1), beside its constellation (lineups
		     design §2.1): it was editable only through the bench, and the Team
		     Builder has no bench any more. Same panel the bench opens; writes
		     land in the roster, where a rotation's own picks fall back to it. -->
			{#if defaultBuild}
				<p class="kicker dc-build-kicker">{m.tb_default_build()}</p>
				<LoadoutPanel
					loadoutEntry={$loadout[id] ?? {}}
					weaponType={entry?.weapon}
					elementColor={color}
					onSetArtifact={(setId) => loadout.setArtifact(id, setId)}
					onSetWeapon={(weaponId, r) => loadout.setWeapon(id, weaponId, r)}
					onSetRefinement={(r) => loadout.setWeapon(id, $loadout[id]?.weaponId, r)}
				/>
			{/if}
		</section>
	{/if}

	{@render afterRoster?.()}

	<!-- ── Capabilities ───────────────────────────────────── -->
	<section>
		<p class="kicker">{m.tb_capabilities_ca09()}</p>
		{#if !data}
			<p class="note dc-note">{m.tb_loading_kit_data()}</p>
		{:else if sortedCaps.length === 0}
			<p class="note dc-note">
				{entry?.curated
					? m.tb_nothing_team_facing_derives_from_this_b3c5()
					: m.tb_nothing_team_facing_derives_from_this_5b77()}
			</p>
		{:else}
			<ul class="dc-caps">
				{#each sortedCaps as cap, i (i)}
					<li class="dc-cap" class:dc-cap--locked={locked(cap)}>
						<span class="dc-cap-kind"
							>{(cap.kind === 'buff' || cap.kind === 'resShred' || cap.kind === 'infuse') &&
							cap.detail
								? m.tb_kind_detail({
										kind: KIND_LABEL[cap.kind] ?? cap.kind,
										detail: capDetailText(cap.kind, cap.detail)
									})
								: (KIND_LABEL[cap.kind] ?? cap.kind)}</span
						>
						<span class="dc-cap-src">
							{sectionLabel(cap)}
							{#if cap.target}· {TARGET_LABEL[cap.target] ?? cap.target}{/if}
							{#if cap.via === 'tag'}
								<span class="dc-cap-tagged" title={m.tb_marked_on_the_ability_but_target_scaling()}
									>{m.tb_tagged()}</span
								>
							{/if}
						</span>
						<!-- C2; Chinese writes 2命 (m.con_c_n). -->
						<span class="dc-cap-gate">
							{#if cap.minConstellation > 0}
								<span class="dc-gate-chip" class:dc-gate-chip--locked={locked(cap)}
									>{m.con_c_n({ n: cap.minConstellation })}{#if locked(cap)}<Mark
											name="gated"
											size={11}
										/>{/if}</span
								>
							{:else}
								<span class="dc-gate-chip dc-gate-chip--base">{m.con_c_n({ n: 0 })}</span>
							{/if}
						</span>
						{#if cap.caveats.length > 0}
							<span class="dc-cap-caveats"
								>{[...new Set(cap.caveats.map(caveatText))].join(' · ')}</span
							>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<!-- ── Timing reference ───────────────────────────────── -->
	{#if data && castAbilities.length > 0}
		<section>
			<p class="kicker">{m.tb_timing_reference()}</p>
			<table class="dc-timing">
				<tbody>
					{#each castAbilities as ability (ability.id)}
						<tr>
							<td class="dc-timing-slot">{ability.abilityType === 'skill' ? 'E' : 'Q'}</td>
							<td class="dc-timing-name">{abilityName(data.id, ability.name)}</td>
							<td class="dc-timing-val">
								{#if 'cooldown' in ability && ability.cooldown}<span class="dc-timing-part"
										>{m.tb_cooldown_s_cooldown({ seconds: ability.cooldown })}</span
									>{/if}
								{#if 'charges' in ability && ability.charges && ability.charges > 1}
									<span class="dc-timing-part"
										>{m.tb_charges_charges({ count: ability.charges })}</span
									>{/if}
								{#if 'energyCost' in ability && ability.energyCost}
									<span class="dc-timing-part"
										>{m.tb_energycost_energy({ cost: ability.energyCost })}</span
									>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/if}

	<!-- The feedback form, opened on its character section: the name as this
	     card titles it and the constellation the card reads at. -->
	<p class="dc-report">
		<ReportLink
			class="link"
			prefill={{
				category: 'character',
				tool: feedbackToolForPath(routeOf(page.url)),
				character: entry?.displayName ?? id,
				constellation: entry?.noConstellations ? undefined : viewCon,
				includeTech: true
			}}>{m.tb_something_not_right_with_this_character()}</ReportLink
		>
	</p>
</div>

<style>
	.dc-body {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}
	.dc-body section {
		min-width: 0;
	}
	.dc-build-kicker {
		margin-top: 1rem;
	}
	.dc-report {
		margin: 0;
		font-size: var(--fs-sm);
		color: var(--muted);
	}
	.dc-stub-link {
		white-space: nowrap;
	}
	.dc-stub-note {
		margin: 0;
		padding: 0.55rem 0.7rem;
		border-radius: 3px;
		/* ↻ 2026-08-11: --ui-danger, not --el-geo-main. This note reports the SAME
		   fact the ∅ marker does — frame timing isn't curated — and the
		   dire-retirement round settled that as a DATA-QUALITY state rather than a
		   domain color. It was wearing a borrowed element token; now the note and
		   the mark that summarises it speak with one voice.
		   ↻ 2026-08-12: and that one voice is now --ui-provisional. The 08-11 move
		   settled state-over-domain; this one settles WHICH state, now that the
		   family has a value for "incomplete" that isn't "wrong". */
		border: 1px solid color-mix(in srgb, var(--ui-provisional) 40%, transparent);
		background: var(--ui-provisional-soft);
		font-size: var(--fs-md);
		line-height: var(--lh-normal);
		color: var(--text);
	}

	/* ── Your roster (read-only) ───────────────────────────────── */
	.dc-note {
		margin-top: 0.5rem;
		font-size: var(--fs-md);
	}
	.dc-roster {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		margin: 0;
	}
	.dc-roster-aside {
		margin: 0.35rem 0 0;
		font-size: var(--fs-sm);
		color: var(--muted);
	}
	.dc-roster-aside .dc-roster-state {
		font-size: inherit;
	}
	.dc-roster-state {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: var(--fs-md);
	}

	/* ── Capabilities list ────────────────────────────────────── */
	.dc-caps {
		list-style: none;
		margin: 0.55rem 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.dc-cap {
		display: grid;
		grid-template-columns: minmax(108px, auto) minmax(0, 1fr) auto;
		gap: 0.15rem 0.7rem;
		align-items: baseline;
		padding: 0.45rem 0.6rem;
		border-radius: 3px;
		background: var(--fill-rest);
		font-size: var(--fs-lg);
	}
	.dc-cap--locked {
		opacity: 0.5;
	}

	.dc-cap-kind {
		font-weight: var(--fw-semibold);
		letter-spacing: var(--ls-mid);
	}

	.dc-cap-src {
		color: var(--muted);
		min-width: 0;
	}

	.dc-cap-tagged {
		margin-left: 0.35rem;
		padding: 0 4px;
		border-radius: 3px;
		background: var(--fill-rest);
		font-size: var(--fs-xs);
		text-transform: uppercase;
		letter-spacing: var(--ls-wide);
	}

	.dc-cap-gate {
		justify-self: end;
	}

	/* inline-flex, because the locked state's Mark is a block-level <svg> and a
	   block child would break the chip's inline box. */
	.dc-gate-chip {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 1px 6px;
		border-radius: 3px;
		font-size: var(--fs-sm);
		font-weight: var(--fw-semibold);
		background: color-mix(in srgb, var(--el-color) 18%, transparent);
	}
	.dc-gate-chip--base {
		background: var(--fill-rest);
		color: var(--muted);
	}
	.dc-gate-chip--locked {
		background: var(--fill-rest);
		color: var(--muted);
	}

	.dc-cap-caveats {
		grid-column: 1 / -1;
		font-size: var(--fs-sm);
		font-style: italic;
		color: color-mix(in srgb, var(--muted) 80%, transparent);
	}

	/* ── Timing table ─────────────────────────────────────────── */
	.dc-timing {
		margin-top: 0.55rem;
		width: 100%;
		border-collapse: collapse;
		font-size: var(--fs-lg);
	}
	.dc-timing td {
		padding: 0.35rem 0.6rem 0.35rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--border) 50%, transparent);
		vertical-align: baseline;
	}
	.dc-timing-slot {
		width: 1.6rem;
		font-weight: var(--fw-bold);
		color: var(--el-color);
	}
	.dc-timing-name {
		color: var(--text);
	}
	.dc-timing-val {
		text-align: right;
		white-space: nowrap;
		color: var(--muted);
	}
	/* Each fact holds together, so a wrapped value breaks only BETWEEN them. */
	.dc-timing-part {
		white-space: nowrap;
	}
	/* On a phone the value may wrap: at 320 "15s cooldown · 60 energy" needs
	   300px against the panel's 275 and scrolled the card 5px sideways. Only
	   below compact — wider, the name column is the one that gives. */
	@media (max-width: 40rem) /* compact — $lib/breakpoints.ts */ {
		.dc-timing-val {
			white-space: normal;
		}
	}

	/* ── The narrow column (the inspector pane, ~262px) ──────────────────
	   The modal's three-column capability row wants ~400px; in the pane the
	   kind and its gate share the first line and the source runs under them.
	   Type steps down one rung to the pane's own size (the notes' fs-sm/md),
	   and the timing value drops under its name. */
	.dc-body--compact {
		gap: 0.9rem;
	}
	.dc-body--compact .dc-cap {
		grid-template-columns: minmax(0, 1fr) auto;
		padding: 0.35rem 0.5rem;
		font-size: var(--fs-md);
	}
	.dc-body--compact .dc-cap-src {
		grid-column: 1 / -1;
		grid-row: 2;
		font-size: var(--fs-sm);
	}
	.dc-body--compact .dc-cap-gate {
		grid-column: 2;
		grid-row: 1;
	}
	.dc-body--compact .dc-timing {
		font-size: var(--fs-md);
	}
	.dc-body--compact .dc-timing-val {
		white-space: normal;
	}
	.dc-body--compact .dc-stub-note {
		font-size: var(--fs-sm);
	}
</style>
