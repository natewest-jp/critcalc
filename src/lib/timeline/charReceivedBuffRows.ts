/**
 * src/lib/timeline/charReceivedBuffRows.ts
 *
 * Per-character received-buff PROJECTION (post-P4 #5). Weapon swap procs
 * (TTDS, Widsith — ICD applied parser-side), active-target slices (receivers
 * concrete, pre-sliced at swap boundaries), self buffs, and NB self-target
 * dispatches all arrive as `buff` TimelineWindows carrying a `receiverId`;
 * this module rebuilds the `${receiverId}::${sourceLabel}` row grouping and
 * formats display strings. The ~700-line legacy derivation was removed after
 * a corpus byte-parity proof (phases 4–6 of the arc).
 */

import type { Effect } from '$lib/types/ability';
import type { CharacterData } from '$lib/types/character';
import { characterName, factionBonusName, weaponName } from '$lib/i18n/gameNames';
import type { TimelineWindow } from '$lib/utils/notationParser';
import { getWeaponById } from '$lib/data/weaponLookup';
import type {
	BuffEffect,
	CharReceivedBuffBar,
	CharReceivedBuffSubrow,
	MergedEffectDisplay
} from './types';
import { formatBuffDisplayValue } from './buffDisplay';
import { fuseNestedBars, mergeRefreshedBars } from './mergeRefreshedBars';
import { barStepsOf } from './barSteps';
import { abilityName } from '$lib/i18n/abilityNames';
import { m } from '$lib/paraglide/messages';

export type { CharReceivedBuffBar, CharReceivedBuffSubrow };

type BuffWindow = Extract<TimelineWindow, { kind: 'buff' }>;

const AB_LABEL = { skill: 'E', burst: 'Q', normal: 'N', charged: 'CA', plunge: 'P' } as const;

