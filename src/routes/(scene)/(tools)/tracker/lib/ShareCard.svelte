<!-- The share card's dialog (docs/design/wish-history-plan.md §9): the card as
	 it will be exported, with what to show beside it (under it on a phone).
	 The preview is the painter's own canvas, and Copy image and Download image
	 hand over that canvas. The PNG is made as soon as the card is drawn, so a
	 click copies at once: Safari refuses a copy that has to wait. The choices
	 are the Tracker page's, so they last while the tool is open. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { htmlLang } from '$lib/i18n/locale';
	import { formatDay } from '$lib/i18n/dates';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import { canvasPng, deliverPng } from '$lib/utils/exportPage';
	import InspectModal from '$lib/components/InspectModal.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import type { WishLog } from '$lib/storage/wishLog';
	import type { CharacterHistory } from './history';
	import { characterIdOf } from './portraits';
	import { characterName } from '$lib/i18n/gameNames';
	import {
		CARD_PARTS,
		CARD_SHAPE,
		cardFacts,
		cardYears,
		FAMOUS,
		LUCK_PARTS,
		type CardPart,
		type CardPick
	} from './shareCard';

	let {
		history,
		log,
		pick = $bindable(),
		onClose
	}: {
		history: CharacterHistory;
		log: WishLog | null;
		pick: CardPick;
		onClose: () => void;
	} = $props();

	const years = $derived(cardYears(history));
	/** The chosen year, while the history still holds it. */
	const year = $derived(pick.year !== null && years.includes(pick.year) ? pick.year : null);
	const facts = $derived(cardFacts(history, log, year));

	const month = (t: string) => formatDay(t.slice(0, 10), { year: 'numeric', month: 'short' });
	const sub = $derived.by(() => {
		const t = facts.span;
		if (!t) return '';
		const last = month(t.last);
		if (month(t.first) === last) return m.tr_card_sub_month({ month: last });
		// Within one year, the year is said once.
		const first =
			year === null ? month(t.first) : formatDay(t.first.slice(0, 10), { month: 'short' });
		return m.tr_card_sub({ first, last });
	});

	const PART_LABEL: Record<CardPart, () => string> = {
		pity: () => m.tr_card_pity(),
		fifty: () => m.tr_card_fifty(),
		chase: () => m.tr_card_chase(),
		chases: () => m.tr_view_chases(),
		wishes: () => m.tr_card_wishes(),
		famous: () => m.tr_card_famous(),
		nemesis: () => m.tr_card_nemesis()
	};
	const isLuck = (p: CardPart) => (LUCK_PARTS as readonly CardPart[]).includes(p);
	/** Luck's own box: on while any of its three is, and it sets all three. */
	const luckOn = $derived(LUCK_PARTS.some((p) => pick.show[p]));
	function setLuck(on: boolean) {
		for (const p of LUCK_PARTS) pick.show[p] = on;
	}

	/**
	 * The card's width on screen: as wide as lets the card with everything on
	 * it fit the screen's height. The dialog is that, the choices (14rem), and
	 * the room around them, so no gap opens between the two on a short screen.
	 */
	const CARD_W = `max(20rem, calc((100svh - 15rem) * ${CARD_SHAPE.w / CARD_SHAPE.full}))`;
	const DIALOG_W = `min(72rem, calc(${CARD_W} + 14rem + 2rem + 3.2rem + 2px))`;

	let canvas = $state.raw<HTMLCanvasElement | null>(null);
	let blob = $state.raw<Blob | null>(null);
	/** What the last action did, said beside the buttons: a toast would sit behind the dialog. */
	let said = $state('');
	$effect(() => {
		const f = facts;
		const show = { ...pick.show };
		const lang = htmlLang();
		const outfits = $siteSettings.useNewOutfits;
		const text = {
			title: year ? m.tr_card_title_year({ year }) : m.tr_card_title(),
			sub,
			count: (n: number) => n.toLocaleString(lang)
		};
		let stale = false;
		blob = null;
		said = '';
		(async () => {
			const { paintShareCard } = await import('./shareCardPaint');
			const bustOf = (name: string) => {
				const id = characterIdOf(name);
				return id && hasAvatar(id) ? getAvatar(id, outfits, 'full') : null;
			};
			const famousOf = (name: string) => {
				const id = characterIdOf(name);
				const many = FAMOUS.find((x) => x.name === name)?.many ?? name;
				return {
					art: id ? bustOf(name) : `/assets/weapons/${name.toLowerCase().replaceAll(' ', '-')}.png`,
					// English has a plural; another language shows the game's name.
					label: (n: number) =>
						lang === 'en' && n !== 1 ? many : id ? characterName(id, name) : name
				};
			};
			const drawn = await paintShareCard(f, show, text, bustOf, famousOf, (name) => {
				const id = characterIdOf(name);
				return id ? characterName(id) : name;
			});
			if (stale) return;
			canvas = drawn;
			const png = await canvasPng(drawn);
			if (!stale) blob = png;
		})().catch((e) => {
			if (stale) return;
			console.error('Share card failed:', e);
			said = m.planner_couldn_t_make_the_image_try_again_or();
		});
		return () => (stale = true);
	});

	async function deliver(mode: 'copy' | 'download') {
		if (!blob) return;
		const name = year ? `critcalc-wishes-${year}.png` : 'critcalc-wishes.png';
		const result = await deliverPng(blob, name, mode);
		said =
			result === 'copied'
				? m.planner_image_copied()
				: mode === 'copy'
					? m.planner_couldn_t_copy_the_image_so_it_was()
					: m.planner_image_downloaded();
	}
