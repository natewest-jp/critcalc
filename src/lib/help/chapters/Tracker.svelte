<!-- Help chapter — see $lib/help/areas.ts. Every <h2> carries an id; the area
	 shell reads them for the sidebar’s table of contents.

	 The Tracker (docs/design/wish-history-plan.md §7), in the order of its tabs
	 after the way in. A section's heading is the tab's own label. The ⋯ menu's
	 How it works opens the section of the tab you're on, by these ids; Odds
	 keeps `wish-odds`, its id from the Visualizers chapter. -->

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
{#snippet video(t: string)}<a
		href="https://www.youtube.com/watch?v=hIFkBA7XHYw"
		target="_blank"
		rel="noopener noreferrer">{t}</a
	>{/snippet}
{#snippet p(parts: MessagePart[])}<Msg
		{parts}
		tags={{ strong, ref, gganalysis, video }}
	/>{/snippet}

<h1>{m.help_tracker()}</h1>

<p class="flavor">{m.help_tracker_a_watcher_s_record_of_falling_stars()}</p>

<p class="lede">{m.help_tracker_lede()}</p>

<section>
	<h2 id="wish-history">{m.help_tracker_adding_your_wish_history()}</h2>
	<p>{@render p(m.help_tracker_in_paimon_moe_open_the_wish_counter_s.parts())}</p>
	<p>{m.help_tracker_add_a_newer_export_whenever_you_like()}</p>
	<p>{@render p(m.help_tracker_each_profile_has_its_own_wish_history.parts())}</p>
	<p>{m.help_tracker_pity_is_counted_from_the_wishes_in()}</p>
</section>

<section>
	<h2 id="overview">{m.tr_view_overview()}</h2>
	<HelpFigure shot="tracker-overview" alt={m.help_tracker_alt_overview()}>
		<p>{m.help_tracker_the_top_of_the_overview_shows_your()}</p>
		<p>{m.help_tracker_the_three_luck_figures_are_your()}</p>
	</HelpFigure>
	<p>{m.help_tracker_click_a_chart_to_open_its_full_view()}</p>
</section>

<section>
	<h2 id="wish-odds">{m.tr_view_odds()}</h2>
	<HelpFigure shot="vz-wish" alt={m.help_vz_wish_odds_for_c1_of_a_featured_5_from_30()}>
		<p>{@render p(m.help_vz_how_many_pulls_a_goal_takes_from_where.parts())}</p>
		<p>{@render p(m.help_vz_you_win_a_50_50_about_55_of_the_time.parts())}</p>
	</HelpFigure>
	<p>{@render p(m.help_tracker_with_a_wish_history_added_from_history.parts())}</p>
	<p>{m.help_vz_a_featured_4_comes_about_22_of_the_time()}</p>
	<p>{m.help_vz_on_the_weapon_banner_a_fate_point_charts()}</p>
	<p>{@render p(m.help_vz_the_pity_curves_are_the_game_s_published.parts())}</p>
</section>

<section>
	<h2 id="chases">{m.tr_view_chases()}</h2>
	<HelpFigure shot="tracker-chases" alt={m.help_tracker_alt_chases()}>
		<p>{m.help_tracker_a_chase_is_every_wish_from_one_featured()}</p>
		<p>{m.help_tracker_the_strips_under_the_columns_are_your()}</p>
	</HelpFigure>
	<p>{@render p(m.help_tracker_banner_switches_to_the_weapon_banner.parts())}</p>
	<p>{@render p(m.help_tracker_highlight_picks_out_one_character_5.parts())}</p>
</section>

<section>
	<h2 id="timeline">{m.tr_view_timeline()}</h2>
	<HelpFigure shot="tracker-timeline" alt={m.help_tracker_alt_timeline()}>
		<p>{m.help_tracker_the_timeline_shows_your_pity_over_time()}</p>
		<p>{m.help_tracker_zoom_with_the_buttons_by_pinching_on_a()}</p>
	</HelpFigure>
	<p>{@render p(m.help_tracker_a_ring_s_color_shows_how_each_5_went_as.parts())}</p>
</section>

<section>
	<h2 id="share-card">{m.tr_card()}</h2>
	<p>{@render p(m.help_tracker_share_card_on_the_overview_makes_an.parts())}</p>
	<p>{m.help_tracker_the_usual_suspects_are_counted_across()}</p>
</section>
