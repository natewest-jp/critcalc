<script lang="ts">
	/**
	 * The wish tool (docs/design/wish-history-plan.md §7). Round 0 is a pure
	 * move: Wish odds, as it was in the Visualizers, as a tool of its own, so
	 * History can join it as a second view. The tile below is the Visualizers'
	 * tile for one instrument: the same bar (Defaults, Copy link, ⋯), the same
	 * state kept in the profile under the same id (`wish`), and the same `?i=`
	 * link, so a profile's saved odds and every old link carry over.
	 */
	import { routeOf } from '$lib/i18n/paths';
	import { namedMessage, notices } from '$lib/notices.svelte';
	import { m } from '$lib/paraglide/messages';
	import { chapterSection, menu } from '$lib/menuState.svelte';
	import { onMount, untrack } from 'svelte';
	import { storageSession } from '$lib/storage/session.svelte';
	import { afterNavigate } from '$app/navigation';
	import { claimVeilReady, afterPaint } from '$lib/landing/veilReady';
	import WishInstrument from './lib/WishInstrument.svelte';
	import ToolStack from '$lib/components/ToolStack.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import ReportLink from '$lib/components/ReportLink.svelte';
	import type { InstrumentHandle } from '../visualizers/lib/workspace';
	import { decodeInstrumentParam, encodeInstrumentParam } from '$lib/utils/instrumentUrl';
	import { scrollFade } from '$lib/actions/scrollFade';
	import { stripDeepLinkParams } from '../lib/deepLinkUrl';

	/** The instrument's id: its key in the profile (`ProfileRecord.instruments`)
	 *  and in a `?i=` link, both unchanged by the move. */
	const ID = 'wish';
	const releaseVeil = claimVeilReady();
	onMount(() => afterPaint(releaseVeil));

	let handle = $state<InstrumentHandle | undefined>();
	/** The share state as it mounts is the defaults (as in the Visualizers). */
	let defaults: string | undefined;
	function register(h: InstrumentHandle | null | undefined) {
		if (h && defaults === undefined && h.getShareState) {
			defaults = JSON.stringify(h.getShareState());
		}
		handle = h ?? undefined;
	}
	const atDefaults = $derived(
		!!handle?.getShareState &&
			defaults !== undefined &&
			JSON.stringify(handle.getShareState()) === defaults
	);

	/** Defaults, with Undo; the Undo checks the profile is still the one. */
	function restoreDefaults() {
		const h = handle;
		if (!h?.reset) return;
		const before = h.getShareState?.();
		const pid = storageSession.profile?.id;
		h.reset();
		const apply = h.applyShareState;
		notices.toast(
			'success',
			namedMessage(m.vz_name_is_back_to_its_defaults, { name: m.vz_wish_odds() }),
			before !== undefined && apply
				? {
						actions: [
							{
								label: m.vz_undo(),
								run: () => {
									if (storageSession.profile?.id === pid) apply(before);
								}
							}
						]
					}
				: {}
		);
	}

	// ── Kept in the profile ────────────────────────────────────────────────
	// As in the Visualizers (`visualizers/+page.svelte`): the profile's state
	// is applied once the handle binds, and only then is the instrument saved.
	let shownFor = $state<string | undefined>();
	let lastSaved: string | undefined;
	let linked = false;

	$effect(() => {
		const pid = storageSession.profile?.id;
		const h = handle;
		if (!pid || !h || shownFor === pid) return;
		untrack(() => {
			const first = shownFor === undefined;
			if (!(first && linked)) {
				const saved = storageSession.instrumentState(ID);
				if (saved !== undefined) h.applyShareState?.(saved);
				else if (!first) h.reset?.();
				lastSaved = JSON.stringify(h.getShareState?.());
			}
			shownFor = pid;
		});
	});

	$effect(() => {
		const pid = storageSession.profile?.id;
		const h = handle;
		if (!pid || !h?.getShareState || shownFor !== pid) return;
		const json = JSON.stringify(h.getShareState());
		if (json === lastSaved) return;
		lastSaved = json;
		untrack(() => storageSession.saveInstrument(ID, JSON.parse(json)));
	});

	// ── `?i=` links ────────────────────────────────────────────────────────
	// The Visualizers' format, so an old Wish odds link forwards here intact
	// (`visualizers/+page.svelte` sends `?i=wish…` on). afterNavigate, and the
	// strip through `stripDeepLinkParams`, for the reasons in that file.
	afterNavigate(async (nav) => {
		const url = nav.to?.url;
		if (!url || !routeOf(url).startsWith('/tracker')) return;
		const param = url.searchParams.get('i');
		if (!param) return;
		stripDeepLinkParams(url);
		const decoded = await decodeInstrumentParam(param);
		if (!decoded || decoded.id !== ID) {
			notices.toast('error', m.vz_that_instrument_link_couldn_t_be_read_it());
			return;
		}
		if (decoded.state !== null) {
			linked = true;
			handle?.applyShareState?.(decoded.state);
		}
	});

	// ── Copy link ──────────────────────────────────────────────────────────
	let copied = $state(false);
	let failed = $state(false);
	async function linkUrl(): Promise<string> {
		const param = await encodeInstrumentParam(ID, handle?.getShareState?.());
		return `${location.origin}/tracker?i=${param}`;
	}
	async function share() {
		try {
			await navigator.clipboard.writeText(await linkUrl());
		} catch {
			copied = false;
			failed = true;
			setTimeout(() => (failed = false), 1500);
			return;
		}
		failed = false;
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}

	function openHelp() {
		menu.show(chapterSection('help', 'tracker'), 'wish-odds');
	}