export function projectCharReceivedBuffRows(
	windows: ReadonlyArray<TimelineWindow>,
	getCharacter: (id: string) => CharacterData | null
): Array<CharReceivedBuffSubrow & { key: string }> {
	const buffWins = windows
		.filter((w): w is BuffWindow => w.kind === 'buff' && w.receiverId !== undefined)
		.sort((a, b) => a.id - b.id);
	const rowMap = new Map<string, CharReceivedBuffSubrow>();

	for (const w of buffWins) {
		const src = w.source;
		let sourceLabel: string;
		if (src.type === 'weapon') {
			const weapon = getWeaponById(src.weaponId);
			sourceLabel = weapon ? weaponName(weapon.id, weapon.name) : src.weaponId;
		} else if (src.type === 'character' && src.trigger === 'nightsoulBurst') {
			sourceLabel = m.planner_characterid_nb({
				name: characterName(w.characterId, getCharacter(w.characterId)?.displayName)
			});
		} else if (src.type === 'character' && src.trigger === 'stackThreshold') {
			// Named after the fire — the team surface's rule (stack-threshold round).
			const fire =
				src.fireLabel ?? m.planner_x_threshold({ token: AB_LABEL[src.abilityClass ?? 'skill'] });
			const shown = src.fireLabel ? abilityName(w.characterId, fire) : fire;
			sourceLabel = `${characterName(w.characterId, getCharacter(w.characterId)?.displayName)} ${shown}`;
		} else if (src.type === 'character' && src.trigger === 'stacks') {
			// Named after what the count IS (the effect's `attribution`, e.g.
			// Marvelous Splendor), else its hosting entry — never a cast.
			const what = (w.effects[0] as BuffEffect).attribution ?? src.hostLabel ?? 'stacks';
			sourceLabel = `${characterName(w.characterId, getCharacter(w.characterId)?.displayName)} ${abilityName(w.characterId, what)}`;
		} else if (src.type === 'character' && src.trigger === 'split') {
			// Named after the buff itself (Accolades): it outlives the cast by far,
			// and its amount follows the Seal.
			const what = (w.effects[0] as BuffEffect).attribution ?? AB_LABEL[src.abilityClass!];
			sourceLabel = `${characterName(w.characterId, getCharacter(w.characterId)?.displayName)} ${abilityName(w.characterId, what)}`;
		} else if (src.type === 'character' && src.trigger === 'teamHit') {
			// Named after the hosting passive — the bar belongs to no cast of the
			// holder's (cross-character onHit round, 2026-09-21).
			const name = characterName(w.characterId, getCharacter(w.characterId)?.displayName);
			sourceLabel = src.hostLabel
				? `${name} ${abilityName(w.characterId, src.hostLabel)}`
				: m.planner_name_hit({ name });
		} else if (src.type === 'character' && src.trigger === 'reaction') {
			// ⚠ A reaction window carries no `abilityClass` — it is not bound to a
			// cast — so the branch below would render "Varka undefined". Harmless
			// until 2026-08-15, when the onReaction self/active dispatch put the
			// first character-reaction window on THIS surface; the team surface
			// has always said "reaction" here.
			sourceLabel = m.planner_characterid_reaction({
				name: characterName(w.characterId, getCharacter(w.characterId)?.displayName)
			});
		} else if (src.type === 'character') {
			sourceLabel = `${characterName(w.characterId, getCharacter(w.characterId)?.displayName)} ${AB_LABEL[src.abilityClass!]}`;
		} else if (src.type === 'faction') {
			// Same naming rule as the team surface: the bonus, not the cast. The
			// row key here is `receiverId::sourceLabel`, so two triggers of one
			// bonus DO pool into a single received row — correct on this surface,
			// where the question is "what am I receiving from whom", and the
			// tooltip gates (duration / procCooldown) keep unlike bars apart.
			sourceLabel = `${characterName(w.characterId, getCharacter(w.characterId)?.displayName)} ${factionBonusName(src.bonusName)}`;
		} else {
			continue; // artifact windows are team-surface only
		}

		const formatAll = (
			list: readonly Effect[],
			ctx?: ReadonlyMap<string, number>
		): MergedEffectDisplay[] =>
			(list as readonly BuffEffect[]).map((e) => ({
				stat: e.stat,
				displayValue: formatBuffDisplayValue(e.stat, e.value, w.refinementIndex ?? 0, ctx)
			}));
		const format = (ctx: ReadonlyMap<string, number> | undefined) => formatAll(w.effects, ctx);
		const effects = format(w.stackContext);
		const steps = barStepsOf(w, w.start, w.end, format, formatAll);

		const bar: CharReceivedBuffBar = {
			start: w.start,
			end: w.end,
			primaryStat: (w.effects[0] as BuffEffect).stat,
			effects,
			sourceLabel,
			isMutuallyExclusive: w.isMutuallyExclusive ?? false,
			...(w.procCooldown !== undefined ? { procCooldown: w.procCooldown } : {}),
			duration: w.duration!,
			...(w.buffStart !== undefined ? { naturalEnd: w.buffStart + w.duration! } : {}),
			...(w.rampParams ? { buffStart: w.buffStart!, rampParams: w.rampParams } : {}),
			...(w.decayParams ? { buffStart: w.buffStart!, decayParams: w.decayParams } : {}),
			...(steps ? { steps, ...(w.stackMax ? { stepMax: w.stackMax } : {}) } : {}),
			// ⚓ A seam where a share changes: 12% to 16% is a faint step alone.
			...(w.shareSteps ? { seams: w.shareSteps.slice(1).map((s) => s.at) } : {})
		};

		// ⚠️ A count-bound row is keyed by STAT as well: one stack key feeds
		// several stats (Odette's A1, C2 and C6 all read Marvelous Splendor), and
		// their stepped bars cannot share a row — they are held out of the fuse.
		const key =
			src.type === 'character' && src.trigger === 'stacks'
				? `${w.receiverId}::${sourceLabel}::${bar.primaryStat}`
				: `${w.receiverId}::${sourceLabel}`;
		const existing = rowMap.get(key);
		if (existing) {
			existing.bars.push(bar);
		} else {
			rowMap.set(key, {
				characterId: w.receiverId!,
				sourceLabel,
				primaryStat: bar.primaryStat,
				bars: [bar]
			});
		}
	}

	// Bars refresh-merge per row (2026-08-15) — see mergeRefreshedBars.
	//
	// ⚠ GATED HARDER THAN THE TEAM SURFACE, and each clause is load-bearing:
	// a ramp/decay bar draws its envelope from `buffStart`, and a refresh
	// RESTARTS that envelope — merging two would paint one smooth gradient over
	// a buff that actually reset, which is a lie the team surface cannot tell
	// because it has no envelopes. `duration` and `procCooldown` feed the
	// tooltip and `isMutuallyExclusive` changes what it says, so bars that
	// disagree on any of them stay separate rather than have one silently win.
	//
	// ⚓ FUSE FIRST, THEN MERGE (pool round, 2026-09-17): the parts of one cast
	// share a start and become one seamed bar. An envelope bar is held out of
	// the fuse — its gradient is drawn over the bar's span, and a fused span is
	// the longest part's, not the ramping one's.
	// ⚠️⚠️ THE ROW CARRIES ITS MAP KEY, and the chart's keyed {#each} renders by
	// it (archive_bug_lessons: the render key must be EXACTLY as unique as the
	// dedup key). A count-bound row is keyed by stat as well, so Odette's A1
	// and C2 rows share `receiver::label` — keyed by that alone they crashed the
	// planner at C2 with each_key_duplicate (stepped stacks round, 2026-09-27).
	return [...rowMap].map(([key, row]) => ({
		key,
		...row,
		bars: mergeRefreshedBars(
			fuseNestedBars(
				row.bars,
				(b) => b.rampParams === undefined && b.decayParams === undefined && b.steps === undefined
			),
			(a, b) =>
				a.steps === undefined &&
				b.steps === undefined &&
				a.rampParams === undefined &&
				b.rampParams === undefined &&
				a.decayParams === undefined &&
				b.decayParams === undefined &&
				a.duration === b.duration &&
				a.procCooldown === b.procCooldown &&
				a.isMutuallyExclusive === b.isMutuallyExclusive &&
				a.sourceLabel === b.sourceLabel
		)
	}));
}