</script>

{#snippet box(part: CardPart)}
	<label class="check">
		<input type="checkbox" bind:checked={pick.show[part]} />
		<span class="check-box"></span>
		{PART_LABEL[part]()}
	</label>
{/snippet}

<InspectModal label={m.tr_card()} width={DIALOG_W} {onClose}>
	<div class="sc">
		<h2 class="sc-title">{m.tr_card()}</h2>
		<div class="sc-view">
			<div
				class="sc-card"
				class:is-empty={!canvas}
				style:width="min(100%, {CARD_W})"
				style:aspect-ratio="{CARD_SHAPE.w} / {CARD_SHAPE.full}"
				{@attach (el: HTMLElement) => {
					if (canvas) el.replaceChildren(canvas);
				}}
			></div>
			<div class="sc-actions">
				<button class="btn" disabled={!blob} onclick={() => deliver('copy')}>
					<Mark name="copy" size={14} />
					{m.tr_card_copy()}
				</button>
				<button class="btn" disabled={!blob} onclick={() => deliver('download')}>
					<Mark name="download" size={14} />
					{m.tr_card_download()}
				</button>
				<p class="sc-said" role="status">{said}</p>
			</div>
		</div>
		<div class="sc-picks">
			<div class="sc-group" role="radiogroup" aria-labelledby="sc-period">
				<p class="sc-head" id="sc-period">{m.tr_card_period()}</p>
				<div class="sc-years">
					{#each [null, ...years] as y (y)}
						<button
							class="btn btn--sm"
							class:is-active={year === y}
							role="radio"
							aria-checked={year === y}
							onclick={() => (pick.year = y)}>{y ?? m.tr_card_all()}</button
						>
					{/each}
				</div>
			</div>
			<div class="sc-group" role="group" aria-labelledby="sc-show">
				<p class="sc-head" id="sc-show">{m.tr_card_show()}</p>
				<label class="check">
					<input
						type="checkbox"
						checked={luckOn}
						onchange={(e) => setLuck(e.currentTarget.checked)}
					/>
					<span class="check-box"></span>
					{m.tr_card_luck()}
				</label>
				<div class="sc-sub" role="group" aria-label={m.tr_card_luck()}>
					{#each LUCK_PARTS as part (part)}{@render box(part)}{/each}
				</div>
				{#each CARD_PARTS.filter((p) => !isLuck(p)) as part (part)}{@render box(part)}{/each}
			</div>
		</div>
	</div>
</InspectModal>

<style>
	.sc {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 14rem;
		gap: 1rem 2rem;
		padding: var(--im-pad-top) var(--im-pad-x) 1.6rem;
	}
	.sc-title {
		grid-column: 1 / -1;
		margin: 0;
		font-size: var(--fs-2xl);
	}
	.sc-view {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	/* The box is the card's with everything on it. A shorter card leaves the
	   rest open, so the card keeps its scale and the choices stay under the
	   pointer. */
	.sc-card.is-empty {
		border-radius: var(--r-sm);
		background: var(--surface-well);
	}
	.sc-card > :global(canvas) {
		display: block;
		width: 100%;
		height: auto;
		border-radius: var(--r-sm);
	}
	.sc-said {
		margin: 0 0 0 0.5rem;
		font-size: var(--fs-md);
		color: var(--text);
	}
	.sc-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.sc-picks {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}
	.sc-group {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.65rem;
	}
	/* Luck's three, under its own box: a box's width in. */
	.sc-sub {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.65rem;
		padding-left: 1.6rem;
	}
	.sc-head {
		margin: 0;
		font-size: var(--fs-md);
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.sc-years {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	/* Below BP.toolMin ($lib/breakpoints.ts) the choices go under the card. */
	@media (max-width: 54rem) {
		.sc {
			grid-template-columns: minmax(0, 1fr);
		}
		/* Its own line, held open, so what it says moves nothing either. */
		.sc-said {
			flex-basis: 100%;
			min-height: 2lh;
			margin-left: 0;
		}
	}
</style>
