/**
 * src/lib/sim/fields.ts
 *
 * ⚓⚓ A REACTION'S FIELD — the Polestar-Field round, 2026-09-01.
 *
 * The Starlight Prism a Stellar-Conduct leaves behind, and the buffs it grants
 * while it stands. Two things live here that live nowhere else in the parse:
 *
 * 1. A WINDOW PRODUCER THAT IS NOT A CAST. Every `summon` window in the IR
 *    comes from finalize's per-track walk over `eBars`/`qBars` and carries a
 *    `sourceCastId`. A Prism has no cast and no owner: any party member's
 *    Stellar-Conduct spawns one, including a Stellar-Conduct caused by a summon
 *    tick. So the producer reads REACTION EVENTS and emits a `gadget` window,
 *    which is the one window kind with no `characterId`.
 *
 * 2. A BUFF VALUE THAT IS A FUNCTION OF WHAT JUST HAPPENED. The field's
 *    Cryo/Electro DMG Bonus is driven by a ledger of the Cryo and Electro hits
 *    that applied an element in the preceding 4s. ⚓ `BuffValue` has `ramping`,
 *    `decaying`, `perStack` and `perTeamCount` and nothing that says "recomputed
 *    per window" — and it does not need one, because THIS producer owns its own
 *    windows: it resolves the number here and stamps a literal `value`, which
 *    `BuffValue`'s `number` arm has always accepted. ⛔ Don't mint a BuffValue
 *    form for this; a form would have to be read by the general effect pipeline,
 *    which never sees these effects.
 *
 * ⚠️⚠️ WHAT THIS REPLACED, AND WHY IT WAS WRONG. Sandrone (2026-07-29) and
 * Odette (2026-08-31) each carried a private mirror of the same three effects on
 * their "Stellar Jubilee" passive, because the corpus has no home for
 * reaction-level data. Two costs: a party fielding two enablers drew two
 * identical bars, and — the part that actually misinformed — the mirror printed
 * the field's ZERO-HIT baseline (+20%) as though it were the value, when any
 * Cryo or Electro hit inside the window takes it to 29% and twelve take it to
 * 40%. A bar labelled "Polestar Field" printing 20% is more authoritative and no
 * more correct, which is why the ledger is not optional here.
 *
 * ⛔ NOT MODELLED, deliberately: the Base Reaction Coefficient (1 → 2.0 on the
 * same ledger). It is a damage-formula term and the tool constitution forbids
 * computing damage. The count is the same; only the DMG bonus is drawn.
 *
 * Sources: Nate's clip and gcsim for the clocks; Fandom Stellar-Conduct § Starlight Prism + Provided Buffs (fetched
 * 2026-08-31, transcribed in `docs/library/game/stellar-reactions.md`);
 * `docs/curation/polestar-field-round.md` is the round's spec.
 */

import { framesOf } from '$lib/utils/frames';
import { m } from '$lib/paraglide/messages';
import type { Effect } from '$lib/types/ability';
import type { ReactionEvent, TimelineWindow } from '$lib/utils/rotationEvents';
import type { AuraApplication } from './aura';
import { mergePresences } from './gadgets';

type BuffWindow = Extract<TimelineWindow, { kind: 'buff' }>;
type GadgetWindow = Extract<TimelineWindow, { kind: 'gadget' }>;

/**
 * ⚓ TWO CLOCKS (Nate's clip, 2026-12-23, and gcsim's `stellarconduct_gadget.go`,
 * which agree to the frame). The field stands 6s from its latest Stellar-Conduct.
 * It grants a 4s buff as it appears and every 4s while it stands, so the last
 * grant outlives it: one conduct is a 6s field and 8s of buff.
 *
 * ⚠️ Fandom says the Prism lasts 7s. It begins to fade at 6.0s and is gone at
 * 6.9s, so that figure likely counts the fade. ⛔ Don't restore it.
 */
const FIELD_LIFETIME_F = framesOf(6);
/** Between grants, and how long each lasts. ⚠️ Counted from the conduct that
 *  RAISED the field: a repeat one keeps the field up and never moves this clock
 *  (Nate, in game: the badge changes only on its 4s update). */
const GRANT_CYCLE_F = framesOf(4);

/** When the last grant of a field standing `[start, end)` runs out. */
const grantsEndAt = (start: number, end: number): number =>
	start + Math.ceil((end - start) / GRANT_CYCLE_F) * GRANT_CYCLE_F;

/** How long Radiance: Stellar Swirl lasts after the reaction, before any
 *  `Summon.extendsSwirlRadiance` (gcsim `queueStellarSwirl`: 8s + the flag). */
const RADIANCE_SWIRL_F = framesOf(8);

