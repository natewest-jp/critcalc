<!-- Whose numbers Odds stands on, and the head of its sidebar (⚓ Nate
	 2026-12-31): the Radiance counter, set by hand or from a line of 5★s, and
	 the wish history. The lit tab is the one the chart uses, and each shows its
	 own counter, so the two compare with the sidebar closed. The page says what
	 a click does (`+page.svelte`, § The Radiance counter's sidebar).

	 The weapon banner has no Radiance, so there From history is a switch alone. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Mark from '$lib/components/Mark.svelte';
	import { counterText } from './counterText';
	import type { Standing } from './readouts';

	type Reading = Pick<Standing, 'counter' | 'spread'>;
	let {
		own,
		imported,
		lit,
		showing,
		only = false,
		place,
		onCounter,
		onHistory,
		onToggle
	}: {
		/** The counter the player set. */
		own: Reading;
		/** The wish history's, or null with no history. */
		imported: Reading | null;
		lit: 'counter' | 'history' | null;
		/** The view the sidebar shows, or null while it is closed. */
		showing: 'counter' | 'history' | null;
		/** From history alone, as a switch. */
		only?: boolean;
		/** Over the sidebar, by the chart with the drawer closed, or the drawer's head. */
		place: 'side' | 'bar' | 'sheet';
		onCounter: () => void;
		onHistory: () => void;
		onToggle: () => void;
	} = $props();

	const ownText = $derived(
		own.counter === null ? m.vz_wish_don_t_know() : counterText(own.counter, own.spread)
	);
	const importedText = $derived(
		imported && imported.counter !== null ? counterText(imported.counter, imported.spread) : ''
	);
</script>

<div
	class="setup-bar rt is-{place}"
	class:is-open={showing && place === 'side'}
	class:is-only={only}
	role="group"
	aria-label={m.vz_wish_radiance_counter()}
>
	{#if !only}
		<button
			class="btn"
			class:is-active={lit === 'counter'}
			aria-pressed={lit === 'counter'}
			aria-expanded={showing === 'counter'}
			aria-label={m.vz_wish_radiance_counter_counter({ counter: ownText })}
			onclick={onCounter}
		>
			<span class="setup-key">{m.vz_wish_radiance_counter()}</span>
			<span class="setup-val">{ownText}</span>
		</button>
	{/if}
	<button
		class="btn"
		class:is-active={lit === 'history'}
		aria-pressed={lit === 'history'}
		aria-expanded={only ? undefined : showing === 'history'}
		title={imported ? m.tr_odds_following() : undefined}
		onclick={onHistory}
	>
		<span class="setup-key">{m.tr_odds_follow()}</span>
		{#if !only && importedText}<span class="setup-val">{importedText}</span>{/if}
	</button>
	{#if !only && place !== 'sheet'}
		<button
			class="btn btn--icon rt-toggle"
			class:is-up={showing}
			aria-expanded={!!showing}
			aria-label={showing ? m.vz_wish_sidebar_hide() : m.vz_wish_sidebar_show()}
			onclick={onToggle}
		>
			<Mark name={place === 'side' ? 'chevron' : 'panelRight'} size={13} />
		</button>
	{/if}
</div>

<style>
	.rt {
		flex-wrap: nowrap;
	}
	.rt > .btn {
		gap: 0.4rem;
		white-space: nowrap;
	}
	.rt > .is-active .setup-key {
		color: var(--text);
	}
	/* Over the sidebar the tabs share its whole width, open or closed, so
	   opening it moves nothing. */
	.rt.is-side:not(.is-only) {
		display: flex;
		width: 100%;
	}
	.rt.is-side:not(.is-only) > .btn:not(.rt-toggle),
	.rt.is-sheet > .btn {
		flex: 1 1 auto;
		justify-content: center;
	}
	.rt.is-sheet {
		display: flex;
		flex: 1;
	}
	/* Open, it is the sidebar's head: one piece of glass. */
	.rt.is-open {
		border-bottom-left-radius: 0;
		border-bottom-right-radius: 0;
	}
	.rt.is-side.is-only {
		margin-left: auto;
	}
	.rt-toggle {
		align-self: stretch;
	}
	.rt.is-side .rt-toggle :global(svg) {
		transition: rotate var(--t-snap);
	}
	.rt.is-side .rt-toggle.is-up :global(svg) {
		rotate: 180deg;
	}
</style>
