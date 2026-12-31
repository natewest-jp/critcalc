<!-- THE DRAWER: a tool's side column at the widths that have no room for one,
	 portalled to <body> as a right-anchored panel over a scrim, with ✕, Escape,
	 and the scrim to close it. The planner's aside (`ToolColumns.svelte`) and
	 the Tracker's Radiance counter wear it. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import { closeOnLeave } from '$lib/closeOnLeave';
	import { portal } from '$lib/actions/portal';
	import Mark from '$lib/components/Mark.svelte';
	import { T_QUICK, motion, introLive, outroInert } from '$lib/motion';

	let {
		open,
		title,
		width = '262px',
		bare = false,
		head,
		onClose,
		children
	}: {
		open: boolean;
		title: string;
		/** The column's width; the drawer adds a comfortable inset. */
		width?: string;
		/** The occupant paints its own ground (ToolColumns' `asideBare`). */
		bare?: boolean;
		/** In place of the title, where the occupant's tabs head it. */
		head?: Snippet;
		onClose?: () => void;
		children: Snippet;
	} = $props();

	// ⚠️ Leaving the tool does not destroy its page (see closeOnLeave), and the
	// drawer's scrim sat over the incoming tool eating clicks.
	closeOnLeave(
		() => open,
		() => onClose?.()
	);
</script>

<svelte:window
	onkeydown={(e) => {
		if (open && e.key === 'Escape') onClose?.();
	}}
/>

{#if open}
	<!-- Portalled: the tool page layers carry transforms across every tool→tool
	     navigation and would otherwise become this panel's containing block
	     (BandMenu's reason, verbatim). The context class is re-declared for the
	     same reason — appending to <body> severs the .ctx-* ancestry. The SURFACE
	     band (--t-quick): a scrim plus a panel is a region arriving, and size sets
	     the clock; outroInert keeps the dismissed scrim from eating the click that
	     lands in its fade. -->
	<div
		class="tc-sheet-backdrop"
		use:portal
		transition:fade={{ duration: motion(T_QUICK) }}
		onintrostart={introLive}
		onoutrostart={outroInert}
		onclick={() => onClose?.()}
		aria-hidden="true"
	></div>
	<div
		class="tc-sheet ctx-dark"
		style:--sheet-w={width}
		use:portal
		transition:fade={{ duration: motion(T_QUICK) }}
		onintrostart={introLive}
		onoutrostart={outroInert}
		role="dialog"
		aria-modal="true"
		aria-label={title}
	>
		<header class="tc-sheet-head">
			{#if head}{@render head()}{:else}<h2 class="tc-sheet-title">{title}</h2>{/if}
			<!-- The inspector modal's ✕ (Nate 2026-10-23). -->
			<button class="btn btn--icon" onclick={() => onClose?.()} aria-label={m.errors_close()}
				><Mark name="close" size={16} /></button
			>
		</header>
		<div class="tc-sheet-body" class:tc-sheet-body--bare={bare}>
			{@render children()}
		</div>
	</div>
{/if}

<style>
	/* ChromeOverlay's scrim and modal role (--surface, a full border, the modal
	   shadow), anchored to the RIGHT edge rather than centred: the column it
	   replaces stood at the tool's right, so the drawer comes from where the
	   reader's eye already expects the aside. Its width is the column's plus a
	   comfortable inset, capped at the viewport. z-index sits with the meta
	   overlays (50) — above the chrome (10) and the bench (3), below the band
	   menus (90) and the card popovers (949), which can open on top of it. */
	.tc-sheet-backdrop {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: rgba(3, 6, 14, 0.45);
	}
	.tc-sheet {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 51;
		width: min(calc(var(--sheet-w) + 2rem), 100%);
		display: flex;
		flex-direction: column;
		background: var(--surface);
		border-left: 1px solid var(--border);
		box-shadow: 0 18px 60px rgba(0, 0, 0, 0.55);
	}
	.tc-sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.9rem 1rem 0.5rem;
		flex: none;
	}
	.tc-sheet-title {
		margin: 0;
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
	}
	/* The occupant's box: the same flex column the aside box gives it, so a
	   scroller sized against the column is sized against the drawer. */
	.tc-sheet-body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		padding: 0 1rem 1rem;
		overflow: hidden;
	}
	.tc-sheet-body--bare {
		overflow: visible;
	}
</style>