/** A summon life that lengthens the Radiance a swirl opens while it stands. */
export type SwirlRadianceExtender = {
	from: number;
	/** The life's end as of now: it moves with refreshes and a recast's cut. */
	until: () => number;
	/** FRAMES. */
	extra: number;
};

/** A Stellar Swirl at `at` and the Radiance end it set. */
export type SwirlRadiance = { at: number; end: number };

/** When the Radiance a swirl at `at` opens would end, before a later swirl
 *  replaces it. The largest extension standing applies, never a sum: gcsim's
 *  is one flag, written to a value and back to 0. */
export function swirlRadianceEndAt(
	at: number,
	extenders: readonly SwirlRadianceExtender[]
): number {
	let extra = 0;
	for (const e of extenders) if (e.from <= at && at < e.until()) extra = Math.max(extra, e.extra);
	return at + RADIANCE_SWIRL_F + extra;
}

/**
 * Each swirl's Radiance end once later swirls have had their say. ⚓ A swirl
 * REPLACES the status (gcsim `AddStatus` on every party member), so the latest
 * swirl decides: a 12s Radiance from inside Song of Ages Past is cut short by an
 * 8s one after it. With one length for every swirl, the plain union of the
 * windows already says this; with two it can overshoot, so each end is clipped
 * to the next swirl's effective end when that swirl lands inside it. Then the
 * union of the per-swirl windows is exactly the status's span.
 */
export function effectiveSwirlRadianceEnds(swirls: readonly SwirlRadiance[]): number[] {
	const order = swirls.map((_, i) => i).sort((a, b) => swirls[a].at - swirls[b].at);
	const out = new Array<number>(swirls.length);
	let nextAt = Infinity;
	let nextEnd = Infinity;
	for (let k = order.length - 1; k >= 0; k--) {
		const { at, end } = swirls[order[k]];
		const eff = nextAt < end ? Math.min(end, nextEnd) : end;
		out[order[k]] = eff;
		nextAt = at;
		nextEnd = eff;
	}
	return out;
}

/**
 * ⚓ IS THE PARTY HOLDING A POLESTAR FIELD'S BUFF AT `time`? — the ONE reader, for
 * both the live parse and finalize (Radiance-window round, 2026-09-19). That is
 * Radiance: Stellar-Conduct in gcsim (`StatusIsActive(PolestarFieldKey)`, set by
 * each grant), so it outlasts the field itself. `conductTimes` is the
 * Stellar-Conduct instants in ASCENDING order: the live parse appends to
 * `ctx.stellarConductTimes` as reactions fire (the clock is monotonic), finalize
 * takes them off the finished stream.
 *
 * ⚠️⚠️ STRICTLY BEFORE, and that is what lets the two readers agree. A tick at T
 * whose own application CAUSES a conduct at T fired with the field down; asked
 * again at finalize with the finished stream, a `<=` would find that conduct
 * and un-draw the tick that made it. "Open" means opened by something EARLIER.
 */
export function polestarFieldOpenAt(conductTimes: readonly number[], time: number): boolean {
	let start = -Infinity;
	let end = -Infinity;
	let held = -Infinity;
	for (const t of conductTimes) {
		if (t >= time) break;
		if (t > end) start = t;
		end = t + FIELD_LIFETIME_F;
		held = grantsEndAt(start, end);
	}
	return time < held;
}

/**
 * ⚓ Is a character in Radiance at `time`, for gcsim's `getRadiance`: standing in
 * a Polestar Field, or inside the Radiance the latest Stellar Swirl set.
 * Strictly before, as `polestarFieldOpenAt` is.
 */
export function stellarRadianceAt(
	conductTimes: readonly number[],
	swirls: readonly SwirlRadiance[],
	time: number
): boolean {
	return polestarFieldOpenAt(conductTimes, time) || swirlRadianceAt(swirls, time);
}

/** Radiance: Stellar Swirl alone. The latest swirl strictly before `time`
 *  decides (`swirls` is ascending). */
export function swirlRadianceAt(swirls: readonly SwirlRadiance[], time: number): boolean {
	for (let i = swirls.length - 1; i >= 0; i--) if (swirls[i].at < time) return time < swirls[i].end;
	return false;
}

/** The spans the party holds a Polestar Field's buff, for a buff bound to it
 *  (`whilePolestarField`). */
export function polestarFieldSpans(
	reactionEvents: readonly ReactionEvent[]
): { start: number; end: number }[] {
	const out: { start: number; end: number }[] = [];
	for (const p of mergePresences(
		reactionEvents.filter((e) => e.reaction === 'stellarConduct'),
		FIELD_LIFETIME_F
	)) {
		const end = grantsEndAt(p.start, p.end);
		const last = out[out.length - 1];
		// A field raised while the last grant still runs carries it on.
		if (last && p.start <= last.end) last.end = end;
		else out.push({ start: p.start, end });
	}
	return out;
}

