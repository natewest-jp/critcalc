<!--
  THE RETURNING-VISITOR DIALOG: says what changed, once, to a browser that used
  the site before (`RETURN_NOTICE`, `storage/db.ts`). Its form outlives any one
  announcement: for the next, change PAGES, the title and lead-in, and the
  notice's name. A clone of LinksDialog rather than `notices.ask`, because
  `ask`'s body is one plain string; it is informational, so it has one answer.
  It must be answered to go (the backdrop does not dismiss), and while it is
  open it holds the migration toast and the links dialog
  (`returnNotice.svelte.ts`).

  ⚓ A CLICK-THROUGH (Nate 2026-10-27, Genshin's "new feature" language): one
  page per change, each with a picture. The lead-in sits under the title on
  every page (⚓ Nate): only on the first, the picture would move between pages.
  - Every page is rendered at once, stacked in one grid cell, so the dialog
    takes the TALLEST page's height and nothing jumps under the Next button.
  - The pictures are 4:3 and come from Help's shot list
    (`scripts/help-shots/shots.mjs`, `notice-*`), one per language (⚓ Nate
    2026-12-16: screenshots, in place of clips). A page's loads once it is
    reached or next.
  - ⚓ PHONES get ONE screen with the list and no media: a desktop picture
    shows a layout a phone does not have. Also used on a short (landscape
    phone) view.

  Dev: `?returnNotice` on any page shows it without touching the store.
-->
<script lang="ts">
	import { browser } from '$app/environment';
	import { fade } from 'svelte/transition';
	import { T_QUICK, motion, introLive, outroInert } from '$lib/motion';
	import { belowQuery, SHORT_QUERY } from '$lib/breakpoints';
	import { dismissReturnNotice } from '$lib/returnNotice.svelte';
	import { menu } from '$lib/menuState.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/i18n/locale';
	import { HELP_SHOTS, type HelpShotId } from '$lib/help/shots/shots.generated';
	import Msg from './Msg.svelte';

	type Page = { title: string; body: string; shot: HelpShotId };

	/** The lead-in, under the title on every page (and above the phone's list). */
	const LEAD = m.notices_everything_you_saved_is_still_here();

	const PAGES: Page[] = [
		{
			title: m.notices_wish_odds_has_moved(),
			body: m.notices_it_s_in_the_tracker_now(),
			shot: 'notice-odds'
		},
		{
			title: m.notices_see_your_wish_history(),
			body: m.notices_add_a_paimon_moe_export_to_see(),
			shot: 'notice-history'
		}
	];
	const srcOf = (shot: HelpShotId) =>
		(HELP_SHOTS[shot].locales[getLocale()] ?? HELP_SHOTS[shot]).src;
	const LAST = PAGES.length - 1;

	let page = $state(0);
	/** The furthest page reached: its picture and the next one's load. */
	let reached = $state(0);

	/** Decided once and held: the dialog is short-lived, and a form that
	 *  swapped under a resize would lose the reader's page. ⚠ Decided at
	 *  INIT, not in onMount: the dialog is client-raised, and a first render
	 *  in the desktop form had a phone fetch pictures it never shows. */
	let phone = $state(
		browser &&
			(window.matchMedia(belowQuery('compact')).matches || window.matchMedia(SHORT_QUERY).matches)
	);

	function go(to: number): void {
		page = Math.max(0, Math.min(LAST, to));
		reached = Math.max(reached, page);
	}

	function close(whatsNew = false): void {
		dismissReturnNotice();
		if (whatsNew) menu.show('about/changelog');
	}

	function primary(): void {
		if (phone || page === LAST) close();
		else go(page + 1);
	}

	let okEl = $state<HTMLButtonElement | undefined>();
	$effect(() => okEl?.focus());

	/** The fading element. It is inert once it starts leaving, and then a key belongs
	 *  to whatever is underneath (`$lib/motion`, the outro hazard). */
	let surface = $state<HTMLElement>();

	/**
	 * ⚠ In the CAPTURE phase, and a handled key goes no further: the menu
	 * state also listens on the window and mounts first, so in the bubble
	 * phase it heard Escape before this could claim it, and one Escape closed
	 * the dialog AND the section under it (a cold load of `/profile` landed on
	 * the landing). The dialog is modal, so nothing beneath should hear it.
	 */
	function onKey(e: KeyboardEvent): void {
		if (surface?.inert) return;
		if (e.key === 'Escape') close();
		else if (!phone && e.key === 'ArrowRight') go(page + 1);
		else if (!phone && e.key === 'ArrowLeft') go(page - 1);
		else return;
		e.preventDefault();
		e.stopPropagation();
	}
</script>

<svelte:window onkeydowncapture={onKey} />

<!-- `outroInert` is the outro-eats-your-click fix; ⛔ don't drop it. -->
<!-- The markup in the phone list's message (`Msg.svelte`). -->
{#snippet strong(text: string)}<strong>{text}</strong>{/snippet}

<div
	class="fn-backdrop"
	bind:this={surface}
	transition:fade={{ duration: motion(T_QUICK) }}
	onintrostart={introLive}
	onoutrostart={outroInert}
	role="presentation"
>
	<div
		class="fn-panel ctx-dark"
		class:is-phone={phone}
		role="alertdialog"
		aria-modal="true"
		aria-labelledby="fn-title"
	>
		<h2 class="title" id="fn-title">{m.notices_critcalc_is_out_of_beta()}</h2>
		<p class="note lead">{LEAD}</p>

		{#if phone}
			<ul class="list">
				{#each PAGES as p (p.title)}
					<li>
						<Msg
							parts={m.notices_page_in_list.parts({ title: p.title, body: p.body })}
							tags={{ strong }}
						/>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="media">
				{#each PAGES as p, i (p.title)}
					<div class="slot" class:is-on={i === page} inert={i !== page}>
						<!-- A picture loads once its page is reached or next. -->
						{#if i <= reached + 1}<img src={srcOf(p.shot)} alt="" />{/if}
					</div>
				{/each}
			</div>

			<div class="pages" aria-live="polite">
				{#each PAGES as p, i (p.title)}
					<div class="page" class:is-on={i === page} inert={i !== page}>
						<h3 class="head">{p.title}</h3>
						<p class="note">{p.body}</p>
						{#if i === LAST}
							<button class="link link--quiet more" onclick={() => close(true)}>
								{m.notices_see_everything_in_what_s_new()}
							</button>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		<div class="actions">
			{#if !phone}
				<div class="dots">
					{#each PAGES as p, i (p.title)}
						<button
							class="dot"
							class:is-on={i === page}
							aria-label={m.notices_x_of_length_title({
								n: i + 1,
								count: PAGES.length,
								title: p.title
							})}
							aria-current={i === page ? 'step' : undefined}
							onclick={() => go(i)}
						></button>
					{/each}
				</div>
				{#if page > 0}
					<button class="btn" onclick={() => go(page - 1)}>{m.notices_back()}</button>
				{/if}
			{:else}
				<button class="btn" onclick={() => close(true)}>{m.notices_what_s_new()}</button>
			{/if}
			<button class="btn btn--primary" bind:this={okEl} onclick={primary}>
				{phone || page === LAST ? m.notices_got_it() : m.notices_next()}
			</button>
		</div>
	</div>
</div>

<style>
	/* LinksDialog's backdrop and panel, on purpose: the two are siblings. */
	.fn-backdrop {
		position: fixed;
		inset: 0;
		z-index: 200;
		display: grid;
		place-items: center;
		padding: 1rem;
		background: rgba(16, 16, 19, 0.72);
	}
	.fn-panel {
		/* 32rem: the picture's box is 512px, edge to edge. */
		width: min(32rem, 100%);
		max-height: calc(100dvh - 2rem);
		overflow-y: auto;
		border-radius: var(--r-md);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
	}
	.fn-panel.is-phone {
		width: min(26rem, 100%);
		padding-top: 1.2rem;
	}
	.title {
		margin: 0;
		padding: 1rem 1.3rem 0.5rem;
		font-family: var(--font-display);
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
	}
	.is-phone .title {
		padding-top: 0;
	}

	/* Every page in one cell: the tallest sets the size. The fade is linear
	   (the fade law) and rides --t-quick, so reduced motion zeroes it. */
	.media,
	.pages {
		display: grid;
	}
	.slot,
	.page {
		grid-area: 1 / 1;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity var(--t-quick),
			visibility var(--t-quick);
		transition-timing-function: linear;
	}
	.slot.is-on,
	.page.is-on {
		opacity: 1;
		visibility: visible;
	}

	.media {
		aspect-ratio: 4 / 3;
		background: var(--frame-bg);
	}
	.slot {
		display: grid;
		place-items: center;
		min-height: 0;
	}
	.slot img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.pages {
		padding: 1rem 1.3rem 0;
	}
	.head {
		margin: 0 0 0.3rem;
		font-size: var(--fs-lg);
		font-weight: var(--fw-semibold);
	}
	.note {
		margin: 0 0 0.6rem;
		font-size: var(--fs-md);
		line-height: 1.5;
	}
	/* The global .note caps its measure at 56ch; here the panel already
	   bounds it, and the full width saves the lead-in a line (⚓ Nate). */
	.lead {
		max-width: none;
		margin-bottom: 1rem;
		padding-inline: 1.3rem;
		color: var(--muted);
	}
	.more {
		padding: 0;
		border: none;
		background: none;
		font: inherit;
		font-size: var(--fs-sm);
		cursor: pointer;
	}
	.list {
		margin: 0 0 0.6rem;
		padding: 0 1.3rem 0 2.5rem;
		font-size: var(--fs-md);
		line-height: 1.5;
	}

	.actions {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4rem;
		padding: 0.6rem 1.3rem 1.1rem;
	}
	.dots {
		display: flex;
		gap: 0.15rem;
		margin-right: auto;
	}
	.dot {
		width: 1.4rem;
		height: 1.4rem;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		display: grid;
		place-items: center;
	}
	.dot::before {
		content: '';
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: var(--muted);
		opacity: 0.45;
		transition:
			background var(--t-snap),
			opacity var(--t-snap);
	}
	.dot:hover::before {
		opacity: 0.8;
	}
	.dot.is-on::before {
		background: var(--accent);
		opacity: 1;
	}
</style>
