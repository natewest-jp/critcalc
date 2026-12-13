<script lang="ts">
	import HelpAreaShell from '$lib/components/HelpAreaShell.svelte';
	import { HELP_AREA } from '$lib/help/areas';
	import Chapter from '$lib/help/chapters/Wishes.svelte';
</script>

<HelpAreaShell area={HELP_AREA} chapter="wishes" chapterComponent={Chapter} />
