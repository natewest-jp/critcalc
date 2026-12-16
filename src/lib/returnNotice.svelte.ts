/**
 * The returning-visitor dialog: shown ONCE to a browser that used the site
 * before the current announcement (`returnNoticeDue`, `storage/db.ts`). Kept free of storage
 * imports, like `moveRequest.svelte.ts`: the scene layout raises it and hosts
 * the dialog, and the storage session only asks to wait for it.
 *
 * ⚓ It HOLDS the other first-visit notices (the migration toast, the links
 * dialog) until it is answered: the browser sweep saw two notices at once on
 * a shared link, and a notice never replaces another (notices design).
 */

export const returnNotice = $state<{ open: boolean }>({ open: false });

/** Resolved when the dialog is answered. Created by whichever side asks
 *  first, since the session can read the store's flag before the layout
 *  has raised the dialog. */
let gate: { promise: Promise<void>; release: () => void } | null = null;
let onGone: (() => void) | undefined;
/** Answered in this page: a flag the session read before the answer must
 *  not open a gate nothing will release. */
let answered = false;

function ensureGate(): Promise<void> {
	if (!gate) {
		let release!: () => void;
		const promise = new Promise<void>((r) => (release = r));
		gate = { promise, release };
	}
	return gate.promise;
}

/** Show the dialog. `gone` runs once it is answered (clearing the stored
 *  flag; the dev trigger passes none, so it shows on every load). */
export function raiseReturnNotice(gone?: () => void): void {
	if (returnNotice.open) return;
	ensureGate();
	onGone = gone;
	returnNotice.open = true;
}

/** The dialog was answered: clear the flag and let the held notices through. */
export function dismissReturnNotice(): void {
	if (!returnNotice.open) return;
	answered = true;
	returnNotice.open = false;
	const gone = onGone;
	onGone = undefined;
	gate?.release();
	gate = null;
	gone?.();
}

/** Whether a notice raised now must wait: the store says the dialog is due
 *  (`pending`), or it is on screen. */
export function returnNoticeHolds(pending: boolean): boolean {
	if (answered) return false;
	return pending || returnNotice.open || gate !== null;
}

/** Resolves once the dialog has been answered (at once if it is not due). */
export function afterReturnNotice(pending: boolean): Promise<void> {
	return returnNoticeHolds(pending) ? ensureGate() : Promise.resolve();
}
