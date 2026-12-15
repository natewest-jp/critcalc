<!-- The highlight, shared by the Chases and the Timeline: one character, 5★
	 or 4★, held by the Tracker page so it stays as you change views. 5★s
	 come first (a standard character's losses, or one featured character's
	 road to C6), then 4★s, each with its face and its copies. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import { characterIdOf } from './portraits';
	import type { Pulled } from './readouts';

	let {
		pulled,
		pick = $bindable(null)
	}: {
		pulled: Pulled[];
		pick?: string | null;
	} = $props();

	const groups = $derived(
		[
			{ label: m.tr_five_star(), rows: pulled.filter((p) => p.star === 5) },
			{ label: m.tr_legend_four(), rows: pulled.filter((p) => p.star === 4) }
		].filter((g) => g.rows.length)
	);
	const faceOf = (name: string) => {
		const id = characterIdOf(name);
		return id && hasAvatar(id) ? getAvatar(id, $siteSettings.useNewOutfits, 'circle') : null;
	};
</script>

<div class="setup-bar" role="group" aria-label={m.tr_highlight()}>
	<BandMenu align="start" ariaLabel="{m.tr_highlight()}: {pick ?? m.tr_highlight_none()}">
		{#snippet face()}
			<span class="setup-key">{m.tr_highlight()}</span>
			<span class="setup-val">{pick ?? m.tr_highlight_none()}</span>
		{/snippet}
		{#snippet items(close)}
			<button
				class="band-menu-item hp-pick"
				role="menuitemradio"
				aria-checked={pick === null}
				onclick={() => {
					pick = null;
					close();
				}}
				><span class="hp-check"
					>{#if pick === null}<Mark name="check" size={13} />{/if}</span
				>{m.tr_highlight_none()}</button
			>
			{#each groups as g (g.label)}
				<div class="hp-group" role="presentation">{g.label}</div>
				{#each g.rows as p (p.name)}
					{@const src = faceOf(p.name)}
					<button
						class="band-menu-item hp-pick"
						role="menuitemradio"
						aria-checked={pick === p.name}
						onclick={() => {
							pick = p.name;
							close();
						}}
						><span class="hp-check"
							>{#if pick === p.name}<Mark name="check" size={13} />{/if}</span
						>{#if src}<img class="hp-face" {src} alt="" width="22" height="22" />{:else}<span
								class="hp-face"
							></span>{/if}
						{p.name}
						<span class="hp-count">{p.copies}</span></button
					>
				{/each}
			{/each}
		{/snippet}
	</BandMenu>
</div>

<style>
	.hp-pick {
		gap: 0.45rem;
	}
	.hp-check {
		display: inline-flex;
		width: 14px;
	}
	.hp-face {
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: var(--r-round);
		background: var(--surface-raised);
	}
	.hp-count {
		margin-left: auto;
		padding-left: 1rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.hp-group {
		padding: 8px 12px 3px;
		font-size: var(--fs-sm);
		font-weight: var(--fw-semibold);
		color: var(--muted);
	}
</style>