</script>

<ToolStack>
	{#snippet bandBFull()}
		<div class="wt-band">
			<!-- One view for now; History joins it as a second (plan §5, round 2). -->
			<span class="wt-view">{m.vz_wish_odds()}</span>
			<span class="wt-actions">
				{#if handle?.reset}
					<button
						class="btn btn--sm btn--glass"
						disabled={atDefaults}
						onclick={restoreDefaults}
						title={m.vz_put_this_instrument_s_controls_back_to()}
					>
						<Mark name="reset" size={12} />
						<span class="wt-word">{m.vz_defaults()}</span>
					</button>
				{/if}
				{#if handle?.getShareState}
					<button
						class="btn btn--sm btn--glass"
						class:wt-copied={copied}
						onclick={share}
						title={m.vz_copy_a_link_that_reopens_this_instrument()}
					>
						<Mark name={copied ? 'check' : 'link'} size={12} />
						<span class="wt-word" class:wt-word--keep={failed}
							>{failed ? m.vz_copy_failed() : copied ? m.vz_copied() : m.vz_copy_link()}</span
						>
					</button>
				{/if}
				<BandMenu compact glass size="sm" mark="more" ariaLabel={m.vz_more_instrument_actions()}>
					{#snippet items(close)}
						<button
							class="band-menu-item"
							role="menuitem"
							onclick={() => {
								close();
								openHelp();
							}}><Mark name="help" /> {m.vz_how_it_works()}</button
						>
						<!-- TODO: the form's "Where?" has no answer for this tool yet
						     (`$lib/feedback.ts`), so a report says Visualizers. -->
						<ReportLink
							class="band-menu-item"
							role="menuitem"
							prefill={{ category: 'broken', tool: 'visualizers', includeTech: true }}
							shareUrl={linkUrl}
							onclick={close}
						>
							<Mark name="report" />
							{m.vz_report_a_problem()}
						</ReportLink>
					{/snippet}
				</BandMenu>
			</span>
		</div>
	{/snippet}

	{#snippet surface()}
		<div class="wt">
			<!-- `ws-tile-wish`: the id the Help screenshot script finds the tile by. -->
			<section id="ws-tile-wish" class="wt-tile">
				<div class="wt-body scroll-fade" use:scrollFade>
					<WishInstrument bind:this={() => handle, register} />
				</div>
			</section>
		</div>
	{/snippet}
</ToolStack>

<style>
	/* The Visualizers' one-tile layout (`visualizers/+page.svelte`, whose
	   comments say why each rule is there), for a tool with one instrument. */
	.wt-band {
		display: flex;
		align-items: center;
		gap: var(--band-item-gap, 4px);
		min-width: 0;
	}
	.wt-view {
		font-weight: var(--fw-semibold, 600);
		padding-inline: var(--band-pad-x, 0.75rem);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.wt-actions {
		display: flex;
		margin-left: auto;
		align-items: center;
		gap: var(--band-item-gap, 4px);
		flex-shrink: 0;
	}
	/* Below BP.compact ($lib/breakpoints.ts, 40rem) a plate keeps its mark. */
	@media (max-width: 40rem) {
		.wt-word:not(.wt-word--keep) {
			display: none;
		}
	}
	.wt-actions .wt-copied {
		color: var(--ink-active);
		background: var(--sel-fill);
	}

	.wt-tile {
		display: flex;
		flex-direction: column;
		min-width: 0;
		container-type: inline-size;
		container-name: instrument;
	}
	.wt-body {
		flex: 1;
		min-height: 0;
		min-width: 0;
		--scroll-fade: 24px;
	}

	@media (min-width: 1024px) {
		.wt {
			display: grid;
			height: calc(
				100svh - var(--chrome-h, 64px) - var(--tool-pad-top, 0.5rem) -
					var(--tool-pad-bottom, 1.5rem) - var(--band-b-h) - var(--band-stack-gap)
			);
			grid-template-rows: minmax(0, 1fr);
		}
		.wt-tile {
			container-type: size;
		}
		.wt-body {
			margin-block: calc(var(--room-top) * -1) calc(var(--room-bottom) * -1);
			padding-block: var(--room-top) var(--room-bottom);
			overflow-y: auto;
			overscroll-behavior-y: contain;
		}
	}
</style>
