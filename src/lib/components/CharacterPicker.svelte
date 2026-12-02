<script lang="ts">
	/**
	 * CharacterPicker — choose a character for an empty seat: a search (any of
	 * the site's languages), one order, and the faces. The key row's + key and
	 * the bench's empty portrait both open it (⚓ Nate 2026-11-30, the bench
	 * 2026-12-01: choosing someone no longer travels to the Team Builder; ⇄
	 * does, for a seated character). Its host places it and seats the pick.
	 *
	 * ⚓ Nate 2026-11-30: ONE order at a time, chosen below the search, and
	 * remembered: Newest (the Coverage page's rule), A–Z, or Owned (your
	 * roster's owned characters only, newest first). Until one is chosen:
	 * Owned when the roster marks anyone owned, else Newest. Blank, the
	 * planner's stand-in, comes last in every order.
	 */
	import { onMount, tick } from 'svelte';
	import SidePortrait from './SidePortrait.svelte';
	import { m } from '$lib/paraglide/messages';
	import { characterKey, getAllCharacterIndex } from '$lib/data/characterLookup';
	import { characterName } from '$lib/i18n/gameNames';
	import { ownership, siteSettings } from '$lib/stores';
	import { newestFirst } from '$lib/utils/release';
	import type { CharacterIndexEntry } from '$lib/types/character';
	import { rotationTwin } from '$lib/travelerTwin.svelte';
	import { tapRule } from '$lib/utils/tapKeys';

	let {
		seats,
		onPick,
		onClose,
		focusSearch = true,
		keep
	}: {
		/** The seats as they stand: who is seated is left out. */
		seats: readonly (string | null)[];
		onPick: (id: string) => void;
		onClose: () => void;
		/** The desk's search takes the keys; a phone's would raise its keyboard
		 *  over the faces, which are the point. */
		focusSearch?: boolean;
		/** A press on an element matching this does not close the picker (the
		 *  control that toggles it). */
		keep?: string;
	} = $props();

	/** 🎛️ A tile's disc, px. */
	const TILE_D = 40;
	const tap = tapRule();

	let query = $state('');
	let searchEl = $state<HTMLInputElement | null>(null);
	let pickerEl = $state<HTMLElement | null>(null);
	/** One Traveler a team: any seated variant takes them all off the list. */
	let taken = $derived(new Set(seats.filter((id): id is string => !!id).map(characterKey)));

	type Sort = 'newest' | 'az' | 'owned';
	const SORTS: Sort[] = ['newest', 'az', 'owned'];
	const sortLabel = (s: Sort) =>
		s === 'newest'
			? m.planner_key_sort_newest()
			: s === 'az'
				? m.planner_key_sort_az()
				: m.planner_key_sort_owned();
	let ownsAny = $derived(Object.values($ownership).some((v) => v === 'owned'));
	let sort = $derived<Sort>($siteSettings.pickerSort ?? (ownsAny ? 'owned' : 'newest'));
	let candidates = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const hit = (id: string, names: string[]) =>
			!q || [...names, characterName(id)].some((n) => n.toLowerCase().includes(q));
		const order =
			sort === 'az'
				? (a: CharacterIndexEntry, b: CharacterIndexEntry) =>
						characterName(a.id).localeCompare(characterName(b.id))
				: newestFirst;
		const last = (e: CharacterIndexEntry) => Number(e.id === 'blank');
		return getAllCharacterIndex()
			.filter(
				(e) =>
					!taken.has(characterKey(e.id)) &&
					(sort !== 'owned' || $ownership[e.id] === 'owned') &&
					hit(e.id, [e.name, e.displayName])
			)
			.sort((a, b) => last(a) - last(b) || order(a, b));
	});

	onMount(() => {
		if (focusSearch) void tick().then(() => searchEl?.focus());
		// A press anywhere else closes it.
		const away = (e: PointerEvent) => {
			const t = e.target;
			if (!(t instanceof Element) || pickerEl?.contains(t)) return;
			if (keep && t.closest(keep)) return;
			onClose();
		};
		document.addEventListener('pointerdown', away, true);
		return () => document.removeEventListener('pointerdown', away, true);
	});
</script>

<div
	class="cp ctx-dark"
	role="dialog"
	aria-label={m.bench_choose_a_character_for_this_slot()}
	bind:this={pickerEl}
>
	<input
		class="field cp-search"
		type="search"
		placeholder={m.planner_key_search_characters()}
		aria-label={m.planner_key_search_characters()}
		bind:this={searchEl}
		bind:value={query}
		onkeydown={(e) => {
			if (e.key === 'Escape') onClose();
			else if (e.key === 'Enter' && candidates[0]) onPick(candidates[0].id);
		}}
	/>
	<div class="segment cp-sort" role="radiogroup" aria-label={m.coverage_sort()}>
		{#each SORTS as value (value)}
			<button
				type="button"
				class="btn"
				class:is-active={sort === value}
				role="radio"
				aria-checked={sort === value}
				{...tap(() => siteSettings.setPickerSort(value))}>{sortLabel(value)}</button
			>
		{/each}
	</div>
	{#if candidates.length}
		<div class="cp-tiles">
			{#each candidates as c (c.id)}
				<button class="cp-tile" type="button" {...tap(() => onPick(c.id))}>
					<SidePortrait id={c.id} size={TILE_D} twin={$rotationTwin} />
					<span class="cp-tile-name">{characterName(c.id)}</span>
				</button>
			{/each}
		</div>
	{:else}
		<p class="cp-none">
			{sort === 'owned' && !ownsAny ? m.planner_key_no_owned() : m.planner_key_no_match()}
		</p>
	{/if}
</div>

<style>
	.cp {
		box-sizing: border-box;
		width: 100%;
		padding: 8px;
		border-radius: var(--r-md);
		background: var(--surface);
		box-shadow:
			inset 0 0 0 1px var(--border),
			0 8px 24px rgb(0 0 0 / 0.45);
	}
	.cp-search {
		width: 100%;
		box-sizing: border-box;
		margin-bottom: 6px;
	}
	.cp-sort {
		display: flex;
		margin-bottom: 4px;
	}
	.cp-sort > .btn {
		flex: 1;
		justify-content: center;
	}
	/* 🎛️ How much of the list shows before it scrolls. */
	.cp-tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
		gap: 4px;
		max-height: min(18rem, 40svh);
		overflow-y: auto;
		/* Room inside the scroller for the first row's hair. */
		padding-top: 14px;
	}
	.cp-tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		padding: 4px 2px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--text);
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	@media (hover: hover) {
		.cp-tile:hover {
			background: var(--fill-rest);
		}
	}
	.cp-tile:focus-visible {
		outline: 2px solid var(--sel-ring);
	}
	.cp-tile-name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: var(--fs-sm);
	}
	.cp-none {
		margin: 4px 2px;
		font-size: var(--fs-md);
		color: var(--muted);
	}
</style>
