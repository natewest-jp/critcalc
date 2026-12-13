<!-- Help chapter — see $lib/help/areas.ts. Every <h2> carries an id; the area
	 shell reads them for the sidebar’s table of contents.

	 The wish tool (docs/design/wish-history-plan.md §7). Its Wish odds section
	 moved here from the Visualizers chapter unchanged, messages and all
	 (`help_vz_wish_*`), and keeps its id, `wish-odds`. -->

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { MessagePart } from '$lib/paraglide/runtime';
	import HelpFigure from '$lib/components/HelpFigure.svelte';
	import HelpRef from '$lib/components/HelpRef.svelte';
	import Msg from '$lib/components/Msg.svelte';
</script>

{#snippet strong(t: string)}<strong>{t}</strong>{/snippet}
{#snippet ref(t: string)}<HelpRef n={Number(t)} />{/snippet}
{#snippet gganalysis(t: string)}<a
		href="https://github.com/OneBST/GGanalysis"
		target="_blank"
		rel="noopener noreferrer">{t}</a
	>{/snippet}
{#snippet p(parts: MessagePart[])}<Msg {parts} tags={{ strong, ref, gganalysis }} />{/snippet}

<h1>{m.help_tracker()}</h1>

<section>
	<h2 id="wish-odds">{m.help_vz_wish_odds()}</h2>
	<HelpFigure shot="vz-wish" alt={m.help_vz_wish_odds_for_c1_of_a_featured_5_from_30()}>
		<p>{@render p(m.help_vz_how_many_pulls_a_goal_takes_from_where.parts())}</p>
		<p>{@render p(m.help_vz_you_win_a_50_50_about_55_of_the_time.parts())}</p>
	</HelpFigure>
	<p>{m.help_vz_a_featured_4_comes_about_22_of_the_time()}</p>
	<p>{m.help_vz_on_the_weapon_banner_a_fate_point_charts()}</p>
	<p>{@render p(m.help_vz_the_pity_curves_are_the_game_s_published.parts())}</p>
</section>
