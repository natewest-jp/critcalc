<script lang="ts">
	/**
	 * The Tracker (docs/design/wish-history-plan.md §7): three views. Odds is
	 * Wish odds as it was in the Visualizers: the same bar (Defaults, Copy
	 * link, ⋯), the same state kept in the profile under the same id (`wish`),
	 * and the same `?i=` link, so a profile's saved odds and every old link
	 * carry over. Chases and Timeline read the wish history the profile keeps
	 * (`ProfileRecord.wishLog`), imported from Paimon.moe exports (round 2).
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
	import { readWishLog } from '$lib/storage/wishLog';
	import { readPaimonLog, type LogError } from './lib/paimonLog';
	import { bannerHistory, characterHistory, historyOdds, type HistoryBanner } from './lib/history';
	import ChasesView from './lib/ChasesView.svelte';
	import TimelineView from './lib/TimelineView.svelte';
	import TrackerAside from './lib/TrackerAside.svelte';
	import ShareCard from './lib/ShareCard.svelte';
	import { newCard } from './lib/shareCard';
	import { bannersIn, pulledItems, type HotChase } from './lib/readouts';
	import OverviewView from './lib/OverviewView.svelte';
	import NoHistory from './lib/NoHistory.svelte';
	import RadiancePanel from './lib/RadiancePanel.svelte';
	import RadianceTabs from './lib/RadianceTabs.svelte';
	import AsideSheet from '$lib/components/AsideSheet.svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import {
		counterOf,
		emptyLine,
		parseLine,
		readLine,
		saveLine,
		type Line
	} from './lib/radianceLine';

	/** The instrument's id: its key in the profile (`ProfileRecord.instruments`)
	 *  and in a `?i=` link, both unchanged by the move. */
	const ID = 'wish';
	const releaseVeil = claimVeilReady();
	onMount(() => afterPaint(releaseVeil));

	type OddsHandle = InstrumentHandle &
		Pick<
			ReturnType<typeof WishInstrument>,
			'standing' | 'tabsFor' | 'ownCounter' | 'followHistory' | 'setRadiance'
		>;
	let handle = $state<OddsHandle | undefined>();
	/** The share state as it mounts is the defaults (as in the Visualizers). */
	let defaults: string | undefined;
	function register(h: OddsHandle | null | undefined) {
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

	// ── The Radiance counter's sidebar ─────────────────────────────────────
	// The line of 5★s a player listed is kept beside the odds, under an id of
	// its own: a copied link leaves it out, and opening someone else's link or
	// pressing Defaults leaves it alone.
	const LINE_ID = 'wish-line';
	let line = $state<Line>(emptyLine());
	let lineFor: string | undefined;
	$effect(() => {
		const pid = storageSession.profile?.id;
		if (!pid || lineFor === pid) return;
		lineFor = pid;
		untrack(() => (line = parseLine($state.snapshot(storageSession.instrumentState(LINE_ID)))));
	});
	/** The line as it stands now sets the counter, and whether a guarantee is held. */
	function setLine(next: Line) {
		const before = $state.snapshot(line);
		const pid = storageSession.profile?.id;
		line = next;
		storageSession.saveInstrument(LINE_ID, saveLine($state.snapshot(line)));
		const { spread, guaranteed } = readLine(next);
		if (spread) handle?.setRadiance({ ...counterOf(spread), guaranteed });
		if (before.fives.length && !next.fives.length && !next.start)
			notices.toast('success', m.vz_wish_line_cleared(), {
				actions: [
					{
						label: m.vz_undo(),
						run: () => {
							if (storageSession.profile?.id === pid) setLine(before);
						}
					}
				]
			});
	}
	/** Below the fitted layout there is no side column, so the panel is a drawer. */
	const fitted = new MediaQuery('min-width: 1024px', true);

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
		// A link is to Odds, so it opens there rather than on the Overview.
		view = 'odds';
	});

	// ── Copy link ──────────────────────────────────────────────────────────
	let copied = $state(false);
	let failed = $state(false);
	async function linkUrl(): Promise<string> {
		// A link shows its own numbers, never the reader's history.
		const state = handle?.getShareState?.() as Record<string, unknown> | undefined;
		const param = await encodeInstrumentParam(ID, state && { ...state, follow: false, own: null });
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

	/** The section about the tab you're on, or adding a history while there is none. */
	function openHelp() {
		const section = view === 'odds' ? 'wish-odds' : history || shown ? view : 'wish-history';
		menu.show(chapterSection('help', 'tracker'), section);
	}

	// ── The views ──────────────────────────────────────────────────────────
	type View = 'overview' | 'odds' | 'chases' | 'timeline';
	/**
	 * The Tracker always opens on the Overview (⚓ Nate 2026-12-15), and a
	 * profile switch takes it back there; an Odds link opens Odds.
	 */
	let view = $state<View>('overview');
	let viewFor: string | undefined;
	$effect(() => {
		const p = storageSession.profile;
		if (!p || viewFor === p.id) return;
		const first = viewFor === undefined;
		viewFor = p.id;
		untrack(() => {
			pick = null;
			focus = -1;
			banner = 'character';
			if (!(first && linked)) view = 'overview';
		});
	});
	function showView(v: View) {
		turnTo(() => (view = v));
	}
	/**
	 * From the Overview: its charts are the character banner's, so they open on
	 * it, and another banner's pity opens on its own.
	 */
	function openFromOverview(v: View, on: HistoryBanner = 'character') {
		turnTo(() => {
			banner = on;
			view = v;
		});
	}
	const VIEWS = $derived<{ id: View; label: string }[]>([
		{ id: 'overview', label: m.tr_view_overview() },
		{ id: 'odds', label: m.tr_view_odds() },
		{ id: 'chases', label: m.tr_view_chases() },
		{ id: 'timeline', label: m.tr_view_timeline() }
	]);

	// ── The wish history ───────────────────────────────────────────────────
	// Read once per change of the stored log: a plain copy, so the views never
	// walk a reactive proxy of tens of thousands of rows.
	const log = $derived(readWishLog($state.snapshot(storageSession.profile?.wishLog)));
	const history = $derived(
		log?.banners.character?.length ? characterHistory(log.banners.character) : null
	);
	/**
	 * The banner the Timeline shows, and the Chases too where it has a chase to
	 * show: on the standard banner or the Chronicled Wish, the Chases show the
	 * first banner they can, and the Timeline keeps its own.
	 */
	let banner = $state<HistoryBanner>('character');
	const chartView = $derived(view === 'chases' ? 'chases' : 'timeline');
	const banners = $derived(bannersIn(log, chartView));
	const shownBanner = $derived(banners.includes(banner) ? banner : banners[0]);
	const shown = $derived(
		shownBanner === 'character'
			? history
			: shownBanner
				? bannerHistory(shownBanner, log!.banners[shownBanner]!)
				: null
	);
	/**
	 * Change the view or the banner. A wish's place is its own banner's, so a
	 * change of banner starts at the newest, and keeps the highlight only where
	 * the new banner has it too.
	 */
	function turnTo(change: () => void) {
		const from = shownBanner;
		hot = null;
		change();
		if (shownBanner === from) return;
		focus = -1;
		if (pick && !(shown && pulledItems(shown).some((p) => p.name === pick))) pick = null;
	}
	const pickBanner = (b: HistoryBanner) => turnTo(() => (banner = b));
	/** What Odds stands on while From history is lit. */
	const oddsFromHistory = $derived(history ? historyOdds(history, log?.banners.weapon) : null);
	let follow = $state(false);
	/** Where Odds is set to stand, which the Overview shows with no history. */
	const oddsStanding = $derived(
		handle?.standing() ?? { pity: 0, guaranteed: false, counter: null, spread: null }
	);
	/** The side column is the Chases' and the Timeline's history. Odds' sidebar
	 *  is its own, beside its chart, under its headline and controls. */
	const hasAside = $derived(!!shown && (view === 'chases' || view === 'timeline'));

	/**
	 * Odds' sidebar and the tabs that head it (⚓ Nate 2026-12-31). With a
	 * history, the view is whose numbers the chart uses, so choosing a tab turns
	 * the chart to it; with none, From history is where one is imported.
	 *
	 * Radiance counter always opens, as there is nothing to choose without its
	 * view. From history only turns the chart while the sidebar is closed, and
	 * opens on a second click. Clicking the tab whose view is open closes it.
	 */
	type Side = 'counter' | 'history';
	let sideOpen = $state(false);
	let asked = $state<Side>('counter');
	const sideView = $derived<Side>(history ? (follow ? 'history' : 'counter') : asked);
	const tabs = $derived(handle?.tabsFor() ?? null);
	const sideShown = $derived(sideOpen && view === 'odds' && tabs === 'both');
	const lit = $derived<Side | null>(history || sideShown ? sideView : null);
	function pickCounter() {
		if (sideShown && sideView === 'counter') {
			sideOpen = !fitted.current;
			return;
		}
		handle?.followHistory(false);
		asked = 'counter';
		sideOpen = true;
	}
	function pickHistory() {
		if (tabs === 'history') handle?.followHistory(!follow);
		else if (history && !follow) handle?.followHistory(true);
		else if (sideShown && sideView === 'history') sideOpen = !fitted.current;
		else {
			asked = 'history';
			sideOpen = true;
		}
	}

	// ── Shared by the Chases and the Timeline ──────────────────────────────
	/** The highlighted character, 5★ or 4★. */
	let pick = $state<string | null>(null);
	/**
	 * The wish both views are on: the Chases' chosen column is the one it falls
	 * in, and the Timeline's cursor sits on it (concept A with C's link,
	 * ⚓ Nate 2026-12-14). -1 is each view's own default: the newest finished
	 * chase, and the newest wish.
	 */
	let focus = $state(-1);
	/**
	 * The chase under the pointer, in the Chases or in its panel: each lights
	 * the other's (⚓ Nate 2026-12-15).
	 */
	let hot = $state<HotChase>(null);
	// A highlight the history no longer holds (another export, or none) lets go.
	$effect(() => {
		const h = shown;
		untrack(() => {
			if (pick && !(h && pulledItems(h).some((p) => p.name === pick))) pick = null;
			if (!h || focus >= h.wishes.length) focus = -1;
		});
	});
	/** The share card: open or not, and its choices, kept while the tool is open. */
	let sharing = $state(false);
	let card = $state(newCard());
	let fileInput = $state<HTMLInputElement>();
	let reading = $state(false);
	let importError = $state<LogError | null>(null);
	const errorText = (e: LogError) =>
		e === 'not-a-workbook'
			? m.vz_wish_that_file_isn_t_a_spreadsheet_in_paimon()
			: e === 'not-paimon'
				? m.vz_wish_that_spreadsheet_isn_t_a_paimon_moe_wish()
				: m.vz_wish_that_export_has_no_character_banner();

	/** Read an export and merge it into the profile's history. */
	async function importFile(file: File | undefined) {
		if (!file || reading) return;
		reading = true;
		importError = null;
		try {
			const r = await readPaimonLog(await file.arrayBuffer());
			if (typeof r === 'string') {
				importError = r;
				if (log || view === 'odds') notices.toast('error', errorText(r));
				return;
			}
			const added = await storageSession.mergeWishLog(r);
			if (added === null) return;
			notices.toast('success', added > 0 ? m.tr_added({ count: added }) : m.tr_added_none());
			// Odds turns to the history just imported, wherever it came from.
			handle?.followHistory(true);
		} catch {
			importError = 'not-a-workbook';
		} finally {
			reading = false;
			if (fileInput) fileInput.value = '';
		}
	}
	/** Remove history, with Undo; the Undo checks the profile is still the one. */
	async function removeHistory() {
		const before = readWishLog($state.snapshot(storageSession.profile?.wishLog));
		const pid = storageSession.profile?.id;
		if (!before || !(await storageSession.setWishLog(undefined))) return;
		notices.toast('success', m.tr_history_removed(), {
			actions: [
				{
					label: m.vz_undo(),
					run: () => {
						if (storageSession.profile?.id === pid) void storageSession.setWishLog(before);
					}
				}
			]
		});
	}
</script>

<input
	bind:this={fileInput}
	class="wt-file"
	type="file"
	accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
	tabindex="-1"
	aria-hidden="true"
	onchange={(e) => importFile(e.currentTarget.files?.[0])}
/>

<ToolStack>
	{#snippet bandBFull()}
		<div class="wt-band">
			<div class="segment wt-views" role="radiogroup" aria-label={m.tr_views()}>
				{#each VIEWS as v (v.id)}
					<button
						class="btn btn--sm"
						class:is-active={view === v.id}
						role="radio"
						aria-checked={view === v.id}
						onclick={() => showView(v.id)}>{v.label}</button
					>
				{/each}
			</div>
			<!-- The view's own actions, then the frame's, which stay put in every
			     view: Add an export, and one ⋯ with How it works, Report a
			     problem, and Remove history. -->
			<span class="wt-actions">
				{#if view === 'odds' && handle?.reset}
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
				{#if view === 'odds' && handle?.getShareState}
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
				{#if view === 'overview' && history}
					<button
						class="btn btn--sm btn--glass"
						aria-label={m.tr_card()}
						onclick={() => (sharing = true)}
					>
						<Mark name="share" size={12} />
						<span class="wt-word">{m.tr_card()}</span>
					</button>
				{/if}
				<button
					class="btn btn--sm btn--glass"
					aria-label={m.tr_add_export()}
					disabled={reading}
					onclick={() => fileInput?.click()}
				>
					<Mark name="addFile" size={12} />
					<span class="wt-word">{m.tr_add_export()}</span>
				</button>
				<BandMenu compact glass size="sm" mark="more" ariaLabel={m.tr_more_history_actions()}>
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
						{#if log}
							<button
								class="band-menu-item"
								role="menuitem"
								onclick={() => {
									close();
									void removeHistory();
								}}><Mark name="delete" /> {m.tr_remove_history()}</button
							>
						{/if}
					{/snippet}
				</BandMenu>
			</span>
		</div>
	{/snippet}

	{#snippet surface()}
		<div class="wt" class:has-aside={hasAside}>
			<div class="wt-main">
				<!-- `ws-tile-wish`: the id the Help screenshot script finds the tile by.
			     Odds stays mounted while another view shows, so its state and the
			     profile's copy of it never part. -->
				<section id="ws-tile-wish" class="wt-tile" hidden={view !== 'odds'}>
					<div class="wt-body scroll-fade" use:scrollFade>
						<WishInstrument
							bind:this={() => handle, register}
							bind:follow
							fromHistory={oddsFromHistory}
							onImport={(file) => (file ? importFile(file) : fileInput?.click())}
							tabs={oddsTabs}
							side={sideShown && fitted.current ? side : null}
						/>
					</div>
				</section>
				{#if view === 'overview'}
					<section class="wt-tile">
						<div class="wt-body scroll-fade" use:scrollFade>
							{#if history}
								<OverviewView {history} {log} onOpen={openFromOverview} />
							{:else}
								{@render empty('chases', true)}
							{/if}
						</div>
					</section>
				{:else if view !== 'odds'}
					<section class="wt-tile">
						<div class="wt-body wt-history">
							{#if shown}
								<!-- A banner is a fresh chart: its own zoom, scroll, and measure. -->
								{#key shownBanner}
									{#if view === 'chases'}
										<ChasesView
											history={shown}
											{banners}
											onBanner={pickBanner}
											bind:pick
											bind:hot
											{focus}
											onFocus={(i) => (focus = i)}
										/>
									{:else}
										<TimelineView
											history={shown}
											{banners}
											onBanner={pickBanner}
											bind:pick
											{focus}
											onFocus={(i) => (focus = i)}
										/>
									{/if}
								{/key}
							{:else}
								{@render empty(view === 'timeline' ? 'timeline' : 'chases', false)}
							{/if}
						</div>
					</section>
				{/if}
			</div>
			{#if shown && (view === 'chases' || view === 'timeline')}
				<div class="wt-aside">
					<TrackerAside
						history={shown}
						{view}
						{focus}
						{pick}
						bind:hot
						onFocus={(i) => (focus = i)}
					/>
				</div>
			{/if}
		</div>
	{/snippet}
</ToolStack>

<AsideSheet
	open={sideShown && !fitted.current}
	title={m.vz_wish_radiance_counter()}
	width="23rem"
	head={sheetTabs}
	onClose={() => (sideOpen = false)}
>
	{@render radiance(true)}
</AsideSheet>

{#snippet tabsAt(place: 'side' | 'bar' | 'sheet')}
	{#if tabs === 'both' || (tabs === 'history' && oddsFromHistory && oddsFromHistory.weaponPity !== null)}
		<RadianceTabs
			own={handle?.ownCounter() ?? { counter: null, spread: null }}
			imported={oddsFromHistory}
			{lit}
			showing={sideShown ? sideView : null}
			only={tabs === 'history'}
			{place}
			onCounter={pickCounter}
			onHistory={pickHistory}
			onToggle={() => (sideOpen = !sideOpen)}
		/>
	{/if}
{/snippet}
{#snippet oddsTabs()}{@render tabsAt(fitted.current ? 'side' : 'bar')}{/snippet}
{#snippet sheetTabs()}{@render tabsAt('sheet')}{/snippet}
{#snippet side()}{@render radiance(false)}{/snippet}

{#snippet radiance(sheet: boolean)}
	<RadiancePanel
		view={sideView}
		standing={oddsStanding}
		{line}
		{history}
		importing={reading}
		{sheet}
		onCounter={(counter) => handle?.setRadiance({ counter, spread: null })}
		onLine={setLine}
		onImport={() => fileInput?.click()}
	/>
{/snippet}

{#if sharing && history}
	<ShareCard {history} {log} bind:pick={card} onClose={() => (sharing = false)} />
{/if}

{#snippet empty(art: 'chases' | 'timeline', overview: boolean)}
	<NoHistory
		{art}
		body={!log
			? m.tr_empty_body()
			: overview
				? m.tr_no_character_wishes()
				: m.tr_no_chases_wishes()}
		{reading}
		error={importError && errorText(importError)}
		onChoose={() => fileInput?.click()}
		onFile={importFile}
		odds={overview ? oddsStanding : undefined}
		onOdds={() => showView('odds')}
	/>
{/snippet}

<style>
	/* The Visualizers' one-tile layout (`visualizers/+page.svelte`, whose
	   comments say why each rule is there), for a tool with one instrument. */
	.wt-band {
		display: flex;
		align-items: center;
		gap: var(--band-item-gap, 4px);
		min-width: 0;
	}
	/* The tabs' track wears the glass and stands at the band's control height;
	   the tabs sit inside its 2px and take the segment's own fill hover (the
	   Builder's `.tb-show`). */
	.wt-views {
		flex-shrink: 0;
		box-sizing: border-box;
		height: var(--band-ctrl-h);
		background: var(--surface);
	}
	.wt-views > .btn {
		height: calc(var(--band-ctrl-h) - 4px);
	}
	/* A button on the share card's dialog or on Odds' popovers stands on slate,
	   where the site's hover is a hair off its resting plate. 🎛️ The lift. */
	:global(.im:has(.sc)),
	:global(.band-menu:has(.wi-pop)) {
		--btn-face-hover: color-mix(in srgb, var(--neutral) 55%, var(--surface));
	}
	.wt-file {
		display: none;
	}
	/* The hidden view keeps its place in the DOM, not on the page. */
	.wt-tile[hidden] {
		display: none;
	}
	.wt-history {
		display: flex;
		flex-direction: column;
		gap: var(--inst-gap-in);
	}
	/* 🎛️ The side column's width (the Crit heatmap's side), and the night
	   between it and the chart. Then the Overview's two figure sizes (every
	   figure is one or the other), a label's and a detail's, all following the
	   view's width, with its tiles' inset and glass; the view for no history
	   shares them. */
	.wt {
		--ov-t1: clamp(3rem, 4.8cqi, 6.5rem);
		--ov-t2: clamp(1.5rem, 2.1cqi, 2.75rem);
		--ov-t3: clamp(var(--fs-lg), 0.95cqi, var(--fs-2xl));
		--ov-t4: clamp(var(--fs-sm), 0.76cqi, var(--fs-lg));
		/* The titles of the view for no history. */
		--ov-title: max(var(--ov-t2), var(--fs-4xl));
		--ov-inset: 1.25rem;
		--ov-glass: var(--glass-sheer);
		--wt-aside-w: 21.5rem;
		--wt-aside-gap: 2rem;
	}
	.wt-main {
		display: grid;
		grid-template-rows: minmax(0, 1fr);
		min-width: 0;
		min-height: 0;
	}
	/* Below the fitted layout, the column follows the chart. */
	.wt-aside {
		min-width: 0;
		margin-top: 2rem;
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
		.wt.has-aside {
			grid-template-columns: minmax(0, 1fr) var(--wt-aside-w);
			column-gap: var(--wt-aside-gap);
		}
		.wt-tile {
			container-type: size;
		}
		.wt-aside {
			margin-top: 0;
			min-height: 0;
		}
		.wt-body {
			margin-block: calc(var(--room-top) * -1) calc(var(--room-bottom) * -1);
			padding-block: var(--room-top) var(--room-bottom);
			overflow-y: auto;
			overscroll-behavior-y: contain;
		}
	}
</style>
