<!--
  Says so when a character's data won't load, which otherwise shows as a name
  with no actions. Two conditions, one banner each (notices-design.md §3.3):
  a deploy replaced the file under this tab, so a reload is the only way to
  it, or the connection failed, which clears by itself once the file loads.
  Renders nothing; mounted once, in the scene layout.
-->
<script lang="ts">
	import { failedCharacters, retryUnreachable, type LoadFailure } from '$lib/data/characterData';
	import { characterName } from '$lib/i18n/gameNames';
	import { htmlLang } from '$lib/i18n/locale';
	import { notices, type Banner } from '$lib/notices.svelte';
	import { m } from '$lib/paraglide/messages';

	/** The names of those that failed this way, as a sentence lists them. */
	const namesOf = (why: LoadFailure): string =>
		new Intl.ListFormat(htmlLang(), { type: 'conjunction' }).format(
			failedCharacters()
				.filter((f) => f.why === why)
				.map((f) => characterName(f.id))
		);

	/** Reload with the last edits saved: a reload can outrun the autosave. */
	function reload(): void {
		void import('$lib/storage/session.svelte')
			.then(({ storageSession }) => storageSession.flush())
			.catch(() => {})
			.finally(() => location.reload());
	}

	function show(key: string, names: string, banner: Omit<Banner, 'key' | 'kind'>): void {
		if (names) notices.banner({ key, kind: 'warning', dismissable: true, ...banner });
		else notices.clearBanner(key);
	}

	$effect(() => {
		const names = namesOf('updated');
		show('characters-updated', names, {
			lead: m.notices_critcalc_has_been_updated(),
			body: m.notices_reload_the_page_to_load({ names }),
			actions: [{ label: m.notices_reload(), run: reload }]
		});
	});
	$effect(() => {
		const names = namesOf('unreachable');
		show('characters-unreachable', names, {
			lead: m.notices_names_couldn_t_be_loaded({ names }),
			body: m.notices_check_your_connection_and_try_again()
		});
	});
</script>

<svelte:window ononline={() => void retryUnreachable()} />