/** The field's flat enemy Physical RES reduction — stated, ledger-independent. */
const PHYSICAL_RES_SHRED = -40;

/** Hits above this stop moving the number (Fandom's table ends at 12). */
const MAX_RECORDED_HITS = 12;

/** Only these two elements are recorded (Fandom: "hits from Cryo and Electro
 *  attacks on enemies that apply an element"). */
const RECORDED_ELEMENTS = new Set(['cryo', 'electro']);

/**
 * The in-field Cryo/Electro DMG Bonus for a window whose ledger recorded `n`
 * hits.
 *
 * ⚠️ ZERO IS ITS OWN CASE, not the bottom of the ramp: 20% with nothing
 * recorded, then 28% + 1%/hit from the first hit — so one hit is 29%, not 21%,
 * and twelve is the 40% cap. Exactly parallel to the Base Reaction Coefficient's
 * own shape (1 with nothing recorded, then 1.4 + 0.05n), which is what makes the
 * discontinuity look deliberate rather than like a transcription slip.
 */
export function polestarDmgBonus(n: number): number {
	if (n <= 0) return 20;
	return 28 + Math.min(n, MAX_RECORDED_HITS);
}

// ⚓ The presence merge is SHARED with the other reaction gadgets (`gadgets.ts`):
// a Prism, a Thundercloud and a Moondrift field all refresh by REPLACEMENT, and
// one rule for that is what stops three entities drifting apart. Only the
// Polestar Field needs the triggers back, for the ledger below.

/**
 * ⚠️ THE FIELD-CREATING HIT, as an application INDEX.
 *
 * Stated on the Fandom page: "The initial hit that created the Prism is not
 * included."
 *
 * ↻⚠️⚠️ **ONE HIT PER PRESENCE, NOT ONE PER TRIGGER** (2026-09-01). The first
 * cut struck off every Stellar-Conduct's trigger on the reading that each is "a
 * hit that created the Prism". ⚓ Nate counted the bars against the lane's own
 * application dots and found the ledger low by about one per window — which is
 * exactly the refresh triggers. The literal reading is the right one: **"the
 * INITIAL hit" is doing real work in that sentence**; a rule excluding every
 * conduct would have been written as "hits that trigger Stellar-Conduct are not
 * included".
 *
 * ⚠️ This is a text-reading call, and the evidence that decided it is a reader
 * counting dots against a bar. ⛔ Don't re-flip it on a re-reading alone.
 *
 * ⚠️⚠️ IT RESOLVES AN INDEX RATHER THAN COMPARING TIMES. A reaction event carries
 * the instant and the character whose application caused it, and measured
 * (`Sandrone E Q > Fischl E Q > Ganyu E Q N3 C`) every conduct lands on the exact
 * frame of a recorded application with no rounding drift — but a cast that
 * applies two elements on one frame would have BOTH struck off by a time test,
 * undercounting a ledger whose whole job is to count. Striking off one match
 * cannot.
 */
function creatingHitIndex(
	applications: readonly AuraApplication[],
	trigger: ReactionEvent
): Set<number> {
	const i = applications.findIndex(
		(a) => a.time === trigger.time && a.characterId === trigger.characterId
	);
	return new Set(i >= 0 ? [i] : []);
}

/**
 * The ledger for one grant cycle: Cryo/Electro applications inside `[from, to)`.
 *
 * ⚓⚓ THIS IS THE QUESTION THE GAUGE MADE ANSWERABLE. Nate's 2026-07-29 ruling
 * called the hit-recording mechanic unmodelable, and it was: the planner then had
 * no per-hit ledger at all. `ParsedRotation.applications` IS that ledger — it is
 * the stream the gauge was fed, so "hits from Cryo and Electro attacks on
 * enemies that apply an element (as limited by Internal Cooldown)" is not an
 * approximation of it, it is its definition.
 */
function countRecorded(
	applications: readonly AuraApplication[],
	from: number,
	to: number,
	excluded: ReadonlySet<number>
): number {
	let n = 0;
	for (let i = 0; i < applications.length; i++) {
		const a = applications[i];
		if (a.time < from || a.time >= to) continue;
		if (!RECORDED_ELEMENTS.has(a.element)) continue;
		if (excluded.has(i)) continue;
		n++;
	}
	return n;
}

