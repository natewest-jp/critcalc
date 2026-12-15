<!-- How many of each 3★ weapon the history holds, across every banner: a bit
	 of fun (⚓ Nate 2026-12-14), so it takes no room until asked: a quiet word
	 at the end of a chart's legend, opening a small list. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { htmlLang } from '$lib/i18n/locale';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import type { WishLog } from '$lib/storage/wishLog';
	import { threeStarTally } from './readouts';

	let { log }: { log: WishLog | null } = $props();

	const tally = $derived(threeStarTally(log));
	const total = $derived(tally.reduce((n, t) => n + t.count, 0));
</script>

{#if tally.length}
	<BandMenu size="sm" role="dialog" label={m.tr_tally()} ariaLabel={m.tr_tally()}>
		{#snippet items()}
			<div class="tt">
				<p class="tt-total">
					{m.tr_tally_total({ count: total, n: total.toLocaleString(htmlLang()) })}
				</p>
				<ol class="tt-list">
					{#each tally as t (t.name)}
						<li><span>{t.name}</span><span class="tt-n">{t.count}</span></li>
					{/each}
				</ol>
			</div>
		{/snippet}
	</BandMenu>
{/if}

<style>
	.tt {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 15rem;
		padding: 8px 12px;
		font-size: var(--fs-md);
	}
	.tt-total {
		margin: 0;
		color: var(--muted);
	}
	.tt-list {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.2rem 1.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.tt-list li {
		display: contents;
		color: var(--text);
	}
	.tt-n {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
</style>
