<script lang="ts">
	import { characterName } from '$lib/i18n/gameNames';
	import { travelerTwin } from '$lib/travelerTwin.svelte';
	import { elementIcon } from '$lib/data/elementIcons.generated';
	import { onMount, tick, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { claimVeilReady, afterPaint } from '$lib/landing/veilReady';
	import { getAllCharacterIndex } from '$lib/data/characterLookup';
	import { newestFirst } from '$lib/utils/release';
	import {
		constellations,
		siteSettings,
		ownership,
		theaterOff,
		type SavedNotation
	} from '$lib/stores';
	import { warmAvatars } from '$lib/utils/warmAvatars';
	import {
		FACETS,
		conCapFor,
		facetBadges,
		splitRoster,
		type ConMode,
		type FacetKey,
		type OwnershipView
	} from './lib/facets';
	import { afterNavigate, goto } from '$app/navigation';
	import { hrefTo, routeOf } from '$lib/i18n/paths';
	import { openCoverage } from '$lib/coverage/openCoverage';
	import { rotationTabs as rt } from '$lib/rotationTabs.svelte';
	import { rotationLabel } from '$lib/storage/convert';
	import { documentBar } from '$lib/documentBar.svelte';
	import type { TeamRecord } from '$lib/storage/records';
	import { notices, namedMessage, type NoticeAction, type NoticeText } from '$lib/notices.svelte';
	import { m } from '$lib/paraglide/messages';
	import Msg from '$lib/components/Msg.svelte';
	import { ControlAnswer, sayOutcome } from '$lib/controlAnswer.svelte';
	import { INVALID_SHARE_LINK, NO_TEAM_IN_LINK } from '$lib/storage/arrivals';
	import {
		BOARD_TEAM_LIMIT,
		boardFocus,
		boards,
		effectiveCon,
		heldElsewhere,
		slotOfCharacter,
		pinnedRotation,
		teamCon,
		type BoardTeam
	} from '$lib/boards.svelte';
	import { boardBar } from '$lib/boardBar.svelte';
	import { library } from '$lib/library.svelte';
	import { SEASONS, liveSeasons } from '$lib/endgame';
	import { cycleAt, lineupCycle } from '$lib/endgameCycle';
	import { decodeBoard } from '$lib/utils/boardUrl';
	import { FOLD_LENS_W, TB_WIPE_MS } from './lib/dock';
	import { motion } from '$lib/motion';
	import { below, short } from '$lib/media.svelte';
	import ToolStack from '$lib/components/ToolStack.svelte';
	import SeasonPicker from './lib/SeasonPicker.svelte';
	import TheaterPickers from './lib/TheaterPickers.svelte';
	import TheaterView from './lib/TheaterView.svelte';
	import {
		THEATER_SEASONS,
		autoCast,
		canInvite,
		castRoom,
		currentTheater,
		defaultMode,
		eligibleCast,
		fitsSeason,
		liveTheaterSeasons,
		modeVerdicts,
		toggleCast,
		type TheaterMode,
		type TheaterSeason
	} from '$lib/theater';
	import { scrollFade } from '$lib/actions/scrollFade';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import CharacterCard, { type CardGlyph } from '$lib/components/CharacterCard.svelte';
	import CharacterGrid, { type GridSection } from '$lib/components/CharacterGrid.svelte';
	import type { GridFilters } from '$lib/characterFilters';
	import DetailCard from '$lib/components/DetailCard.svelte';
	import SwapDelta from './lib/SwapDelta.svelte';
	import BoardView from './lib/BoardView.svelte';
	import CharacterFilterStrip from '$lib/components/CharacterFilterStrip.svelte';
	import MoreFilters from '$lib/components/MoreFilters.svelte';
	import { buildRoleSections, categoryOf } from './lib/atlas';
	import type { RoleCategory, RoleFilter } from '$lib/capabilities/roles';
	import { characterRoles } from '$lib/data/characterRoles.generated';
	import type { RolePosition, RoleFunction, CharacterIndexEntry } from '$lib/types/character';
	import {
		parseTeamParam,
		swapDelta,
		swapSections,
		teamHue,
		teamLabel,
		type SwapSection,
		type SwapTier
	} from './lib/team';
	import { FINGERPRINT } from '$lib/fingerprint';
	import { stripDeepLinkParams } from '../lib/deepLinkUrl';

	// ---------------------------------------------------------------------------
	// Roster (eager index; full payloads stay lazy behind the detail card)
	// ---------------------------------------------------------------------------

	// ⚓ Newest first (Nate 2026-10-13) — "is the new release in yet?" is the
	// first question a visit brings, as on the Coverage page.
	const roster = getAllCharacterIndex()
		.filter((c) => c.id !== 'blank')
		.sort(newestFirst);
	const rosterIds = new Set(roster.map((c) => c.id));

	// ---------------------------------------------------------------------------
	// SSR/hydration safety (see project_rotation_planner_ssr_fix): the server and
	// the first client paint render the deterministic default (no personalization);
	// localStorage-backed stores apply after mount.
	// ---------------------------------------------------------------------------

	// Hold the loading veil until the personalized view (roster constellations,
	// ownership, saved facets) has replaced the deterministic default paint.
	// Claimed at init (see veilReady.ts); no-op unless this load has a veil.
	const releaseVeil = claimVeilReady();

	let mounted = $state(false);
	onMount(() => {
		mounted = true;
		warmAvatars();
		afterPaint(releaseVeil);
	});

	// URL param consumption lives in afterNavigate, NOT onMount: on chained SPA
	// navigation the component mounts before the router updates location, so
	// onMount reads the PREVIOUS page's URL and silently drops the params.
	// Two hard-won rules (post-merge probe forensics, 2026-07-13):
	// - afterNavigate ALSO fires on the navigation that REMOVES this component,
	//   with nav.to pointing at the OTHER page — consuming its params here
	//   strips them before the destination can read them. Guard on nav.to.
	// - read nav.to.url, never window.location — location can lag the router.
	//
	// Three inbound params, each stripped after reading:
	// - ?team=a,b,c,d — an external deep link: the team lands on the ACTIVE
	//   BOARD (§9.7), not in a rotation tab.
	// - ?b= — a shared lineup.
	// - ?swap=N — the planner's bench ⇄: swap mode on slot N of the Planner's
	//   OWN team, drawn as a temporary row on top of the lineup (§10.3, §11.6
	//   item 20). The team does not travel — it is the Planner's document —
	//   so the slot index is the entire payload.
	afterNavigate((nav) => {
		const url = nav.to?.url;
		if (!url || !routeOf(url).endsWith('/builder')) return;
		const teamParam = url.searchParams.get('team');
		const swapParam = url.searchParams.get('swap');
		const boardParam = url.searchParams.get('b');
		if (!teamParam && !swapParam && !boardParam) return;
		// ⛔ Not $app/navigation's replaceState — see stripDeepLinkParams. This is
		// the call site that carried NO reason at all, and `?swap=` arrives here
		// cold from the planner's ⇄.
		stripDeepLinkParams(url);
		if (teamParam) {
			const imported = parseTeamParam(teamParam, (id) => rosterIds.has(id));
			const ids = imported.filter((s): s is string => s !== null);
			// ↻ 2026-10-08: onto the ACTIVE BOARD (§9.7), not into a rotation tab —
			// the Builder's document is the board now.
			if (ids.length > 0) {
				boardBar.receiveTeam(ids);
				showLineup();
			} else notices.toast('warning', NO_TEAM_IN_LINK());
		}
		if (boardParam) {
			// A shared lineup (`?b=`). Async decode, then a new document in
			// Theorycraft (boardBar.receive).
			void decodeBoard(boardParam).then((shared) => {
				if (!shared) {
					notices.toast('error', INVALID_SHARE_LINK());
					return;
				}
				boardBar.receive(shared, (id) => rosterIds.has(id));
				showLineup();
			});
			return;
		}
		if (swapParam !== null) {
			// Validated, not trusted: this is a URL, so anyone can type ?swap=9.
			const n = Number(swapParam);
			if (Number.isInteger(n) && n >= 0 && n < 4) {
				pendingSwapSlot = n;
				tab = 'characters';
			} else notices.toast('warning', m.tb_that_link_asks_for_a_team_slot_that());
		}
	});

	// ---------------------------------------------------------------------------
	// THE PARTY SETUP SHAPE (design doc §11.2, build step 1)
	//
	// ⚓ The board is DOCKED on the right at a fixed width, where Genshin's
	// endgames always put it; the roster column is the only thing that grows and
	// shrinks, so the board's layout can be made stable. No view switch and no
	// wipe on a wide screen — the old Roster | Roster + board control kept the
	// ROSTER as the subject, and the thing you build was its add-on.
	// Below the dock the two are TABS — Characters | Lineup — and the board
	// slides in over the roster. Both panes stay MOUNTED while hidden, so each
	// keeps its scroll and filters.
	// ---------------------------------------------------------------------------

	type PaneTab = 'characters' | 'lineup';
	let tab = $state<PaneTab>('characters');
	/** Below the dock the panes are tabs. ⚠ The literal is in the CSS too
	 *  (`@media (max-width: 54rem)`) — custom properties can't reach a query.
	 *  ⏳ DEMO 2026-10-20: the dock from `toolMin` (was `wide`), with a
	 *  compact board between the two (see --tb-board-w). */
	const tabbed = $derived(below('toolMin'));
	/** ↻ Responsive sweep §3 item 5 (⚓ Nate 2026-10-15): on a SHORT screen
	 *  (`(max-height: 30rem)`, breakpoints.ts § THE HEIGHT AXIS) the roster's
	 *  head — filter strip, hint, destination banner — rides INSIDE the grid's
	 *  scroller instead of pinned over it. Pinned, it left the grid 13–83px of a
	 *  landscape phone (a card is ~120). */
	const headScrolls = $derived(short());
	/** Which pane is showing — on a wide screen, both. */
	const showing = $derived<'both' | PaneTab>(tabbed ? tab : 'both');
	/** The board pane's visible height (the Abyss banner sizes to it). */
	let boardPaneH = $state(0);
	let boardPaneEl = $state<HTMLElement>();
	/** The board pane's block padding — its reach into the scene above and
	 *  below (app.css § THE FADE ENDS AT THE NEIGHBOUR). clientHeight includes
	 *  it, and the board fits its rows to the CONTENT box. */
	const boardPadY = $derived.by(() => {
		void boardPaneH;
		if (!boardPaneEl) return 0;
		const cs = getComputedStyle(boardPaneEl);
		return (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
	});

	/** Show the lineup — a no-op beside the dock, the tab below it. */
	function showLineup(): void {
		tab = 'lineup';
	}

	/** The saved rotations a team can pin (phase 3): the profile's rotation
	 *  DOCUMENTS (a pin names a document since 2a). */
	let sessionMod = $state<typeof import('$lib/storage/session.svelte') | null>(null);
	onMount(() => {
		void import('$lib/storage/session.svelte').then((m) => (sessionMod = m));
	});
	let storeRotations = $state<SavedNotation[]>([]);
	$effect(() => {
		const m = sessionMod;
		if (!m) return;
		const s = m.storageSession;
		void s.version;
		void s.profile?.id;
		void s.savedRotations().then((list) => (storeRotations = list));
	});
	const bank = $derived(storeRotations);
	/** The Planner's document as the top bar names it: its stored name, else
	 *  derived from its team (§4.2). */
	const plannerDocName = $derived(
		sessionMod?.storageSession.nameOf(rt.tab.id) ?? rotationLabel(rt.seats)
	);

	/** The Theorycraft profile has NO roster (↻ 2026-10-25): nothing is owned,
	 *  wishlisted or levelled there, so the controls that read a roster go —
	 *  Owned/Wishlist, the "My constellations" lens and the empty-roster hint.
	 *  Undecided (false) until the lazy session has loaded. */
	const theorycraft = $derived(sessionMod?.storageSession.profile?.kind === 'theorycraft');

	/** A team placed from Teams' Add to a lineup (design §3) arrives selected,
	 *  on the Lineup, so you see where it went. */
	$effect(() => {
		const id = boardFocus.teamId;
		if (!id || !board.teams.some((t) => t.id === id)) return;
		untrack(() => {
			boardFocus.teamId = null;
			chosenTeamId = id;
			showLineup();
		});
	});

	/** The cold start below the dock: a board with anyone on it opens on the
	 *  Lineup, an empty one on the Characters it is waiting for. Runs once —
	 *  after that, the tab is the reader's. */
	let tabSeeded = false;
	$effect(() => {
		if (tabSeeded || !boards.restored || !mounted) return;
		tabSeeded = true;
		if (pendingSwapSlot === null && !errandOpen && boardHasAnyone) tab = 'lineup';
	});

	/** The character cell's width in band B — it folds the lens into More
	 *  when the cell runs out (`FOLD_LENS_W`, lib/dock). 0 before the first
	 *  measure, so the first paint is the folded one. */
	let charCellW = $state(0);
	const foldLens = $derived(charCellW < FOLD_LENS_W);
	/** Where Owned/Wishlist live: the filter strip's first group at width,
	 *  More below `compact` (where the strip is plates), and nowhere in
	 *  Theorycraft. */
	const ownershipInMore = $derived(below('compact') && !theorycraft);
	/** ↻ 2026-10-25 demo: first tried as the filter strip's first group, which
	 *  wrapped the strip to two rows at a 1456px window (the column is ~715px
	 *  and the strip was already full). Now a two-mark pair in the band, after
	 *  Search. */
	const ownershipInBand = $derived(!below('compact') && !theorycraft);
	const OWN_TOGGLES = [
		{ key: 'owned', mark: 'check', label: m.tb_owned_b62f() },
		{ key: 'wishlist', mark: 'wish', label: m.tb_wishlist() }
	] as const;

	// ── The board ─────────────────────────────────────────────────────────────

	const board = $derived(boards.board);

	// The Planner's ⇄ row (swap mode, below) — declared here because the
	// selection reads it.
	const ERRAND_ID = 'planner-errand';
	let errandOpen = $state(false);
	/** The slot asked for, until the tabs are restored and it can be read. */
	let pendingSwapSlot = $state<number | null>(null);
	const errandTeam = $derived<BoardTeam | null>(
		errandOpen
			? {
					id: ERRAND_ID,
					slots: rt.slots.map((s) => (s === 'blank' ? null : s)),
					con: { ...rt.tabCon }
				}
			: null
	);
	/** A team by id — the board's, or the Planner's temporary row. */
	const teamById = (id: string): BoardTeam | undefined =>
		id === ERRAND_ID ? (errandTeam ?? undefined) : board.teams.find((t) => t.id === id);

	const boardHasAnyone = $derived(board.teams.some((t) => t.slots.some((s) => s !== null)));

	/** THE TEAM the roster's picks fill (Nate 2026-10-09, the game's own model):
	 *  a ROW is selected, never a slot, and picks land in its earliest empty
	 *  slot in the order clicked. `chosenTeamId` is the reader's click; with
	 *  none, the selection FOLLOWS the board — the first team with room, else
	 *  the first — so four picks fill a team and the fifth starts the next.
	 *  ⚠ The library places only into a CHOSEN team: a default is not a
	 *  request to replace someone's lineup. */
	let chosenTeamId = $state<string | null>(null);
	$effect(() => {
		if (chosenTeamId && !teamById(chosenTeamId)) chosenTeamId = null;
	});
	/** The team the selection is FOLLOWING: it holds while it has room, so a
	 *  move that frees a slot on an earlier team does not pull the selection
	 *  back there; a full team hands on to the next with room. */
	let followTeamId = $state<string | null>(null);
	const selectedTeam = $derived(
		(chosenTeamId === ERRAND_ID ? errandTeam : null) ??
			board.teams.find((t) => t.id === chosenTeamId) ??
			board.teams.find((t) => t.id === followTeamId && t.slots.includes(null)) ??
			board.teams.find((t) => t.slots.includes(null)) ??
			board.teams[0]
	);
	/** A pick that found the team full — the card's button and the row shake
	 *  once (a nudge, ⛔ never a dialog). */
	let nudge = $state<{ id: string; at: number } | null>(null);
	$effect(() => {
		if (!nudge) return;
		const t = setTimeout(() => (nudge = null), 600);
		return () => clearTimeout(t);
	});

	/** The order teams were last selected in, most recent first. A
	 *  character's frame wears the newest team that holds them, and turning No
	 *  repeats on keeps each one there (⚓ Nate 2026-10-11). This visit only. */
	let teamRecency = $state<string[]>([]);
	$effect(() => {
		const id = selectedTeam?.id;
		if (!id || id === ERRAND_ID) return;
		untrack(() => {
			if (teamRecency[0] !== id) teamRecency = [id, ...teamRecency.filter((x) => x !== id)];
			if (!chosenTeamId) followTeamId = id;
		});
	});
	const indexOfTeam = (teamId: string) => board.teams.findIndex((t) => t.id === teamId);
	const selectedIndex = $derived(selectedTeam ? indexOfTeam(selectedTeam.id) : 0);
	/** The selected team's name and hue — the Planner's row is neither a
	 *  battlefield nor a numbered team, and wears the gold of an errand. */
	const selectedLabel = $derived(
		selectedTeam?.id === ERRAND_ID ? m.tb_the_planner_s_team() : teamLabel(board, selectedIndex)
	);
	const selectedHue = $derived(
		selectedTeam?.id === ERRAND_ID ? 'var(--accent)' : teamHue(selectedIndex)
	);

	/** The frame a card wears: the most recently selected team holding them. */
	function frameOf(id: string): { hue: string; slot: number } | undefined {
		const order = [...teamRecency, ...board.teams.map((t) => t.id)];
		for (const teamId of order) {
			const t = indexOfTeam(teamId);
			const slot = board.teams[t]?.slots.indexOf(id) ?? -1;
			if (slot >= 0) return { hue: teamHue(t), slot: slot + 1 };
		}
		return undefined;
	}

	/** A pick lands in the selected team's EARLIEST empty slot. Returns
	 *  whether that filled the team, or null when it was already full (the
	 *  nudge). ↻ A character on ANOTHER team never gets here while this team
	 *  has room — that pick takes them off it first (`leavingFrom`). */
	function placeOnBoard(id: string): boolean | null {
		const team = selectedTeam;
		if (!team) return null;
		const i = team.slots.indexOf(null);
		// The Planner's row changes by swapping only — its edits are the
		// notation's, made where the rotation is.
		if (i < 0 || team.id === ERRAND_ID) {
			nudge = { id, at: Date.now() };
			return null;
		}
		boards.setSlot(board.id, team.id, i, id);
		return team.slots.filter((s) => s === null).length === 1;
	}

	/** ⚓ The game's two clicks (Nate 2026-10-18, ↻ §11.6's "a pick MOVES"):
	 *  under No repeats, a pick of a character on ANOTHER team, while the
	 *  selected team has room, takes them off that team and adds nothing —
	 *  the next pick adds them. Returns that team, or undefined when the pick
	 *  is an ordinary one. ⚠ A FULL selected team still only nudges (the game
	 *  does nothing there), and the Planner's row only swaps. */
	function leavingFrom(id: string): BoardTeam | undefined {
		const team = selectedTeam;
		if (!team || team.id === ERRAND_ID || !team.slots.includes(null)) return undefined;
		return heldElsewhere(board, team.id, id);
	}

	/** The team a pick of `id` would take them off, by name. */
	function leavingLabel(id: string): string | undefined {
		const from = leavingFrom(id);
		return from ? teamLabel(board, indexOfTeam(from.id)) : undefined;
	}

	/** Take `id` off `from` through the ordinary removal (a pin drops as with
	 *  any member change); a toast says so, with Undo. */
	function leaveTeam(id: string, from: BoardTeam): void {
		const boardId = board.id;
		const snapshot = board.teams.map((t) => ({ ...t, slots: [...t.slots] }));
		// The one who LEAVES: for a Traveler, the variant that team holds.
		const i = slotOfCharacter(from.slots, id);
		const left = from.slots[i] ?? id;
		boards.setSlot(boardId, from.id, i, null);
		notices.toast(
			'success',
			namedMessage(m.tb_left_left_id, {
				name: [nameOf(left)],
				team: teamLabel(board, indexOfTeam(from.id))
			}),
			{
				actions: [{ label: m.tb_undo(), run: () => boards.restoreTeams(boardId, snapshot) }]
			}
		);
	}

	/** The Lineup's Clear (2026-10-20): every team emptied in one press,
	 *  the teams themselves kept, and the rail's notice carries Undo — the
	 *  Builder's net for a lineup edit, so no two-step confirm. */
	function clearLineup(): void {
		const boardId = board.id;
		const snapshot = board.teams.map((t) => ({ ...t, slots: [...t.slots] }));
		boards.clearTeams(boardId);
		notices.toast('success', m.tb_lineup_cleared(), {
			actions: [{ label: m.tb_undo(), run: () => boards.restoreTeams(boardId, snapshot) }]
		});
	}

	/** A team off a Custom lineup: done at once, with Undo (notices §5: a
	 *  smaller destructive action takes Undo, not a confirm). An empty team
	 *  goes quietly, as there is nothing to bring back. */
	function removeTeam(teamId: string): void {
		const boardId = board.id;
		const i = indexOfTeam(teamId);
		const team = board.teams[i];
		if (!team) return;
		const snapshot = board.teams.map((t) => ({ ...t, slots: [...t.slots] }));
		const label = teamLabel(board, i);
		boards.removeTeam(boardId, teamId);
		if (team.slots.some((x) => x !== null))
			notices.toast('success', namedMessage(m.tb_removed_label, { team: label }), {
				actions: [{ label: m.tb_undo(), run: () => boards.restoreTeams(boardId, snapshot) }]
			});
	}

	/** No repeats ON settles repeats at once, taking a character off every
	 *  team but one: said, with Undo, whenever anyone actually left. */
	function toggleNoRepeats(): void {
		const boardId = board.id;
		if (board.noRepeats) return boards.setNoRepeats(boardId, false);
		const snapshot = board.teams.map((t) => ({ ...t, slots: [...t.slots] }));
		const count = (ts: readonly BoardTeam[]) =>
			ts.reduce((n, t) => n + t.slots.filter((x) => x !== null).length, 0);
		const before = count(snapshot);
		boards.setNoRepeats(boardId, true, teamRecency);
		const left = before - count(board.teams);
		if (left > 0)
			notices.toast('success', m.tb_no_repeats_count_repeated_characters({ count: left }), {
				actions: [
					{
						label: m.tb_undo(),
						run: () => {
							boards.restoreTeams(boardId, snapshot);
							boards.setNoRepeats(boardId, false);
						}
					}
				]
			});
	}

	/** Out of the SELECTED team, leaving its slot empty — the others keep
	 *  their places, as in the game, and the next pick fills the gap. */
	function removeFromBoard(id: string): void {
		const team = selectedTeam;
		const i = team?.slots.indexOf(id) ?? -1;
		if (team && i >= 0 && team.id !== ERRAND_ID) boards.setSlot(board.id, team.id, i, null);
	}

	/** A saved team into a row (Teams, at the row's right). Undo is offered
	 *  whenever the pick moved something that was already on the board. */
	function fillFromTeam(rowId: string, saved: TeamRecord): void {
		const boardId = board.id;
		const snapshot = board.teams.map((t) => ({ ...t, slots: [...t.slots] }));
		const row = teamById(rowId);
		const moved =
			!!row?.slots.some(Boolean) ||
			(board.noRepeats &&
				board.teams.some(
					(t) => t.id !== rowId && saved.slots.some((id) => id && t.slots.includes(id))
				));
		boards.setTeam(boardId, rowId, saved.slots, saved.id);
		chosenTeamId = rowId;
		if (moved)
			notices.toast(
				'success',
				namedMessage(m.tb_placed_slots, { team: saved.name || rotationLabel(saved.slots) }),
				{
					actions: [{ label: m.tb_undo(), run: () => boards.restoreTeams(boardId, snapshot) }]
				}
			);
	}

	/** Open a team in the Planner: its pinned rotation, else the team itself,
	 *  seated and resting (§10.2; design §8.1). Either opens in a NEW tab, so
	 *  nothing open is replaced. */
	function openInPlanner(team: BoardTeam): void {
		// ⚓ The team plans in the CURRENT profile (build plan §13, phase 3): an
		// arriving document would open in Theorycraft.
		void (async () => {
			const { storageSession } = await import('$lib/storage/session.svelte');
			const pin = team.pinnedRotationId;
			if (pin && (await storageSession.exists(pin))) await storageSession.open(pin);
			else await storageSession.planTeam(team.slots, team.con, team.teamId);
			void goto(hrefTo('/planner'));
		})();
	}

	/** ⚓ An UNTOUCHED Stygian or Abyss board follows the game's cycle; an
	 *  edited one never changes under you (§11.6 item 4; the Abyss since Nate
	 *  2026-11-11). The first character placed pins the cycle the reader was
	 *  looking at. An Abyss lineup saved with characters before Abyss lineups
	 *  were pinned takes the cycle of its last edit, as the Library reads it
	 *  (`lineupCycle`). */
	$effect(() => {
		if ((board.preset !== 'stygian' && board.preset !== 'abyss') || board.season) return;
		if (!boardHasAnyone) return;
		const { id, preset } = board;
		const session = sessionMod?.storageSession;
		void (async () => {
			const doc = session ? (await session.documents('lineup')).find((d) => d.id === id) : null;
			const pin = doc?.type === 'lineup' ? lineupCycle(doc.body, doc.updatedAt) : cycleAt(preset);
			if (pin && boards.board.id === id && !boards.board.season) boards.setSeason(id, pin);
		})();
	});

	/** ⚓ THE NEW TAG on the season picker (Nate 2026-11-11): the open lineup
	 *  was planned for an older cycle and a newer one is running, which the
	 *  reader hasn't yet seen. An untouched lineup follows the game, so it is
	 *  never out of date.
	 *  ⚓ SEEN ONCE, ANYWHERE (Nate 2026-11-11): the tag announces a cycle to
	 *  someone who hasn't seen it, never to someone exploring. So opening the
	 *  picker (whose menu lists the running cycle) acknowledges it, tag or
	 *  not, and switching a lineup back to look at an older cycle raises no
	 *  tag; and so does having a lineup of the running cycle open, however
	 *  it got here (the Library's blank card or its New lineup menu, a team's
	 *  New lineup, the cold start). */
	const cycleNow = $derived(board.preset === 'custom' ? undefined : cycleAt(board.preset));
	const newCycle = $derived.by(() => {
		if (!mounted || !cycleNow || board.preset === 'custom') return false;
		const own = board.preset === 'theater' ? board.theater?.season : board.season;
		return !!own && own !== cycleNow && $siteSettings.seenCycles[board.preset] !== cycleNow;
	});
	function seeCycle(): void {
		if (board.preset !== 'custom' && cycleNow) siteSettings.markCycleSeen(board.preset, cycleNow);
	}
	/** A lineup of the running cycle is on screen: the cycle is seen. Waits
	 *  for the restore, or the cold start's Stygian board would count before
	 *  the reader's own lineup arrives. */
	$effect(() => {
		if (!mounted || !boards.restored || board.preset === 'custom' || !cycleNow) return;
		const own = board.preset === 'theater' ? board.theater?.season : board.season;
		if (!own || own === cycleNow) untrack(seeCycle);
	});

	// ---------------------------------------------------------------------------
	// IMAGINARIUM THEATER (⚓ Nate 2026-11-11)
	//
	// A Theater lineup is a CAST, not teams: the grid is the Alternate Cast,
	// sectioned as the game's Party Setup (Special Guest Stars, then Available
	// Characters), and the board pane is `TheaterView`. The rules and the
	// arithmetic are `$lib/theater`'s.
	// ---------------------------------------------------------------------------

	const theaterSeasons = liveTheaterSeasons();
	const plan = $derived(board.theater ?? { cast: [] });
	/** The lineup's season: its own, else the running one, else the newest. */
	const thSeason = $derived<TheaterSeason | undefined>(
		board.preset === 'theater'
			? (THEATER_SEASONS.find((s) => s.start === plan.season) ??
					currentTheater() ??
					theaterSeasons[0])
			: undefined
	);
	/** Theorycraft imagines owning everyone, so every character counts there. */
	const thOwned = (id: string) => theorycraft || (mounted && $ownership[id] === 'owned');
	const thOff = (id: string) => mounted && !!$theaterOff[id];
	/** A character this lineup can take: owned, and not marked "can't enter Theater". */
	const thAvailable = (id: string) => thOwned(id) && !thOff(id);
	const thEligible = $derived(
		thSeason ? eligibleCast(thSeason, { owned: thOwned, excluded: thOff }) : []
	);
	const thMode = $derived(
		thSeason
			? (thSeason.modes.find((m) => m.mode === plan.mode) ??
					thSeason.modes.find(
						(m) => m.mode === defaultMode(thSeason, thEligible.length, plan.invite)
					))
			: undefined
	);
	const thRoom = $derived(thMode ? castRoom(thMode, plan.invite) : 0);
	/** The picks that count, in order: a pick since marked or let go stays
	 *  stored, out of the count, until the cast is next edited. */
	const thCast = $derived(plan.cast.filter(thAvailable).slice(0, thRoom));
	/** Each mode's answer for EVERYONE the roster could bring — the mode
	 *  menu's, and the default mode's. */
	const thVerdicts = $derived(
		thSeason ? modeVerdicts(thSeason, thEligible.length, { invite: plan.invite }) : []
	);
	/** The Theater's own view is up: a Theater lineup, with season data, and
	 *  not the Planner's errand (which shows its team on the board). */
	const theaterOn = $derived(!!thSeason && !!thMode && !errandOpen);

	/** ⚓ A new Theater lineup, or one given a new season, starts at the
	 *  HIGHEST mode the roster opens, with nothing picked (Nate 2026-11-11:
	 *  Auto-select is the button's, never the lineup's own). Waits for the
	 *  profile, so the roster it reads is the player's, not the empty
	 *  default. */
	const rosterReady = $derived(mounted && !!sessionMod?.storageSession.profile);
	$effect(() => {
		if (board.preset !== 'theater' || !thSeason || !rosterReady || !boards.restored) return;
		if (plan.season && plan.mode) return;
		const season = thSeason;
		untrack(() => settleTheater(season));
	});

	/** Settle a lineup onto `season`: its highest open mode, and the picks
	 *  that still fit it (a new season changes the elements, so most go). */
	function settleTheater(season: TheaterSeason): void {
		const eligible = eligibleCast(season, { owned: thOwned, excluded: thOff });
		const mode = defaultMode(season, eligible.length, plan.invite);
		const rules = season.modes.find((m) => m.mode === mode)!;
		const kept = plan.cast.filter((id) => fitsSeason(season, id));
		boards.setTheater(board.id, {
			season: season.start,
			mode,
			cast: kept.slice(0, castRoom(rules, plan.invite))
		});
	}

	function onTheaterSeason(start: string): void {
		const season = THEATER_SEASONS.find((s) => s.start === start);
		if (season && start !== thSeason?.start) settleTheater(season);
	}

	/** ⚓ A mode the player chooses stays; a lower one trims the cast to its
	 *  room, from the end. */
	function onTheaterMode(mode: TheaterMode): void {
		const rules = thSeason?.modes.find((m) => m.mode === mode);
		if (!rules) return;
		boards.setTheater(board.id, {
			mode,
			cast: plan.cast.filter(thAvailable).slice(0, castRoom(rules, plan.invite))
		});
	}

	/** ⚓ A friend's character takes a place of the player's own, so a FULL
	 *  cast refuses it (Nate 2026-11-11) rather than dropping the last pick;
	 *  the view nudges the button. Returns whether it changed. */
	function toggleInvite(): boolean {
		if (!thMode) return false;
		const invite = !plan.invite;
		if (invite && !canInvite(thMode, thCast.length)) return false;
		boards.setTheater(board.id, { invite });
		return true;
	}

	/** A pick on the Theater grid: the game's toggle, one Traveler at most. */
	function toggleTheater(id: string): void {
		if (!thAvailable(id)) return;
		const next = toggleCast(plan.cast.filter(thAvailable), id, thRoom);
		if (next === 'full') {
			nudge = { id, at: Date.now() };
			return;
		}
		boards.setTheater(board.id, { cast: next });
	}

	function autoSelectTheater(): void {
		if (thSeason) boards.setTheater(board.id, { cast: autoCast(thSeason, thEligible, thRoom) });
	}

	function clearTheater(): void {
		const boardId = board.id;
		const before = [...plan.cast];
		boards.setTheater(boardId, { cast: [] });
		notices.toast('success', m.tb_cast_cleared(), {
			actions: [{ label: m.tb_undo(), run: () => boards.setTheater(boardId, { cast: before }) }]
		});
	}

	// ---------------------------------------------------------------------------
	// SWAP MODE (lineups design §11.6 item 20)
	//
	// A FILLED portrait in the SELECTED row puts its slot in swap mode: the
	// Characters grid regroups by what the swap would do to the TEAM, the
	// hovered card previews it on the board, and a pick swaps and leaves.
	// Escape, the strip's ✕ or the portrait again leaves without a swap — and
	// on the Planner's row, ends the errand (`stopSwap`).
	// ⚓ Compare and Audition retired into this — the question was never "how
	// do these kits compare" but "what happens to my team".
	// ---------------------------------------------------------------------------

	/** `incumbent` null = ADDING: the Planner's errand on an EMPTY slot of
	 *  its team (⚓ Nate 2026-10-13) — nobody leaves, so the grid is grouped
	 *  by what each candidate brings. Only the errand adds this way; a board
	 *  fills its empty slots by picks, the game's way. */
	let swapping = $state<{ teamId: string; slot: number; incumbent: string | null } | null>(null);

	/** The portrait again leaves swap mode; another filled one moves it (on
	 *  the Planner's row, an empty one too). */
	function toggleSwap(teamId: string, slot: number): void {
		if (swapping?.teamId === teamId && swapping.slot === slot) return stopSwap();
		const incumbent = teamById(teamId)?.slots[slot];
		if (incumbent === undefined || (incumbent === null && teamId !== ERRAND_ID)) return;
		swapping = { teamId, slot, incumbent };
		if (tabbed) tab = 'characters';
	}

	// Swap mode belongs to ONE occupant of ONE slot of the selected team: it
	// ends when any of the three changes under it (another row selected, the
	// board switched, a member moved off by No repeats).
	$effect(() => {
		if (!swapping) return;
		const team = teamById(swapping.teamId);
		if (
			!team ||
			team.slots[swapping.slot] !== swapping.incumbent ||
			selectedTeam?.id !== swapping.teamId
		)
			swapping = null;
	});

	/** Out of swap mode WITHOUT a swap: Escape, the strip's ✕, the portrait
	 *  again. ⚓ One meaning — cancel (Nate 2026-10-15, sweep item 7) — so on
	 *  the Planner's row it ends the whole errand, as its Cancel does: the
	 *  row can only change by swapping, and leaving the slot alone left a
	 *  team nothing could be picked into, under a strip that said so falsely. */
	function stopSwap(): void {
		if (swapping?.teamId === ERRAND_ID) return cancelErrand();
		swapping = null;
	}

	const nameOf = (id: string) => characterName(id);

	// ⚓ A swap's suggestions are read from the TOP (Nate 2026-10-13): the
	// grid's scroller is the roster's too, so entering swap mode — or moving
	// it to another slot — puts it back at the first section, and leaving it
	// returns the roster to where you were reading.
	let rosterHost: HTMLElement | undefined = $state();
	let lastSwapKey: string | null = null;
	let rosterScrollTop = 0;
	$effect.pre(() => {
		const key = swapping ? `${swapping.teamId}:${swapping.slot}:${swapping.incumbent}` : null;
		const was = lastSwapKey;
		lastSwapKey = key;
		if (key === was) return;
		const scroller = untrack(() => rosterHost)?.querySelector<HTMLElement>('.cg-scroll');
		if (!scroller) return;
		if (was === null) rosterScrollTop = scroller.scrollTop;
		void tick().then(() => (scroller.scrollTop = key === null ? rosterScrollTop : 0));
	});

	/** The pick, in swap mode: the swap itself, then out of the mode. A toast
	 *  says what happened, with Undo; when the swap broke a pinned rotation it
	 *  also offers that rotation with the newcomer in it — a NEW rotation,
	 *  never a rewrite of the saved one (§10.2). */
	function swapIn(id: string): void {
		const s = swapping;
		if (!s) return;
		swapping = null;
		previewHeld = id;
		if (s.teamId === ERRAND_ID) {
			// The Planner's own team: swap the seat there and go back to it.
			rt.setSlot(s.slot, id);
			errandOpen = false;
			chosenTeamId = null;
			void goto(hrefTo('/planner'));
			return;
		}
		const team = teamById(s.teamId);
		if (!team || !s.incumbent) return;
		const incumbent = s.incumbent;
		const boardId = board.id;
		const snapshot = board.teams.map((t) => ({ ...t, slots: [...t.slots] }));
		const pin = pinnedRotation(team, bank);
		const left = boards.setSlot(boardId, team.id, s.slot, id);
		const name = nameOf(id);
		// One whole sentence per case: the characters are plain words, the
		// team's label and the rotation's name are names.
		const from = left.length ? teamLabel(board, indexOfTeam(left[0])) : null;
		const people = { name: [name], old: [nameOf(incumbent)] };
		const said: NoticeText = pin
			? from
				? namedMessage(m.tb_name_replaced_old_from_team_pin_is_no, {
						...people,
						team: from,
						pin: pin.name
					})
				: namedMessage(m.tb_name_replaced_old_pin_is_no_longer, { ...people, pin: pin.name })
			: from
				? namedMessage(m.tb_name_replaced_old_from_team, { ...people, team: from })
				: namedMessage(m.tb_name_replaced_incumbent, people);
		const actions: NoticeAction[] = [];
		if (pin)
			actions.push({
				label: m.tb_try_it_with_name_in_the_planner({ name }),
				run: () => {
					// A document's name, saved: it stays as the notation spells it.
					documentBar.tryWithSwap(pin, incumbent, id, `${pin.name} · ${name}`);
					void goto(hrefTo('/planner'));
				}
			});
		actions.push({ label: m.tb_undo(), run: () => boards.restoreTeams(boardId, snapshot) });
		notices.toast('success', said, { actions });
		if (tabbed) tab = 'lineup';
	}

	// ── THE PLANNER'S ⇄ (`?swap=N`, §10.3) ───────────────────────────────────
	// The Planner has no character grid: ⇄ on its bench sends the slot here.
	// Its team is drawn as a TEMPORARY row on top of the lineup — board-less,
	// never stored — already swapping slot N. A pick renames in the Planner's
	// tab and returns; Cancel returns unchanged. An EMPTY slot (or a typed
	// Blank) arrives the same way and ADDS (⚓ Nate 2026-10-13): the pick
	// appends a bare name, or renames the Blank, through the same setSlot.

	// ⚠ NOT DONE IN afterNavigate: the tabs are restored by the (tools)
	// LAYOUT's onMount, and on a COLD load of /builder?swap=2 the param is
	// read before that — the slot would read 'blank'. Waiting on `restored` is
	// right whichever way the ordering falls.
	$effect(() => {
		if (pendingSwapSlot === null || !rt.restored || !mounted) return;
		const slot = pendingSwapSlot;
		pendingSwapSlot = null;
		const id = rt.slots[slot];
		const incumbent = !id || id === 'blank' ? null : id;
		errandOpen = true;
		chosenTeamId = ERRAND_ID;
		swapping = { teamId: ERRAND_ID, slot, incumbent };
	});

	function cancelErrand(): void {
		errandOpen = false;
		swapping = null;
		chosenTeamId = null;
		void goto(hrefTo('/planner'));
	}

	const preferNewfit = $derived(mounted && $siteSettings.useNewOutfits);
	const traveler = $derived(mounted ? $travelerTwin : 'aether');

	// ---------------------------------------------------------------------------
	// Filters
	// ---------------------------------------------------------------------------

	// Identity filters live in the shared CharacterGrid's shape now — it renders
	// the search field and the element/weapon/rarity/region groups, binding to
	// these very sets. Factions/Buffs rides along in the same object (the TB
	// renders those chips itself, via the rail's railStart slot) so
	// matchesIdentity sees one filter state, not two.
	const filters = $state<GridFilters>({
		elements: new SvelteSet<string>(),
		weapons: new SvelteSet<string>(),
		rarities: new SvelteSet<number>(),
		region: '',
		search: '',
		// Factions/Buffs group (Nate 2026-07-29): moonsign/hexerei by faction
		// membership, stellar by enabler-or-gated-buffs (see isStellarLinked).
		factionBuffs: new SvelteSet<string>()
	});

	const activeFacets = new SvelteSet<FacetKey>();
	let conMode = $state<ConMode>('mine');
	let ownershipView = $state<OwnershipView>('all');

	// Editorial role filters (Position / Function), set by the filter bar's four
	// role icons — each one a category (`openCategory`). Roles join the roster
	// by id.
	const rolePosition = new SvelteSet<RolePosition>();
	const roleFunction = new SvelteSet<RoleFunction>();
	const rolesOf = (id: string) => characterRoles[id];

	// ── The bar's role icons ARE the role filter (↻ §11: the Atlas cards retired
	// into them) ───────────────────────────────────────────────────────────
	/** The card the role filter currently is, if it is exactly one. */
	const activeCategory = $derived(categoryOf(rolePosition, roleFunction));

	/** Picking a card sets the role filter to it; picking the active card again
	 *  clears it. The rail's role chips edit the same two sets, so a card and
	 *  its chips can never disagree. */
	function openCategory(cat: RoleCategory): void {
		const same = activeCategory?.key === cat.key;
		rolePosition.clear();
		roleFunction.clear();
		if (same) return;
		if (cat.position) rolePosition.add(cat.position);
		roleFunction.add(cat.function);
	}
	/** The TB's own filters — everything the shared rail doesn't own. Wired to
	 *  CharacterGrid's Clear button so one press clears the whole column. */
	function clearExtraFilters(): void {
		activeFacets.clear();
		rolePosition.clear();
		roleFunction.clear();
	}

	const extraFiltersActive = $derived(
		activeFacets.size > 0 || rolePosition.size > 0 || roleFunction.size > 0
	);

	// Reference $constellations so the split re-derives when roster levels change.
	// ⚓ The split never reads the board: a facet finds everyone who can provide
	// it, even where the current four wouldn't light it, so the player can
	// rebuild the team around that character (Nate, 2026-10-30).
	const split = $derived.by(() => {
		const cons = mounted ? $constellations : {};
		const own = mounted ? $ownership : {};
		return splitRoster(
			roster,
			{
				identity: filters,
				facets: activeFacets,
				ownershipView,
				roles: { position: rolePosition, function: roleFunction, rolesOf } satisfies RoleFilter
			},
			(id) => conCapFor(conMode, cons[id]),
			(id) => own[id]
		);
	});

	// The roster grid's time-sliced mount is CharacterGrid's now (it runs the
	// same createProgressiveReveal over whatever roster it's handed).

	/** CharacterGrid takes a plain string; the constellation hint is the only
	 *  variable part, and it only helps while capability facets are on. */
	const rosterEmptyMessage = $derived(
		conMode === 'c0' && activeFacets.size > 0
			? theorycraft
				? m.tb_no_curated_character_matches_some_kits_62ce()
				: m.tb_no_curated_character_matches_some_kits_80e5()
			: m.tb_no_curated_character_matches()
	);

	/** Under an active role card the grid is SECTIONED — the old drill-down,
	 *  over whatever the other filters let through. Flat otherwise. */
	const rosterSections = $derived.by((): GridSection[] | undefined => {
		if (!activeCategory) return undefined;
		const cons = mounted ? $constellations : {};
		return buildRoleSections(activeCategory, split.matches, rolesOf, (id) =>
			conCapFor(conMode, cons[id])
		);
	});

	/** The Theater grid: the season's Special Guest Stars (those this lineup
	 *  can't take follow under the game's ⊘), then everyone of its three
	 *  elements it can take, but the Opening Characters (they start in the
	 *  cast). Every Traveler of those elements shows; the cast takes one. */
	const theaterPool = $derived([...split.matches, ...split.uncurated]);
	const theaterSections = $derived.by((): GridSection[] => {
		const season = thSeason;
		if (!season) return [];
		const byId = new Map(theaterPool.map((e) => [e.id, e]));
		const takeable = (list: CharacterIndexEntry[]) => [
			...list.filter((e) => thAvailable(e.id)),
			...list.filter((e) => !thAvailable(e.id))
		];
		const guests = season.guests.flatMap((id) => byId.get(id) ?? []);
		// ⚓ Only those this lineup can take (Nate 2026-11-11, as the game
		// lists them); the guests keep the ⊘, so the player sees who they are.
		const available = theaterPool.filter(
			(e) =>
				!!e.element &&
				season.elements.includes(e.element) &&
				!season.opening.includes(e.id) &&
				thAvailable(e.id)
		);
		return [
			{ key: 'th-guests', label: m.tb_special_guest_stars(), entries: takeable(guests) },
			{ key: 'th-available', label: m.tb_available_characters(), entries: available }
		].filter((sec) => sec.entries.length > 0);
	});

	function theaterPickLabel(entry: CharacterIndexEntry): string {
		const name = characterName(entry.id);
		if (!thOwned(entry.id)) return m.tb_displayname_not_owned({ name });
		if (thOff(entry.id)) return m.tb_displayname_marked_can_t_enter_theater({ name });
		const at = thCast.indexOf(entry.id);
		return at >= 0
			? m.tb_remove_displayname_from_the_cast_x({ name, n: at + 1 })
			: m.tb_add_displayname_to_the_cast({ name });
	}

	const ownsAny = $derived(mounted && Object.values($ownership).some((v) => v === 'owned'));

	/** How many choices are hidden inside More — its plate says so, or a
	 *  filter you set and closed would be invisible. */
	const moreCount = $derived(
		filters.weapons.size +
			filters.rarities.size +
			(filters.region ? 1 : 0) +
			(filters.factionBuffs?.size ?? 0) +
			(ownershipInMore && ownershipView !== 'all' ? 1 : 0)
	);

	/** Anything narrowing the roster — lights the strip's Clear. */
	const anyFilterActive = $derived(
		extraFiltersActive ||
			filters.elements.size > 0 ||
			filters.weapons.size > 0 ||
			filters.rarities.size > 0 ||
			filters.region !== '' ||
			filters.search.trim() !== '' ||
			(filters.factionBuffs?.size ?? 0) > 0 ||
			ownershipView !== 'all'
	);
	function clearAllFilters(): void {
		filters.elements.clear();
		filters.weapons.clear();
		filters.rarities.clear();
		filters.factionBuffs?.clear();
		filters.region = '';
		filters.search = '';
		ownershipView = 'all';
		clearExtraFilters();
	}
	/** The lens the count was read at — said only while facets are asked. */
	const countNote = $derived(
		activeFacets.size === 0
			? undefined
			: conMode === 'mine'
				? m.tb_at_your_constellations()
				: conMode !== 'c0'
					? m.tb_at_level({ level: conMode.toUpperCase() })
					: undefined
	);

	// The full stepper (Nate 2026-07-30): every fixed step so "who can do this
	// at exactly C2" is answerable, with the roster mode alongside.
	// The labels C0–C6 come from m.con_c_n (0命–6命 in Chinese).
	const CON_MODES: { key: ConMode; label: string; hint: string }[] = [
		{ key: 'c0', label: m.con_c_n({ n: 0 }), hint: m.tb_base_kits_only_what_every_copy_of_the() },
		...([1, 2, 3, 4, 5] as const).map((n) => ({
			key: `c${n}` as ConMode,
			label: m.con_c_n({ n }),
			hint: m.tb_everything_a_kit_unlocks_through_c_n({ n })
		})),
		{ key: 'c6', label: m.con_c_n({ n: 6 }), hint: m.tb_everything_the_kit_can_ever_do() },
		{
			key: 'mine',
			label: m.tb_my_constellations(),
			hint: m.tb_uses_the_constellations_in_your_roster()
		}
	];

	/** The lens's current reading — band B's menu states it on the trigger, so
	 *  the setting stays visible now that its eight segments are gone. */
	const activeConMode = $derived(CON_MODES.find((c) => c.key === conMode) ?? CON_MODES[0]);
	/** The lens's choices on THIS profile: Theorycraft has no constellations
	 *  of its own to read. */
	const conModes = $derived(theorycraft ? CON_MODES.filter((c) => c.key !== 'mine') : CON_MODES);
	/** Arriving in Theorycraft, the roster's readings fall back to what any
	 *  copy can do: C0, and everyone shown. Leaving it, they come back as the
	 *  roster had them, whatever the lens was set to in between. */
	let rosterReadings: { conMode: ConMode; ownershipView: OwnershipView } | null = null;
	$effect(() => {
		const tc = theorycraft;
		untrack(() => {
			if (tc) {
				rosterReadings ??= { conMode, ownershipView };
				if (conMode === 'mine') conMode = 'c0';
				ownershipView = 'all';
			} else if (rosterReadings) {
				conMode = rosterReadings.conMode;
				ownershipView = rosterReadings.ownershipView;
				rosterReadings = null;
			}
		});
	});

	// ---------------------------------------------------------------------------
	// Detail card — a focused single-character modal (the tool's one deliberate
	// modal: an isolated read where focus is a feature).
	// ---------------------------------------------------------------------------

	let selectedId = $state<string | null>(null);

	function openDetail(id: string): void {
		selectedId = id;
	}

	/** A card's team action is about the SELECTED team: in it, or not, or it
	 *  is full ('full' stays clickable — the click is what earns the nudge). */
	const teamStateOf = (id: string): 'in' | 'out' | 'full' | 'elsewhere' =>
		selectedTeam?.slots.includes(id)
			? 'in'
			: travelerSlot(id) >= 0
				? 'out'
				: leavingFrom(id)
					? 'elsewhere'
					: selectedTeam?.slots.includes(null)
						? 'out'
						: 'full';

	/** The selected team's slot holding ANOTHER Traveler variant, or -1 — a
	 *  pick of this one takes that slot (⚓ one Traveler per team, Nate
	 *  2026-10-19: picking Cryo over Anemo changes the Traveler's element). */
	function travelerSlot(id: string): number {
		const team = selectedTeam;
		if (!team || team.id === ERRAND_ID || team.slots.includes(id)) return -1;
		return slotOfCharacter(team.slots, id);
	}

	/** ⚓ The game's toggle: a pick fills the selected team, the same pick again
	 *  frees its slot. Below the dock, the pick that fills the team shows it. */
	function toggleTeam(id: string): void {
		// The pick has been seen: the preview rests until the pointer leaves,
		// or the row would flip at once to previewing the pick's UNDO.
		if (swapping) return swapIn(id);
		previewHeld = id;
		if (selectedTeam?.slots.includes(id)) return removeFromBoard(id);
		const j = travelerSlot(id);
		if (selectedTeam && j >= 0) return void boards.setSlot(board.id, selectedTeam.id, j, id);
		const from = leavingFrom(id);
		if (from) return leaveTeam(id, from);
		const filled = placeOnBoard(id);
		if (filled && tabbed) tab = 'lineup';
	}

	// ── THE FINGERPRINT AS THE FILTER (lineups design §11.2, step 4) ─────────
	/** The card the pointer (or focus) rests on — the selected team's
	 *  fingerprint previews the team its pick would make. */
	let hoverId = $state<string | null>(null);
	/** A card just picked: no preview until the pointer leaves it. */
	let previewHeld = $state<string | null>(null);
	const previewId = $derived(hoverId && hoverId !== previewHeld ? hoverId : null);
	function onCardPreview(id: string | null): void {
		if (id === null || id !== hoverId) previewHeld = null;
		hoverId = id;
	}

	/** A faint glyph on a team's fingerprint: find who would provide it — the
	 *  team becomes the destination and the roster narrows to that one
	 *  capability; the same glyph again lets it go. */
	function findFor(teamId: string, facet: FacetKey): void {
		const only = activeFacets.size === 1 && activeFacets.has(facet);
		activeFacets.clear();
		if (!only) activeFacets.add(facet);
		chosenTeamId = teamId;
		if (tabbed && !only) tab = 'characters';
	}

	/** A card's own fingerprint: the facets the character has or can unlock,
	 *  in the fingerprint's one order — lit at the lens, dim from a higher
	 *  constellation (⚓ Nate 2026-10-11; ⛔ never the full fifteen). ↻ A
	 *  capability you are FILTERING by leads (responsive sweep 2026-10-15 item
	 *  23, ⚓ Nate): a card caps its column at what its height holds (glyphFit),
	 *  and the one you filtered for must never be the one behind its "+K". */
	const FINGERPRINT_ORDER = FINGERPRINT.flatMap((c) => c.facets);
	const FACET_LABEL = Object.fromEntries(FACETS.map((f) => [f.key, f.label]));
	function glyphsFor(entry: CharacterIndexEntry): CardGlyph[] {
		const cap = conCapFor(conMode, mounted ? $constellations[entry.id] : undefined);
		return facetBadges(entry.caps)
			.sort(
				(a, b) =>
					Number(activeFacets.has(b.facet)) - Number(activeFacets.has(a.facet)) ||
					FINGERPRINT_ORDER.indexOf(a.facet) - FINGERPRINT_ORDER.indexOf(b.facet)
			)
			.map((b) => {
				const label = FACET_LABEL[b.facet] ?? b.facet;
				const lit = b.minCon <= cap;
				const gain = swapGrid?.gains[entry.id]?.includes(b.facet) ?? false;
				return {
					facet: b.facet,
					lit,
					gain,
					title: gain
						? m.tb_label_new_to_the_team({ label })
						: lit
							? label
							: m.tb_label_from_c_mincon({ label, n: b.minCon })
				};
			});
	}

	/** The pick's screen-reader name — it names the team it acts on. */
	function pickLabel(entry: CharacterIndexEntry): string {
		if (swapping)
			return swapping.incumbent
				? m.tb_swap_displayname_in_for_incumbent({
						name: characterName(entry.id),
						old: nameOf(swapping.incumbent)
					})
				: m.tb_add_displayname_to_selectedlabel({
						name: characterName(entry.id),
						team: selectedLabel
					});
		const team = selectedLabel;
		const slot = selectedTeam?.slots.indexOf(entry.id) ?? -1;
		const from = slot < 0 ? leavingLabel(entry.id) : undefined;
		if (from)
			return m.tb_remove_displayname_from_from({ name: characterName(entry.id), team: from });
		return slot >= 0
			? m.tb_remove_displayname_from_team_slot_x({
					name: characterName(entry.id),
					team,
					n: slot + 1
				})
			: m.tb_add_displayname_to_team({ name: characterName(entry.id), team });
	}

	// ── SWAP MODE'S GRID (§11.6 item 20) ─────────────────────────────────────
	/** The team being swapped in, read at the board's own constellations —
	 *  the same resolution its row draws with, so a header and the preview
	 *  above it can never disagree. */
	const swapTeam = $derived(swapping ? teamById(swapping.teamId) : undefined);
	const swapConOf = $derived.by(() => {
		const own = swapTeam ? teamCon(swapTeam, bank) : {};
		const roster = mounted ? $constellations : {};
		return (id: string) => effectiveCon(own, roster, id, $ownership);
	});
	/** The battlefield's checks, when the team stands on one. */
	const swapChecks = $derived.by(() => {
		if (!swapTeam || board.preset !== 'stygian') return [];
		const season = SEASONS.find((x) => x.version === board.season) ?? liveSeasons()[0];
		return season?.battlefields[indexOfTeam(swapTeam.id)]?.checks ?? [];
	});

	// ══ WHAT THEY WOULD DO TO THE SELECTED TEAM (inspector round, 2026-10-23) ══
	// ⚓ The details are a MODAL here (Nate: a character is read on its own),
	// and the one thing the board beside the grid told you — what this pick
	// would light in the selected team's fingerprint — rides into it as one
	// line, drawn by swap mode's own SwapDelta. Already on the team, the same
	// delta reads as what they bring. A full team has no line (nothing to add
	// to); a swap is swap mode's question and has its own grid.
	const detailDelta = $derived.by(() => {
		const id = selectedId;
		const team = selectedTeam;
		if (!id || !team || swapping) return null;
		const ids = team.slots.filter((x): x is string => !!x);
		const inTeam = ids.includes(id);
		if (!inTeam && !team.slots.includes(null)) return null;
		const own = teamCon(team, bank);
		const roster = mounted ? $constellations : {};
		const conOf = (c: string) => effectiveCon(own, roster, c, $ownership);
		const season =
			board.preset === 'stygian'
				? (SEASONS.find((x) => x.version === board.season) ?? liveSeasons()[0])
				: undefined;
		const checks = season?.battlefields[indexOfTeam(team.id)]?.checks ?? [];
		const before = inTeam ? ids.filter((x) => x !== id) : ids;
		const after = inTeam ? ids : [...ids, id];
		return { inTeam, delta: swapDelta(before, after, conOf, checks) };
	});

	const SWAP_TIER_LABEL: Record<SwapTier, string> = {
		keeps: m.tb_keeps_everything(),
		trades: m.tb_trades(),
		reactions: m.tb_changes_the_reactions(),
		uncurated: m.tb_not_yet_curated()
	};
	/** ⚓ Nate 2026-10-14: ADDING to a free slot loses nothing by construction,
	 *  so its first tier says what it does — "Adds", not "Keeps everything". */
	const swapTierLabel = (t: SwapTier): string =>
		t === 'keeps' && !swapping?.incumbent ? m.tb_adds() : SWAP_TIER_LABEL[t];

	/** The grid's sections while swapping: one per specific change, each
	 *  tier's name above its first. The filters still narrow who is offered. */
	/** ⚓ Swap mode respects ON-FIELD / OFF-FIELD (Nate 2026-10-13): an
	 *  off-fielder's slot is offered off-fielders and an on-fielder's
	 *  on-fielders — mixed together, the two read as a category error. The
	 *  other position waits behind one button at the foot of the grid, under
	 *  its own kickers. A character with no editorial position, or both
	 *  (Mavuika), counts as either. */
	let swapOtherShown = $state(false);
	$effect(() => {
		void swapping?.incumbent;
		swapOtherShown = false;
	});
	const POSITION_LABEL: Record<RolePosition, string> = {
		onField: m.tb_on_field_4cbe(),
		offField: m.tb_off_field_cc62()
	};
	/** Adding has no position to respect — everyone is offered. */
	const swapPosition = $derived(
		swapping?.incumbent ? (rolesOf(swapping.incumbent)?.position ?? []) : []
	);
	const samePosition = (id: string): boolean => {
		const theirs = rolesOf(id)?.position ?? [];
		return !swapPosition.length || !theirs.length || theirs.some((p) => swapPosition.includes(p));
	};
	/** The position the button offers — the one the incumbent doesn't hold. */
	const swapOtherPosition = $derived(
		swapPosition.length === 1 ? (swapPosition[0] === 'onField' ? 'offField' : 'onField') : null
	);

	/** The grid's sections while swapping: one per specific change, each
	 *  tier's name above its first. The filters still narrow who is offered. */
	const swapGrid = $derived.by(() => {
		if (!swapping || !swapTeam) return undefined;
		const team = swapTeam;
		const slot = swapping.slot;
		const own = mounted ? $ownership : {};
		const everyone = [...split.matches, ...split.uncurated];
		const same = everyone.filter((e) => samePosition(e.id));
		const other = everyone.filter((e) => !samePosition(e.id));
		// Plain objects, not a Set/Map: a pure fold, nothing here is state.
		const meta: Record<string, { section: SwapSection; tierStart: boolean; kicker: string }> = {};
		/** Each candidate's gained capabilities — their card's green glyphs (B). */
		const gains: Record<string, FacetKey[]> = {};
		const sections: GridSection[] = [];
		const add = (
			entries: CharacterIndexEntry[],
			prefix: string,
			kickerOf: (t: SwapTier) => string
		) => {
			const seen: SwapTier[] = [];
			for (const sec of swapSections(
				entries,
				team.slots,
				slot,
				swapConOf,
				swapChecks,
				(id) => own[id] === 'owned'
			)) {
				const key = prefix + sec.key;
				meta[key] = {
					section: sec,
					tierStart: !seen.includes(sec.tier),
					kicker: kickerOf(sec.tier)
				};
				seen.push(sec.tier);
				for (const r of sec.runs) {
					const facets = [...sec.items, ...r.gains].flatMap((i) =>
						i.kind === 'facet' && i.sign > 0 ? [i.facet] : []
					);
					for (const e of r.entries) gains[e.id] = facets;
				}
				sections.push({ key, label: swapTierLabel(sec.tier), entries: sec.entries });
			}
		};
		add(same, '', swapTierLabel);
		const otherLabel = swapOtherPosition ? POSITION_LABEL[swapOtherPosition] : '';
		if (swapOtherShown) add(other, 'other:', (t) => `${otherLabel} · ${swapTierLabel(t)}`);
		return {
			sections,
			meta,
			gains,
			otherCount: other.length,
			otherLabel,
			otherPosition: swapOtherPosition
		};
	});

	/** Escape leaves swap mode — unless a modal or a menu took it first. */
	function onKeydown(e: KeyboardEvent): void {
		if (e.key !== 'Escape' || !swapping || selectedId || e.defaultPrevented) return;
		stopSwap();
	}

	/** The destination strip over the grid: where a pick goes. */
	const destFilled = $derived(selectedTeam?.slots.filter((s) => s !== null).length ?? 0);

	/** Share answers for itself (notices §3.1). */
	const shareAnswer = new ControlAnswer();
</script>

<!-- One grid tile: the roster grid and the "not yet curated" bucket. -->
{#snippet charTile(entry: CharacterIndexEntry)}
	<CharacterCard
		{entry}
		{preferNewfit}
		{traveler}
		glyphs={glyphsFor(entry)}
		ownedCon={mounted && $ownership[entry.id] === 'owned'
			? ($constellations[entry.id] ?? 0)
			: undefined}
		frame={frameOf(entry.id)}
		nudged={nudge?.id === entry.id}
		pickLabel={pickLabel(entry)}
		onPick={toggleTeam}
		onDetails={openDetail}
		onPreview={onCardPreview}
	/>
{/snippet}

<!-- A Theater lineup's tile: numbered by its place in the cast, as the game
     numbers its picks; the game's ⊘ on anyone this lineup can't take. -->
{#snippet theaterTile(entry: CharacterIndexEntry)}
	{@const at = thCast.indexOf(entry.id)}
	<CharacterCard
		{entry}
		{preferNewfit}
		{traveler}
		glyphs={glyphsFor(entry)}
		ownedCon={mounted && $ownership[entry.id] === 'owned'
			? ($constellations[entry.id] ?? 0)
			: undefined}
		frame={at >= 0 ? { hue: 'var(--tb-theater-pick)', slot: at + 1 } : undefined}
		nudged={nudge?.id === entry.id}
		unavailable={!thAvailable(entry.id)}
		pickLabel={theaterPickLabel(entry)}
		onPick={toggleTheater}
		onDetails={openDetail}
	/>
{/snippet}

<!-- The Theater grid's section heads: the game's two, the guests' with the
     game's own note on their doubled buff. -->
{#snippet theaterTools(glass: boolean)}
	<button
		class="btn"
		class:btn--glass={glass}
		class:btn--sm={!glass}
		aria-label={m.tb_auto_select_the_cast()}
		title={m.tb_pick_everyone_eligible_up_to_this_mode_s()}
		disabled={thEligible.length === 0}
		onclick={autoSelectTheater}
		><Mark name="theater" /> <span class="tb-band-label">{m.tb_auto_select()}</span></button
	>
	<button
		class="btn tb-clear"
		class:btn--glass={glass}
		class:btn--sm={!glass}
		aria-label={m.tb_clear_the_cast()}
		title={m.tb_clear_the_cast()}
		disabled={plan.cast.length === 0}
		onclick={clearTheater}
		><Mark name="clear" /> <span class="tb-band-label">{m.tb_clear()}</span></button
	>
{/snippet}

{#snippet theaterSectionHead(section: GridSection)}
	<header class="tb-slotrow-head ctx-glass">
		<span class="tb-slotrow-name">{section.label}</span>
		{#if section.key === 'th-guests'}
			<span class="tb-th-note">{m.tb_blessing_level_buff_effects_increased_by()}</span>
		{/if}
		<span class="tb-slotrow-count"
			>{m.tb_length_character_x({ count: section.entries.length })}</span
		>
	</header>
{/snippet}

<!-- ── Roster-view slots handed to the shared CharacterGrid ───────────────── -->

<!-- One grid tile (the grid's own snippet takes just the entry). -->
{#snippet rosterTile(entry: CharacterIndexEntry)}
	{@render charTile(entry)}
{/snippet}

<!-- Below the tiles: capability-unknown kits, never silently dropped. -->
{#snippet rosterStubs()}
	{#if split.uncurated.length > 0}
		<section class="tb-stubs">
			<p class="kicker">{m.tb_not_yet_curated()}</p>
			{#snippet link(text: string)}<a
					class="link tb-stubs-link"
					href="{hrefTo('/coverage')}?c={split.uncurated.map((e) => e.id).join(',')}"
					onclick={(e) =>
						openCoverage(
							e,
							split.uncurated.map((u) => u.id)
						)}>{text}</a
				>{/snippet}
			<p class="note tb-note">
				<Msg parts={m.tb_these_kits_have_no_capability_data_yet.parts()} tags={{ link }} />
			</p>
			<div class="tb-grid">
				{#each split.uncurated as entry (entry.id)}
					{@render charTile(entry)}
				{/each}
			</div>
		</section>
	{/if}
{/snippet}

<!-- A role section's heading — the old drill row's glass strip. -->
{#snippet rosterSectionHead(section: GridSection)}
	<header class="tb-slotrow-head ctx-glass">
		{#if section.element}
			<img class="tb-drill-elicon" src={elementIcon(section.element)} alt="" />
			<span class="tb-slotrow-name tb-slotrow-name--el">{section.element}</span>
		{:else}
			<span class="tb-slotrow-name">{section.label}</span>
		{/if}
		<span class="tb-slotrow-count"
			>{m.tb_length_character_x({ count: section.entries.length })}</span
		>
	</header>
{/snippet}

<!-- SWAP MODE'S section head (§11.6 item 20): the tier's name over its
     first section, then what this section's swap does, as signed items. -->
{#snippet swapSectionHead(section: GridSection)}
	{@const meta = swapGrid?.meta[section.key]}
	{#if meta?.tierStart}<p class="kicker tb-swap-tier">{meta.kicker}</p>{/if}
	<header class="tb-slotrow-head tb-swap-head ctx-glass">
		{#if meta?.section.items.length}
			<SwapDelta items={meta.section.items} />
		{:else if meta?.section.tier === 'uncurated'}
			<span class="tb-swap-quiet">{m.tb_no_capability_data_yet_so_this_swap_can()}</span>
		{:else}
			<span class="tb-swap-quiet">{m.tb_loses_nothing()}</span>
		{/if}
		<span class="tb-slotrow-count"
			>{m.tb_length_character_x({ count: section.entries.length })}</span
		>
	</header>
{/snippet}

<!-- The grid's count, at the destination banner's end (⚓ Nate 2026-10-13:
     beside the filters it wrapped to a line of its own). Swapping, it counts
     who is offered. -->
{#snippet destCount()}
	{@const n = swapGrid
		? swapGrid.sections.reduce((sum, s) => sum + s.entries.length, 0)
		: split.matches.length}
	<span class="tb-dest-count"
		>{m.tb_n_character_x({ count: n })}{#if countNote}<span class="tb-dest-note">{countNote}</span
			>{/if}</span
	>
{/snippet}

<!-- The other position's door, at the foot of the swap grid. -->
{#snippet swapFoot()}
	{#if swapGrid?.otherCount}
		<p class="tb-swap-foot">
			<button class="btn btn--glass" onclick={() => (swapOtherShown = !swapOtherShown)}>
				{#if swapGrid.otherPosition === 'onField'}
					{swapOtherShown
						? m.tb_hide_the_on_field_characters({ count: swapGrid.otherCount })
						: m.tb_show_count_on_field_characters_too({ count: swapGrid.otherCount })}
				{:else}
					{swapOtherShown
						? m.tb_hide_the_off_field_characters({ count: swapGrid.otherCount })
						: m.tb_show_count_off_field_characters_too({ count: swapGrid.otherCount })}
				{/if}
			</button>
		</p>
	{/if}
{/snippet}

<svelte:window onkeydown={onKeydown} />

<!-- The tool stack: the toolbar + surface (toolbar round). Band B is the
     VIEW: the panes, the filters, and the constellations you are reading at.
     The document (the board) is the top bar's. -->
<!-- The con lens's options — one list, rendered by the lens's own menu at
     desk width and by band B's fold below BP.compact. -->
<!-- THE PANE SWITCH below the dock (§11.6, Nate's pick): ONE plate naming
     the pane it OPENS — the lineup's panel opens on the right, the
     characters' on the left. It leads the open pane's band cell. -->
{#snippet paneSwitch()}
	<button
		class="btn btn--glass tb-pane-switch"
		aria-label={tab === 'characters' ? m.tb_lineup() : m.tb_characters()}
		onclick={() => (tab = tab === 'characters' ? 'lineup' : 'characters')}
	>
		{#if tab === 'characters'}
			<!-- ⚓ Nate 2026-10-20: the mark AFTER the word, on the side its pane
			     opens from. -->
			<span class="tb-band-label tb-pane-word">{m.tb_lineup()}</span>
			<Mark name="panelRight" />
		{:else}
			<Mark name="panelLeft" /> <span class="tb-band-label tb-pane-word">{m.tb_characters()}</span>
		{/if}
	</button>
{/snippet}

{#snippet conModeItems(close: () => void)}
	{#each conModes as c (c.key)}
		<button
			class="band-menu-item"
			role="menuitemradio"
			aria-checked={conMode === c.key}
			onclick={() => {
				close();
				conMode = c.key;
			}}
		>
			<span class="tb-conmode-mark">
				{#if conMode === c.key}<Mark name="check" size={12} />{/if}
			</span>
			<span class="tb-conmode-label">{c.label}</span>
			<span class="tb-conmode-hint">{c.hint}</span>
		</button>
	{/each}
{/snippet}

<!-- ↻ 2026-10-08 (lineups design §2.1): NO BENCH. The Builder builds several
     teams at once, so it cannot hold the Planner's one working team. -->
<ToolStack fill>
	<!-- ── BAND B, CUT AT THE DOCK (§11.6) ───────────────────────────────────
	     The Visualizers' shape: band B paints no ground and lays its cells on
	     the columns below it, so each cell's plates sit over the pane they
	     control — the character grid's search, Show, More and lens; the
	     lineup's No repeats. Below the dock ONE cell shows, the open pane's,
	     led by the switch to the other. -->
	{#snippet bandBFull()}
		<div class="tb-band" class:tb-band--tabbed={tabbed}>
			{#if showing !== 'lineup'}
				<div class="tb-band-cell" bind:clientWidth={charCellW}>
					<!-- The mark is painted OVER the field, so .field keeps owning its
						     inset stroke and focus ring (the old rail's search, same reasoning). -->
					<div class="tb-search">
						<Mark name="search" size={13} />
						<input
							class="field tb-search-field"
							type="text"
							placeholder={m.tb_search()}
							aria-label={m.tb_search_characters()}
							bind:value={filters.search}
							autocomplete="off"
							autocorrect="off"
							spellcheck={false}
						/>
					</div>
					{#if ownershipInBand}
						<div class="segment tb-show tb-own" role="group" aria-label={m.tb_your_roster_7d53()}>
							{#each OWN_TOGGLES as t (t.key)}
								{@const on = ownershipView === t.key}
								<button
									class="btn btn--icon"
									class:is-active={on}
									aria-pressed={on}
									aria-label={t.label}
									title={on ? m.tb_show_everyone_again() : t.label}
									onclick={() => (ownershipView = on ? 'all' : t.key)}
									><Mark name={t.mark} size={15} /></button
								>
							{/each}
						</div>
					{/if}
					<!-- More hangs from its END and opens leftward, so it stays over the
						     roster column — never over the board you are filtering for. -->
					<span class="tb-more">
						<BandMenu
							glass
							role="dialog"
							mark="filter"
							label={m.tb_more()}
							count={moreCount}
							ariaLabel={moreCount > 0
								? m.tb_more_filters_morecount_set({ count: moreCount })
								: m.tb_more_filters()}
						>
							{#snippet items(close)}
								<MoreFilters
									{roster}
									{filters}
									bind:ownershipView
									showOwnership={ownershipInMore}
									lens={foldLens ? conModeItems : undefined}
									{close}
								/>
							{/snippet}
						</BandMenu>
					</span>
					{#if !foldLens}
						<!-- The constellation LENS — what the grid's capabilities are read at.
							     A menu states the reading in one plate and gives each option room
							     for the sentence that explains it. -->
						<BandMenu glass label={activeConMode.label} ariaLabel={m.tb_read_capabilities_at()}>
							{#snippet items(close)}
								{@render conModeItems(close)}
							{/snippet}
						</BandMenu>
					{/if}
					<!-- ↻ 2026-10-25: Clear stands in the band, always, as the
					     lineup's does — at the strip's end it came and went, and
					     took a row of its own when it came. -->
					<button
						class="btn btn--glass tb-clear"
						aria-label={m.tb_clear_every_filter()}
						title={m.tb_clear_every_filter()}
						disabled={!anyFilterActive}
						onclick={clearAllFilters}
						><Mark name="clear" /> <span class="tb-band-label">{m.tb_clear()}</span></button
					>
					<!-- TRIAL (responsive sweep 2026-10-15 item 26, D2): "Lineup" ends
					     the band, beside the edge its pane docks on (panelRight);
					     "Characters" still leads the Lineup cell, on the left. -->
					{#if tabbed}{@render paneSwitch()}{/if}
				</div>
			{/if}
			{#if showing !== 'characters'}
				<div class="tb-band-cell tb-band-cell--lineup">
					{#if tabbed}{@render paneSwitch()}{/if}
					<!-- ↻ L1 (⚓ Nate 2026-10-20): a Stygian lineup's season leads the
					     rail, a plate of its own beside it (glass never on glass); the
					     Lineup's own title row is gone — the tab names the mode. An
					     Abyss lineup's cycle stands there the same way (2026-11-11). -->
					{#if (board.preset === 'stygian' || board.preset === 'abyss') && !errandOpen}
						<SeasonPicker
							kind={board.preset}
							value={board.season}
							onPick={(id) => boards.setSeason(board.id, id)}
							fresh={newCycle}
							onOpen={seeCycle}
						/>
					{:else if theaterOn && thSeason && thMode}
						<TheaterPickers
							season={thSeason}
							seasons={theaterSeasons}
							mode={thMode.mode}
							verdicts={thVerdicts}
							onSeason={onTheaterSeason}
							onMode={onTheaterMode}
							fresh={newCycle}
							onOpen={seeCycle}
						/>
					{/if}
					<!-- THE LINEUP'S RAIL (⚓ Nate): the cell always spans its pane, as the
					     Planner's band B rail spans its middle — an empty plate today,
					     the lineup's controls standing at its end. -->
					<span class="tb-rail"></span>
					{#if errandOpen}
						<!-- The errand edits the Planner's team, not a board: the board's
						     own controls wait for it. -->
					{:else if board.preset === 'custom' && board.teams.length < BOARD_TEAM_LIMIT}
						<!-- A battlefield is the game's, not yours to add — teams come and go
						     on a Custom board only (with ✕, §11.6 item 13). -->
						<button
							class="btn btn--glass"
							aria-label={m.tb_add_team()}
							onclick={() => boards.addTeam(board.id)}
							><Mark name="plus" /> <span class="tb-band-label">{m.tb_add_team()}</span></button
						>
					{/if}
					{#if theaterOn}
						<!-- The game's Auto-select: everyone eligible, up to the mode's
						     room. ⚓ No Share (Nate 2026-11-11): a Theater cast is one
						     player's roster, nothing to hand to another. -->
						<!-- ↻ Below BP.compact they move into the pane's cast header:
						     the band can't hold them beside the two pickers at 320. -->
						<span class="tb-th-tools">{@render theaterTools(true)}</span>
					{:else if !errandOpen}
						<!-- ⚓ Nate 2026-10-20: Clear empties the whole lineup, the teams
						     kept; its Undo lands on this rail, beside it. -->
						<button
							class="btn btn--glass tb-clear"
							aria-label={m.tb_clear_every_team_in_this_lineup()}
							title={m.tb_clear_every_team_in_this_lineup()}
							disabled={!boardHasAnyone}
							onclick={clearLineup}
							><Mark name="clear" /> <span class="tb-band-label">{m.tb_clear()}</span></button
						>
						<!-- ↻ 2026-10-20 (⚓ Nate): a PLATE whose mark is its state —
						     repeat / repeat-off — in place of the toggle switch, which
						     read oddly among band B's plates. Its word says the state too;
						     below `compact` the mark stands alone, like every band control. -->
						<button
							class="btn btn--glass tb-norepeat"
							aria-pressed={board.noRepeats}
							aria-label={m.tb_no_repeats()}
							title={board.noRepeats
								? m.tb_each_character_joins_only_one_team()
								: m.tb_a_character_can_join_more_than_one_team()}
							onclick={toggleNoRepeats}
						>
							<Mark name={board.noRepeats ? 'repeatOff' : 'repeat'} />
							<span class="tb-band-label"
								>{board.noRepeats ? m.tb_no_repeats() : m.tb_repeats_allowed()}</span
							>
						</button>
						<!-- ⚓ SHARE, at the toolbar's end over the lineup it shares (Nate
						     2026-10-25): a DOCUMENT verb, so it left the top bar. One action
						     here (the link), so a plate, not a menu; the mark alone below
						     `compact`, like every band control. -->
						<button
							class="btn btn--glass tb-share"
							aria-label={m.tb_share_this_lineup()}
							title={m.tb_copy_a_link_to_this_lineup()}
							disabled={!boardHasAnyone}
							onclick={() => void boardBar.shareLink().then((o) => sayOutcome(o, shareAnswer))}
							><Mark name={shareAnswer.now ? (shareAnswer.now.ok ? 'check' : 'warn') : 'share'} />
							<span class="tb-band-label">{shareAnswer.now?.short ?? m.tb_share()}</span></button
						>
					{/if}
				</div>
			{/if}
		</div>
	{/snippet}

	{#snippet surface()}
		<!-- THE DOCK (§11.2). Both panes stay mounted; below the dock the tab
		     decides which one shows, and the board slides in over the roster. -->
		<div class="tb-dock tb-dock--{showing}" style:--tb-wipe="{motion(TB_WIPE_MS)}ms">
			<div class="tb-pane tb-pane--roster" inert={showing === 'lineup'}>
				{@render main()}
			</div>
			<div
				class="tb-pane tb-pane--board scroll-fade"
				use:scrollFade
				inert={showing === 'characters'}
				bind:clientHeight={boardPaneH}
				bind:this={boardPaneEl}
			>
				{#if theaterOn && thSeason && thMode}
					<TheaterView
						season={thSeason}
						rules={thMode}
						cast={thCast}
						invite={!!plan.invite}
						onInvite={toggleInvite}
						tools={theaterTools}
					/>
				{:else}
					<BoardView
						{board}
						roomy={!below('broad')}
						narrow={below('compact')}
						availH={Math.max(0, boardPaneH - boardPadY)}
						selectedTeamId={selectedTeam?.id ?? null}
						onSelectTeam={(id) => (chosenTeamId = id)}
						nudgeAt={nudge?.at ?? null}
						onEmptySlot={() => {
							if (tabbed) tab = 'characters';
						}}
						onRemoveTeam={removeTeam}
						onOpenInPlanner={openInPlanner}
						onPin={(teamId, rotationId) => boards.pin(board.id, teamId, rotationId)}
						onFillFromTeam={fillFromTeam}
						{bank}
						{previewId}
						filteredFacets={activeFacets}
						onFind={findFor}
						swapping={swapping ? { teamId: swapping.teamId, slot: swapping.slot } : null}
						onSwap={toggleSwap}
						errand={errandTeam
							? {
									team: errandTeam,
									label: m.tb_from_the_planner_plannerdocname({ name: plannerDocName }),
									onCancel: cancelErrand
								}
							: null}
					/>
				{/if}
			</div>
		</div>
	{/snippet}
</ToolStack>

<!-- ── The roster's HEAD: the filter strip, the empty-roster hint and the
     destination banner. Pinned over the grid's scroller, or — on a short
     screen (`headScrolls`) — the first thing INSIDE it, so it scrolls away with
     the cards. One snippet, so the two placements cannot drift. -->
{#snippet rosterHead()}
	<!-- ↻ §11.2: the filters live IN the roster column, as a bar — never over
	     the board you are filtering for. -->
	<CharacterFilterStrip
		{filters}
		{activeFacets}
		activeRole={activeCategory?.key ?? null}
		onRole={openCategory}
		count={swapping || selectedTeam || theaterOn ? undefined : split.matches.length}
		{countNote}
		anyActive={anyFilterActive}
	/>
	<!-- ⚓ The empty-roster hint (lineups design §11.6 item 12): the Owned
	     filter and the "My constellations" lens read the roster, and do
	     nothing until it has something in it. -->
	{#if mounted && !ownsAny && !theorycraft}
		<p class="tb-roster-hint">
			{m.tb_the_owned_filter_and_my_constellations()}
			<button class="link" onclick={() => library.openRoster()}>{m.tb_open_the_roster()}</button>
		</p>
	{/if}
	<!-- THE DESTINATION STRIP (§11.2): where a pick goes, keyed by the
	     team's hue — or, swapping, who the pick replaces (§11.6 item 20). -->
	{#if swapping}
		<p class="tb-dest" role="status" style:--team-hue={selectedHue}>
			{#if swapping.incumbent}
				{m.tb_replacing_incumbent_selectedlabel({
					name: nameOf(swapping.incumbent),
					team: selectedLabel
				})}
			{:else}
				{m.tb_adding_to_selectedlabel({ team: selectedLabel })}
			{/if}
			{@render destCount()}
			<button
				class="btn btn--icon tb-dest-close"
				onclick={stopSwap}
				aria-label={swapping.incumbent
					? m.tb_stop_replacing_incumbent({ name: nameOf(swapping.incumbent) })
					: m.tb_stop_adding_to_selectedlabel({ team: selectedLabel })}
				title={swapping.incumbent ? m.tb_stop_replacing_esc() : m.tb_stop_adding_esc()}
				><Mark name="close" size={12} /></button
			>
		</p>
	{:else if selectedTeam}
		<p class="tb-dest" role="status" style:--team-hue={selectedHue}>
			{#if destFilled === 4}
				{m.tb_selectedlabel_is_full_pick_a_member({ team: selectedLabel })}
			{:else}
				{m.tb_adding_to_selectedlabel_destfilled_4({ team: selectedLabel, n: destFilled })}
			{/if}
			{@render destCount()}
		</p>
	{/if}
{/snippet}

<!-- ── The main column: the work frame ────────────────────────────────────── -->
{#snippet main()}
	<!-- ── THE SURFACE HAS NO FRAME (⚓ NATE 2026-08-08).
	     The Team Builder used to be a full-width, full-height sheet of PAPER —
	     the largest surface on the site wearing the treatment that, on a dark
	     world, belongs to the narrowest. Genshin's rule, read off its own
	     screens: light is for banners, buttons and cards; a field is the world
	     itself. So the frame is gone and the content sits on the dimmed scene,
	     with light kept for the character cards (which stay light — Genshin's
	     are too) and for the section banners that name each run.

	     .ctx-dark is CLAIMED rather than inherited, and that is honest here:
	     at TOOL_DIM the crest is a dark ground, painted by the scene layer
	     instead of by this element. See the amended law in app.css — the
	     exception cuts one way only, because there is no light ground anywhere
	     to inherit from. -->
	<div class="tb-stack ctx-dark">
		{#if !headScrolls}{@render rosterHead()}{/if}
		<div class="tb-sourcebox tb-sourcebox--fill">
			<section class="tb-source scroll-fade tb-source--fill" use:scrollFade>
				<!-- ↻ §11.2: the filters are the bar above; what is left in here is
				     the grid proper. In swap mode it is sectioned by what each swap
				     does, the uncurated kits a tier of their own. -->
				<div class="tb-roster" bind:this={rosterHost}>
					{#if theaterOn}
						<CharacterGrid
							roster={theaterPool}
							{filters}
							tile={theaterTile}
							sections={theaterSections}
							sectionHead={theaterSectionHead}
							aboveGrid={headScrolls ? rosterHead : undefined}
							emptyMessage={m.tb_no_character_of_this_season_matches()}
						/>
					{:else}
						<CharacterGrid
							roster={split.matches}
							{filters}
							tile={rosterTile}
							sections={swapGrid?.sections ?? rosterSections}
							sectionHead={swapGrid ? swapSectionHead : rosterSectionHead}
							aboveGrid={headScrolls ? rosterHead : undefined}
							belowGrid={swapGrid ? swapFoot : rosterStubs}
							emptyMessage={rosterEmptyMessage}
						/>
					{/if}
				</div>
			</section>
		</div>
	</div>
{/snippet}

<!-- The one deliberate modal: a focused single-character read. -->
{#if selectedId}
	<DetailCard
		id={selectedId}
		{conMode}
		onClose={() => (selectedId = null)}
		teamState={swapping || theaterOn ? undefined : teamStateOf(selectedId)}
		elsewhereLabel={leavingLabel(selectedId)}
		onToggleTeam={toggleTeam}
		lead={detailDelta ? detailLead : undefined}
	/>
{/if}

<!-- ⚠ Passed only when there is a delta: an empty snippet still renders the
     card's lead box, and its margin held the art off the hairline on a full
     team (Nate 2026-10-23). -->
{#snippet detailLead()}
	{#if detailDelta}
		<div class="tb-detail-delta">
			<span class="tb-detail-delta-key" style:color={selectedHue}
				>{detailDelta.inTeam
					? m.tb_brings_to_selectedlabel({ team: selectedLabel })
					: m.tb_adds_to_selectedlabel({ team: selectedLabel })}</span
			>
			{#if detailDelta.delta.items.length}
				<SwapDelta items={detailDelta.delta.items} />
			{:else if detailDelta.delta.tier === 'uncurated'}
				<span class="tb-swap-quiet">{m.tb_no_capability_data_yet_so_this_can_t_be()}</span>
			{:else}
				<span class="tb-swap-quiet">{m.tb_nothing_the_fingerprint_shows()}</span>
			{/if}
		</div>
	{/if}
{/snippet}

<style>
	/* The details' "Adds to" line (inspector round): the selected team's own
	   hue names it, as the destination strip over the grid does; the delta is
	   swap mode's header, verbatim. */
	/* The Theater grid's guest note, beside the section's name: the count's
	   ink and size (.tb-slotrow-count), in sentence case. */
	.tb-th-note {
		color: var(--muted);
		font-size: var(--fs-md);
	}
	.tb-th-tools {
		display: contents;
	}
	/* BP.compact: the note takes its own line under the name and count, and
	   the cast's Auto-select and Clear leave the band for the pane. */
	@media (max-width: 40rem) {
		.tb-th-note {
			order: 1;
			flex-basis: 100%;
		}
		.tb-th-tools {
			display: none;
		}
	}
	.tb-detail-delta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
		padding: 0.5rem 0.65rem;
		border-radius: 3px;
		background: var(--fill-rest);
		font-size: var(--fs-md);
	}
	.tb-detail-delta-key {
		font-weight: var(--fw-bold);
		letter-spacing: var(--ls-mid);
		white-space: nowrap;
	}
	/* ══ THE DOCK (design doc §11.2) ═══════════════════════════════════════
	   ⚓ The board is docked on the RIGHT at a FIXED width and the roster column
	   is the only thing that flexes, so the board's layout can be made stable.
	   🎛️ --tb-board-w: ⏳ a first value, measured in step 1 against a full
	   Stygian board (§11.6 item 3).
	   Below the dock (`toolMin`, 54rem — $lib/breakpoints.ts; ⏳ DEMO, was
	   `wide`) the panes are TABS:
	   each takes the whole width and the board slides in over the roster on a
	   transform. ⚠ Both panes always lay out, so neither loses its scroll or
	   filters while hidden. 🎛️ --tb-wipe is TB_WIPE_MS (lib/dock.ts). */
	/* 🎛️ THE BOARD'S WIDTH, read by the dock AND band B's cells (one rule, so
	   the two rows cannot drift). FIXED within a range, so the board's layout
	   stays stable; it steps up where the screen has room to give (⚓ Nate
	   2026-10-10: 580 alone read cramped and diminutive on a 1728px laptop).
	   The steps are the table's `broad` and `vast` — the same two the roster's
	   cards grow at ($lib/breakpoints.ts).
	     · 580 from the dock (1137): every boss heading on one line at 13px, and
	       the roster still holds four columns.
	     · 720 from 1500 · 800 from 1900. */
	.tb-dock,
	.tb-band {
		/* ⚓ Nate 2026-10-20: THE DOCK FROM `toolMin` (54rem), the board's
		   width FLUID between 460 and 580 — 460 (the compact board: the boss
		   in the banner, "Planner →" over the pin) until the Characters column
		   has its ~614px of 1136, then the BOARD takes every further pixel up
		   to 580 (1136–1256), then the Characters column grows. So the roster
		   never narrows as the window widens — a fixed step to 580 at 1136
		   dropped it 105px. 630 = that column + the dock gap. A percentage
		   here resolves at the USE site (each grid's own width), and the dock
		   and band B are the same width. The board's FORM follows its measured
		   width (BoardView), so the wide row arrives at ~567. */
		/* ↻ The same idea at the next step: from where the 580 board leaves
		   the Characters column 843px (1439 = 843 + 16 + 580 of dock) the
		   board takes every further pixel up to 800, then the column grows
		   — so the old fixed steps (720 at `broad`, 800 at `vast`), which
		   dropped the column ~140px, are gone. */
		--tb-board-w: calc(clamp(460px, 100% - 630px, 580px) + clamp(0px, 100% - 1439px, 220px));
		/* 🎛️ A Theater pick's frame and number tab (⚓ Nate 2026-11-11: one of
		   ours, the blue; the game's are green). The first team's hue. */
		--tb-theater-pick: var(--team-hue-first);
		--tb-dock-gap: 16px;
	}
	.tb-dock {
		--tb-wipe-ease: cubic-bezier(0.2, 0.7, 0.2, 1);
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) var(--tb-board-w);
		/* ⚠ minmax(0, 1fr), never 1fr — the `auto` minimum would let the
		   roster's content hold the row open past the viewport. */
		grid-template-rows: minmax(0, 1fr);
		gap: var(--tb-dock-gap);
	}
	.tb-pane {
		min-width: 0;
		min-height: 0;
	}
	.tb-pane--roster {
		display: flex;
	}
	/* The board REACHES into the scene above and below it, so its roll-off
	   ends at band B and at the screen's foot (app.css § THE FADE ENDS AT THE
	   NEIGHBOUR). Margins work in both forms: a stretched grid item grows by
	   them, and so does the absolutely positioned pane below toolMin. */
	.tb-pane--board {
		overflow-y: auto;
		margin-block: calc(var(--room-top) * -1) calc(var(--room-bottom) * -1);
		padding-block: var(--room-top) var(--room-bottom);
	}
	@media (max-width: 54rem) {
		/* ⚠ The dock clips the pane that is wiped OFF, which only ever moves
		   sideways, so it clips the x axis alone: the panes' reach above and
		   below must not be cut. The clip margin is the grid's reach, so a card
		   on the outer edge keeps its focus ring (Safari ignores the margin;
		   on a phone there is no hover and rarely a ring). */
		.tb-dock {
			position: relative;
			display: flex;
			gap: 0;
			overflow-x: clip;
			overflow-clip-margin: var(--tb-reach-x);
		}
		.tb-pane {
			flex: 0 0 100%;
			transition: transform var(--tb-wipe) var(--tb-wipe-ease);
		}
		.tb-pane--board {
			position: absolute;
			inset: 0;
			transform: translateX(calc(100% + var(--tb-dock-gap)));
		}
		.tb-dock--lineup .tb-pane--roster {
			transform: translateX(calc(-100% - var(--tb-dock-gap)));
		}
		.tb-dock--lineup .tb-pane--board {
			transform: none;
		}
		/* ↻ 2026-10-20 (⚓ Nate): the Lineup TAB spans its pane again. Sweep
		   item 18 had capped it at the docked width because Planner →, the pin
		   and the chips stood ~520px from their lineup when it stretched; they
		   now sit IN the row's grid beside the lineup, so width only grows the
		   row (the roomy form follows the board's measured width). */
	}

	/* ONE frame holding every zone, inside a ToolStack that supplies the
	   ribbon inset, the band header and the viewport-height budget (toolbar
	   round). The .tb wrapper is gone with them: it existed to carry the
	   padding-left, the tab-row gap and the height calc, and the stack owns all
	   three now — which is also what finally makes the two tools' frame tops
	   agree by construction rather than by --tb-tabrow-gap being hand-tuned
	   against the planner's (probe-bench-align still asserts it).

	   The page itself never scrolls: the stack fills the viewport budget
	   exactly and the frame's zones scroll internally — which is what lets the
	   bench hold its edge at a fixed height instead of stickily chasing the
	   scroll position. */

	/* ── The surface: a COLUMN OF BOXES (breathing-room round 2026-08-08) ──
	   The Team Builder used to be ONE frame with every zone packed inside it,
	   which measured 6.7% bare scene inside its own bounding box against the
	   Visualizers' 11.5% — the difference the round exists to close. It is a
	   stack now: the team panels, then the browse frame, with TOOL_GUTTER of
	   scene running between them.

	   ⚠ min-height: 0 IS LOAD-BEARING. This inserts a level into the fill chain
	   (.tool-stack--fill → .tool-surface → .tool-columns → .tc-main → HERE →
	   .tb-frame → .tb-source → .tb-roster → .cg-scroll), and a flex column that
	   forgets it refuses to shrink below its content — which reproduces the
	   2026-08-08 break exactly: the roster renders all ~122 cards at full
	   height, .cg-scroll never bounds, and the SHELL scrolls instead. It reads
	   almost right until you notice the filter column scrolling away with the
	   tiles. probe-bench-align's bounded-scroller check is what catches it. */
	/* ⚓ NATE 2026-08-10: the SECTION rhythm is its own knob now, and it is wider
	   than the gutter. TOOL_GUTTER is the rhythm BETWEEN BOXES — bands to
	   surface, main column to aside — and it was doing double duty here as the
	   rhythm between two runs of bare content on open ground. Boxes carry their
	   own edges and can sit close; bare runs have nothing but the space around
	   them to say where one ends, so they need more of it. Two knobs because
	   they answer two questions. */
	/* ↻ §11.2: the stack is the FILTER BAR over the grid now — one reading, a
	   control plate and the cards it narrows, so they sit at a box's distance
	   rather than a section's (the grid's own 6px gutter adds to it). */
	.tb-stack {
		--tb-section-gap: 0.5rem;
		/* 🎛️ THE SURFACE'S CENTRED MEASURE — how wide a centred block on this
		   column is allowed to get. One consumer today: the capability run's cap
		   (CoveragePanel reads it with a local fallback).
		   ↻ It briefly had two. The Atlas grid was aligned to it on 2026-08-11
		   so the cards would match the chips above them, and then released the
		   same day when the cards went to a full-width row of four (⚓ Nate: "they
		   can use all the space available to them, not just the chip area"). Kept
		   at this level rather than pushed back down because the question it
		   answers — what is a centred block's measure HERE — belongs to the
		   surface, and the next centred block will want the same answer. */
		--tb-measure: 1040px;
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: var(--tb-section-gap);
	}

	/* ── Source ───────────────────────────────────────────────── */
	/* The scroll container all three views live in — and, since the frame went,
	   the only box left in the main column. It has no ground: the content sits
	   on the dimmed world.
	   No horizontal padding either. That padding existed to hold content off a
	   frame's edge; with no frame there is no edge, and zeroing it lines the
	   cards and banners up with the band stack above rather than insetting them
	   14px from it for no reason anyone could see. ↻ 2026-10-25: it has
	   padding again, but only as THE REACH's pad-back (below), which keeps the
	   content on that same line. */
	/* The Source BOX: an optional pinned head plus the scroller under it. It
	   exists so the Atlas head can sit outside the mask (see the markup note) and
	   still be spaced by the Atlas's own row rhythm rather than the surface's
	   much wider section gap — a back button and the rows it heads are one
	   reading, not two runs of content.
	   ⚠ It inserts a level into the fill chain (.tool-stack--fill →
	   .tool-surface → .tool-columns → .tc-main → .tb-stack → HERE → .tb-source →
	   .tb-roster → .cg-scroll), so it needs the same min-height: 0 every other
	   level needs: a flex column that forgets it refuses to shrink below its
	   content, and the Roster's bounded scroller silently stops bounding. */
	.tb-sourcebox {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
		min-width: 0;
		min-height: 0;
	}
	/* THE REACH (app.css § THE FADE ENDS AT THE NEIGHBOUR). The source and
	   the grid inside it reach out by the SAME amounts — each is a scroller,
	   and a scroller clips, so the inner one can only get as far as the outer
	   one's border box:
	   · up to whatever stands above (the banner, at the stack's section gap;
	     band B, at the surface's room, when nothing does);
	   · down to the screen's foot (the surface's room);
	   · sideways by the grid's gutter alone, so the CARDS land on the column's
	     line, the banner's and the toolbar's, with the hover rise and the
	     focus ring out in the gap (⚓ Nate 2026-10-25: they had sat 6px in). */
	.tb-stack {
		--tb-reach-t: var(--tb-section-gap);
		--tb-reach-x: 6px;
		--tb-reach-b: var(--room-bottom);
	}
	.tb-stack > .tb-sourcebox:first-child {
		--tb-reach-t: var(--room-top);
	}
	.tb-source {
		--cg-reach-t: var(--tb-reach-t);
		--cg-reach-x: var(--tb-reach-x);
		--cg-reach-b: var(--tb-reach-b);
		margin: calc(var(--tb-reach-t) * -1) calc(var(--tb-reach-x) * -1) calc(var(--tb-reach-b) * -1);
		padding: var(--tb-reach-t) var(--tb-reach-x) var(--tb-reach-b);
		min-width: 0;
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}
	/* Roster + Compare + the Atlas cards. The Roster's .cg-scroll resolves its
	   bounds through this flex:1 — see the note at the markup, and the
	   bounded-scroller check in probe-bench-align. Both levels take it together:
	   a definite height has to survive the whole way down. */
	.tb-sourcebox--fill,
	.tb-source--fill {
		flex: 1;
	}

	/* ── BAND B, CUT AT THE DOCK (§11.6) ─────────────────────────────────────
	   The cells sit on the dock's own columns (--tb-board-w / --tb-dock-gap,
	   from lib/dock), so each run of plates stands over the pane it controls —
	   the Visualizers' per-tile band. The band paints nothing; every control is
	   a glass plate (band--full's half of the bargain). */
	.tb-band {
		display: grid;
		grid-template-columns: minmax(0, 1fr) var(--tb-board-w);
		gap: var(--tb-dock-gap);
		height: 100%;
	}
	.tb-band--tabbed {
		grid-template-columns: minmax(0, 1fr);
	}
	.tb-band-cell {
		display: flex;
		align-items: center;
		gap: var(--band-item-gap, 4px);
		min-width: 0;
	}
	.tb-band-cell :global(.btn) {
		flex: none;
	}
	/* The mark is painted over the field; the field takes the slack — up to
	   28rem, with More and the lens following it (↻ responsive sweep
	   2026-10-15 item 15, ⚓ Nate: uncapped, the field ran 2078px at 3440 and
	   the cell's controls sat a screen's width from where you type). */
	.tb-search {
		position: relative;
		flex: 1 1 8rem;
		min-width: 6rem;
		max-width: 28rem;
		display: flex;
		align-items: center;
	}
	.tb-search :global(.mark) {
		position: absolute;
		left: 0.6rem;
		color: var(--muted);
		pointer-events: none;
	}
	.tb-search-field {
		width: 100%;
		height: var(--band-ctrl-h);
		padding-left: calc(0.6rem + 13px + 0.4rem);
	}
	/* A segment has no plate of its own — on an unpainted band
	   it wears the glass. */
	.tb-show {
		flex: none;
		height: var(--band-ctrl-h);
		border-radius: var(--r-sm);
		background: var(--surface);
	}
	/* ⚠ The SEGMENT'S buttons sit INSIDE its 2px track, so they are the band's
	   control height less the track — band B's blanket `.btn { height }` made
	   them 36 in a 36 track, and the selected ring and the hover hung 4px off
	   the track's foot. The track keeps the glass. */
	.tb-show > .btn {
		height: calc(var(--band-ctrl-h) - 4px);
	}
	.tb-own > .btn {
		min-width: calc(var(--band-ctrl-h) - 4px);
	}
	/* The lineup's rail: an empty plate that spans what its controls leave,
	   the shape of the Planner's band B middle. */
	.tb-rail {
		flex: 1;
		min-width: 0;
		align-self: stretch;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		border-radius: var(--r-sm);
	}
	/* ↻ 2026-10-25 (Builder toolbar round): the rail
	   RETIRES, as the Planner's middle did the day before — a readout (the
	   notice) stands on the night, only a control gets glass. The span stays
	   as layout: it still takes what the controls leave and pushes them to
	   the pane's end. */
	.tb-norepeat {
		flex: none;
	}
	.tb-pane-switch {
		gap: 0.45rem;
	}
	/* Clear closes the cell at the pane's edge, past the capped search, so it
	   lines up with the strip's end (⚓ Nate 2026-10-25). With the pane switch
	   ending the band it stays beside the lens instead. */
	.tb-band-cell > .tb-clear:last-child {
		margin-left: auto;
	}
	/* TRIAL (item 26, D2): the Characters cell's switch is its LAST child,
	   pushed to the band's right end past the capped search. */
	.tb-band-cell > .tb-pane-switch:last-child {
		margin-left: auto;
	}
	/* More's box, only so the fold below can reach its word without reaching
	   the lens's (both are BandMenus); it lays out nothing itself. */
	.tb-more {
		display: contents;
	}
	/* Below BP.compact ($lib/breakpoints.ts — 40rem) a toolbar control keeps
	   its mark and folds its word — one rule for every band control. ↻ The
	   lineup cell too (pane switch + Add team): on a Custom board
	   below ~407px its flex:none children pushed No repeats off the screen
	   (87px spill at 320), and the fold returns ~160px. ↻ Except the pane
	   switch's word, which never folds (↻ 2026-10-20: with No repeats a
	   mark below `compact`, "Characters" + the season + Clear + No repeats fit
	   at 320 in Chrome and WebKit, so BP.paneWord retired). */
	@media (max-width: 40rem) {
		.tb-band-label:not(.tb-pane-word) {
			display: none;
		}
		/* ↻ More too (responsive sweep 2026-10-15 item 26, ⚓ Nate): its word and
		   the separator fold, and the filter mark, the count and the chevron
		   stay — so a filter you set and closed is still announced, in the
		   band's own 13px type. The aria-label keeps "More filters". */
		.tb-more :global(.band-menu-word),
		.tb-more :global(.band-menu-sep) {
			display: none;
		}
	}
	/* ↻ 2026-10-08: Clear team and the Compare plate's avatar stack retired
	   with the shared working team and the Compare tab (lineups design §6). */

	/* ── Atlas ────────────────────────────────────────────────── */
	/* ⚓ NATE 2026-08-10: the Atlas breathes too. With the lead line and the
	   citation gone the four cards were the section's whole content and they
	   started flush against the band above and the scroller's edge below —
	   sentences had been doing the spacing's job. padding-block does it now,
	   and the same 0.8rem still separates the drill's rows from each other. */
	/* ── THE VIEW SWAP FADES IN, AND DOES NOT FADE OUT ───────────────────────
	   (⚓ Nate 2026-08-12, the motion round's #1.) Roster / Compare (Atlas too, until 2026-10-07) are
	   three whole regions replacing one another, so they take --t-quick, the
	   SURFACE band, not the control band the plates above them use.

	   ⚠ IN ONLY, AND ⛔ NEVER A CROSS-FADE. The three views have different
	   heights and `sourceFills` differs between them, so the box they live in
	   RESIZES as they swap. Overlapping an outgoing copy onto that would fade a
	   ghost while it re-fits itself — the same trap that keeps the planner's
	   Source overlay from fading out (RotationTimeline). Instant out also means
	   no dead frames before the view you asked for starts arriving.

	   @starting-style supplies the 0 to run from, and it reaches all three for
	   two different reasons: Atlas and Compare are newly INSERTED on each swap,
	   while the Roster is kept mounted and merely crosses display:none →
	   displayed — both count as "first rendered", so one rule covers a mounting
	   view and a revealed one alike.

	   :global on the child selector because CompareView's root <section> carries
	   its own scope class; scoping would silently skip exactly one of the three. */
	.tb-source > :global(*) {
		opacity: 1;
		transition: opacity var(--t-quick);
	}
	@starting-style {
		.tb-source > :global(*) {
			opacity: 0;
		}
	}

	/* ── Role section heads (the Roster grid's sections) ──────────
	   ↻ 2026-10-07: these were the Atlas drill's and the RP-arrival slot rows'
	   headers; the drill is the Roster's sections now and the slot rows retired
	   into the audition (since retired into swap mode), so only the head
	   survives. */
	/* ⚓ NATE 2026-08-11 — A GLASS PANE, not a night scrim. These row headers sit
	   directly on the dimmed scene (the TB surface has had no frame since
	   2026-08-08), and the first attempt made them the debut consumer of
	   `.night-ribbon` — which was the right FAMILY and the wrong member: ⚓ "the
	   dark panel is interesting and may get a use somewhere, but this one doesn't
	   quite cut it." So they take --glass-panel, the same material as the band
	   plates above them, which also makes the tool read as one set of surfaces
	   rather than two.
	   ✅ AND IT SETTLES THE INK QUESTION THE SCRIM LEFT OPEN. A night paint
	   carries no ink ladder by law, so the count had to sit at --text and recede
	   by size alone. Glass is a MATERIAL WITH A LADDER — --muted clears its floor
	   on the panel stop (4.74:1 against a star, measured in app.css) — so the
	   second voice comes back, and by the right mechanism. */
	/* Wraps on a phone: the name holds its line, and the count (and the
	   Theater's guest note) take the next one rather than squeezing it. */
	.tb-slotrow-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.55rem;
		padding: 0.45rem 0.8rem;
		border-radius: var(--r-sm);
		background: var(--surface);
	}
	/* ↻ ⚓ NATE 2026-08-11: --fs-lg → --fs-2xl. "The font sizes in those headers
	   can probably go up" — and two rungs rather than one, because the job
	   changed with the ground. This was dense-body-sized when it labelled a row
	   inside a framed panel; it is now the heading of a block standing on the
	   world, and content on open ground has to carry its own presence (the same
	   argument .banner makes for sitting a rung above .kicker). It still lands a
	   clear step below the Atlas header above it at 4xl. */
	.tb-slotrow-name {
		font-family: var(--font-display);
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
		letter-spacing: var(--ls-mid);
		color: var(--text);
		white-space: nowrap;
	}
	/* ↻ 2026-08-11: --fs-xs → --fs-md with the header. The ink stays --muted, and
	   the reason is worth a line because it briefly wasn't: while the header was
	   a night scrim this had to be --text, since a night paint carries no ink
	   ladder by law. On glass it does — the panel stop clears 4.74:1 for --muted
	   against a star — so the count can recede by INK again rather than by size
	   alone. Choosing the material chose the ladder. */
	.tb-slotrow-count {
		margin-left: auto;
		font-size: var(--fs-md);
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: var(--ls-wide);
	}
	.tb-slotrow-name--el {
		text-transform: capitalize;
	}
	.tb-drill-elicon {
		width: 22px;
		height: 22px;
		object-fit: contain;
		flex: none;
	}

	/* ── Roster (the shared CharacterGrid) ────────────────────── */
	/* Fills the center zone and bounds the grid's internal scroll — the chain
	   needs min-height:0 at every level, or the grid grows instead of
	   scrolling. Sizing knobs are custom properties CharacterGrid reads, which
	   is how the TB keeps its own tile scale without the planner's picker
	   changing. (--cg-rail-w went with the rail: the filter column's width is
	   ASIDE_W, one knob for both tools, in $lib/toolColumns.) */
	.tb-roster {
		display: flex;
		flex: 1;
		min-height: 0;
		min-width: 0;
		/* 118 → 108 (2026-09-22, the responsive survey's item 6): at 390 the
		   grid's box MEASURES 346px (the survey's "~110" assumed 358 and was 3px
		   short — 3 × 110 + two 0.6rem gaps is 349), and 3 × 118 is two across
		   with a third that did not fit by 27px. 3 × 108 + 2 gaps is 343. The
		   card's base form is sound down to 104 (its deleted compact band's gate
		   — see CharacterCard.svelte), so 108 costs the card nothing; with
		   auto-fill + 1fr a track sits just above its minimum, ~108–124. */
		--cg-tile-min: 108px;
		/* ⚓ Nate 2026-10-20: six cards to a row at most — seven (1482–1500)
		   pushed the card too small for its name. */
		--cg-max-cols: 6;
		--cg-gap: 0.6rem;
		--cg-stack-gap: 0.7rem;
		/* Adds `display` to the shared fade. The Roster is the one view that is
		   REVEALED rather than mounted, so its entry crosses display:none, and
		   allow-discrete is the documented other half of that crossing — the same
		   pairing the planner's Source overlay uses. Atlas and Compare need no
		   such thing: they are fresh nodes, unambiguously first-rendered.

		   ⚠⚠ AND IT MUST NOT RESTATE `opacity: 1`. @starting-style carries the
		   SAME SPECIFICITY as the equivalent normal rule, so a tie falls to
		   SOURCE ORDER — and this rule sits after the @starting-style block. An
		   `opacity: 1` here therefore wins the STARTING style too, the fade runs
		   1 → 1, and nothing moves. Measured exactly that way in WebKit: Atlas
		   ramped 0.00 → 0.96 over eight frames while the Roster sat flat at 1.00.
		   The shared rule above already supplies the resting 1; leave it there. */
		transition:
			opacity var(--t-quick),
			display var(--t-quick) allow-discrete;
	}
	/* Reward wide screens with roomier cards (fewer-but-bigger), not more tiles
	   at once — the wider cells cross CharacterCard's `roomy` container-query
	   band. Thresholds tuned live; the card adapts to whatever width it's given. */
	@media (min-width: 1500px) {
		.tb-roster {
			--cg-tile-min: 150px;
		}
	}
	@media (min-width: 1900px) {
		.tb-roster {
			--cg-tile-min: 168px;
		}
	}

	/* ── The constellation lens's menu rows ─────────────────────
	   Three columns: the check gutter (fixed, so every label starts on one
	   line), the reading, and the sentence that explains it. */
	.tb-conmode-mark {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 12px;
		flex-shrink: 0;
	}
	.tb-conmode-label {
		font-weight: var(--fw-semibold);
		flex-shrink: 0;
		min-width: 4.5rem;
	}
	.tb-conmode-hint {
		font-size: var(--fs-sm);
		color: var(--muted);
		white-space: normal;
		max-width: 22rem;
	}
	/* .chips, plus the facet rail's own top spacing. */
	/* .note, plus the offset its container doesn't provide. */
	.tb-stubs-link {
		white-space: nowrap;
	}
	.tb-note {
		margin-top: 0.5rem;
		font-size: var(--fs-md);
	}

	/* The stubs bucket's grid (the roster's own is CharacterGrid's). It READS
	   the roster's --cg-* knobs on .tb-roster rather than restating them, so
	   tiles read identically beside the roster at every width — ↻ the copied
	   118px literal outlived the roster's 108 retune and drew the stub tile up
	   to 54% wider (390: 168 vs 109). The 1500/1900 steps ride the knobs too. */
	.tb-grid {
		display: grid;
		grid-template-columns: repeat(
			auto-fill,
			minmax(
				max(
					var(--cg-tile-min, 108px),
					calc(
						(100% - (var(--cg-max-cols, 24) - 1) * var(--cg-gap, 0.6rem)) / var(--cg-max-cols, 24)
					)
				),
				1fr
			)
		);
		gap: var(--cg-gap, 0.6rem);
	}

	.tb-stubs {
		margin-top: 1.4rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	/* The destination strip: where a pick goes, keyed by its team's hue. */
	/* THE DESTINATION BANNER (⚓ Nate 2026-10-13): a full-width narrow band in
	   the selected team's hue — the team the grid is working FOR, said in
	   the color its frames and its row's edge already wear. The hues are
	   bright, so the ink is the bright-fill ink. */
	.tb-dest {
		flex: none;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 26px;
		margin: 0;
		padding: 2px 4px 2px 10px;
		border-radius: var(--r-sm);
		background: var(--team-hue);
		color: var(--bright-ink);
		font-size: var(--fs-sm);
		font-weight: var(--fw-semibold);
	}
	/* The count ends the band (↻ ⚓ Nate 2026-10-20, reversing responsive
	   sweep 2026-10-15 item 15, where it followed the message because at
	   3440 the band's end sat 2560px from it — the Characters column is the
	   width the dock leaves it now, and the count reads as the grid's).
	   Swapping, the ✕ follows it (.tb-dest-close). */
	.tb-dest-count {
		margin-left: auto;
		padding-right: 6px;
		text-transform: uppercase;
		letter-spacing: var(--ls-wide);
		white-space: nowrap;
	}
	.tb-dest-note {
		margin-left: 0.35em;
		text-transform: none;
		letter-spacing: var(--ls-tight);
		font-weight: var(--fw-regular, 400);
	}
	/* Swapping, the banner ends in its ✕ (Escape does the same) — bare ink on
	   the hue, not a plate. */
	.tb-dest-close {
		width: 22px;
		height: 22px;
		background: none;
		color: inherit;
	}
	/* ── SWAP MODE'S SECTIONS (§11.6 item 20) ── */
	.tb-swap-tier {
		margin: 0.6rem 0 -0.1rem;
	}
	.tb-swap-head {
		font-size: var(--fs-md);
	}
	.tb-swap-foot {
		margin: 0.6rem 0 0;
		display: flex;
		justify-content: center;
	}
	.tb-swap-quiet {
		color: var(--muted);
	}
	.tb-roster-hint {
		flex: none;
		margin: 0;
		color: var(--muted);
		font-size: var(--fs-sm);
	}
	.tb-roster-hint .link {
		padding: 0;
		border: none;
		background: none;
		font: inherit;
		cursor: pointer;
	}
</style>