/** The three effects the field provides, at a resolved ledger value. */
function fieldEffects(dmgBonus: number, durationS: number): { buffs: Effect[]; shred: Effect[] } {
	// ⚠️ `trigger` and `target` are required by `EffectBase` and are read by the
	// display formatters, so they are filled honestly: the field's effects are
	// team-wide and caused by a reaction. ⛔ Nothing DISPATCHES off these — the
	// windows are produced here, not by the trigger pipeline.
	const trigger = { type: 'onReaction', reaction: 'stellarConduct', source: 'team' } as const;
	const common = { trigger, duration: durationS, durationType: 'refresh' } as const;
	return {
		buffs: [
			{
				...common,
				type: 'buff',
				target: 'team',
				source: 'character',
				stat: 'cryoDmgBonus',
				value: dmgBonus,
				snapshottable: false
			},
			{
				...common,
				type: 'buff',
				target: 'team',
				source: 'character',
				stat: 'electroDmgBonus',
				value: dmgBonus,
				snapshottable: false
			}
		] as Effect[],
		shred: [
			{
				...common,
				type: 'resShred',
				target: 'enemy',
				element: 'physical',
				value: PHYSICAL_RES_SHRED
			}
		] as Effect[]
	};
}

export type FieldWindows = { gadgets: GadgetWindow[]; buffs: BuffWindow[] };

/**
 * Every Polestar Field this rotation raised, as one gadget window per presence
 * plus the grant cycles that tile it.
 *
 * ⚓ A GRANT RUNS ITS FULL 4s, past the field's end if it must, and is cut short
 * only by the first grant of a new field.
 *
 * `extraStacks` is what the party adds to every tally, the first one included
 * (`CharacterData.extraFieldStacks`).
 *
 * `nextBuffId` continues `deriveBuffWindows`' numbering: buff-window ids must be
 * unique across the whole parse because the row projections order rows by their
 * first window's id.
 */
export function deriveFieldWindows(input: {
	reactionEvents: readonly ReactionEvent[];
	applications: readonly AuraApplication[];
	extraStacks: number;
	nextBuffId: number;
}): FieldWindows {
	const conducts = input.reactionEvents.filter((e) => e.reaction === 'stellarConduct');
	if (conducts.length === 0) return { gadgets: [], buffs: [] };

	const gadgets: GadgetWindow[] = [];
	const buffs: BuffWindow[] = [];
	let nextId = input.nextBuffId;

	const presences = mergePresences(conducts, FIELD_LIFETIME_F);
	for (const [i, presence] of presences.entries()) {
		const replacedAt = presences[i + 1]?.start ?? Infinity;
		const excluded = creatingHitIndex(input.applications, presence.triggers[0]);
		gadgets.push({
			kind: 'gadget',
			gadget: 'prism',
			label: m.planner_starlight_prism(),
			start: presence.start,
			end: presence.end
		});

		for (let cycle = presence.start; cycle < presence.end; cycle += GRANT_CYCLE_F) {
			const end = Math.min(cycle + GRANT_CYCLE_F, replacedAt);
			// ⚓ THE COUNT DRIVING THIS WINDOW IS THE PREVIOUS WINDOW'S. "Every 4s
			// the count is reset, and buffs lasting 4s are granted" — the buffs
			// granted at a reset are paid for by the hits recorded before it. The
			// first cycle of a presence therefore has an empty ledger and draws the
			// 20% baseline, which is also what the field-creating hit's exclusion
			// implies.
			const stacks =
				input.extraStacks +
				(cycle === presence.start
					? 0
					: countRecorded(input.applications, cycle - GRANT_CYCLE_F, cycle, excluded));
			const { buffs: buffEffects, shred } = fieldEffects(
				polestarDmgBonus(stacks),
				(end - cycle) / 60
			);
			const base = {
				kind: 'buff' as const,
				characterId: presence.characterId,
				start: cycle,
				end,
				source: {
					type: 'field' as const,
					fieldId: 'polestar',
					fieldName: m.planner_polestar_field()
				}
			};
			buffs.push({ ...base, id: nextId++, effects: buffEffects, fieldStacks: stacks });
			// ⚠️ THE SHRED CARRIES NO LEDGER COUNT, AND THAT IS THE POINT. −40%
			// Physical RES is stated flat — it does not move with the recorded hits
			// — so a "recorded hits: 5" line on its tooltip would invite exactly the
			// wrong inference. Leaving it off also lets the refresh-merge do its job:
			// four abutting tiles with identical display and no count to disagree
			// about collapse into ONE bar spanning the field, which is the true
			// shape of a debuff that never changes while the field stands.
			buffs.push({ ...base, id: nextId++, effects: shred, debuff: true });
		}
	}

	return { gadgets, buffs };
}
