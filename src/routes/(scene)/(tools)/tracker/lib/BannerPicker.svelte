<!-- The banner the Chases or the Timeline shows, of those the history has
	 wishes on: the first control in both views' row, in the same setup bar as
	 the highlight and the 4★s. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import type { HistoryBanner } from './history';

	let {
		banners,
		banner,
		onPick
	}: {
		banners: HistoryBanner[];
		banner: HistoryBanner;
		onPick: (b: HistoryBanner) => void;
	} = $props();

	const NAMES: Record<HistoryBanner, () => string> = {
		character: () => m.tr_banner_character(),
		weapon: () => m.tr_banner_weapon(),
		standard: () => m.tr_banner_standard(),
		chronicled: () => m.tr_banner_chronicled()
	};
</script>

<div class="setup-bar" role="group" aria-label={m.tr_banner()}>
	<BandMenu align="start" ariaLabel="{m.tr_banner()}: {NAMES[banner]()}">
		{#snippet face()}
			<span class="setup-key">{m.tr_banner()}</span>
			<span class="setup-val">{NAMES[banner]()}</span>
		{/snippet}
		{#snippet items(close)}
			{#each banners as b (b)}
				<button
					class="band-menu-item bp-pick"
					role="menuitemradio"
					aria-checked={b === banner}
					onclick={() => {
						close();
						if (b !== banner) onPick(b);
					}}
					><span class="bp-check"
						>{#if b === banner}<Mark name="check" size={13} />{/if}</span
					>{NAMES[b]()}</button
				>
			{/each}
		{/snippet}
	</BandMenu>
</div>

<style>
	.bp-pick {
		gap: 0.4rem;
	}
	.bp-check {
		display: inline-flex;
		width: 14px;
	}
</style>
