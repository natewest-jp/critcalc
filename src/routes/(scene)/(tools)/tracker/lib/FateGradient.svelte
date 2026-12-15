<!-- The Intertwined Fate's gradient, for a chart's <defs>: pink at the top
	 left, lilac across, sky blue at the bottom right, as the item's ring is
	 (app.css § FATE). A likely Radiance's ring paints with it. It runs across
	 the shape it fills, or left to right across each of `spans` (in the chart's
	 own px, over its `width`), for one shape with several spikes. -->
<script lang="ts">
	let {
		id,
		spans,
		width = 1
	}: { id: string; spans?: [number, number][]; width?: number } = $props();
</script>

{#if spans}
	<linearGradient {id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
		{#each spans as [a, b], k (k)}
			<stop offset={a / width} stop-color="var(--wish-radiance-from)" />
			<stop offset={(a + b) / 2 / width} stop-color="var(--wish-radiance-mid)" />
			<stop offset={b / width} stop-color="var(--wish-radiance-to)" />
		{/each}
	</linearGradient>
{:else}
	<linearGradient {id} x1="0" y1="0" x2="1" y2="1">
		<stop offset="0" stop-color="var(--wish-radiance-from)" />
		<stop offset="0.5" stop-color="var(--wish-radiance-mid)" />
		<stop offset="1" stop-color="var(--wish-radiance-to)" />
	</linearGradient>
{/if}
