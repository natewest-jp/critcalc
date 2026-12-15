<!-- The Intertwined Fate's gradient, for a chart's <defs>: pink at the top
	 left, lilac across, sky blue at the bottom right, as the item's ring is
	 (app.css § FATE). A likely Radiance's ring paints with it. -->
<script lang="ts">
	let { id }: { id: string } = $props();
</script>

<linearGradient {id} x1="0" y1="0" x2="1" y2="1">
	<stop offset="0" stop-color="var(--wish-radiance-from)" />
	<stop offset="0.5" stop-color="var(--wish-radiance-mid)" />
	<stop offset="1" stop-color="var(--wish-radiance-to)" />
</linearGradient>
