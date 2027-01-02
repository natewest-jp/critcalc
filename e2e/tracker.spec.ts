import { test, expect, openTool } from './fixtures/critcalc';
import type { Page } from '@playwright/test';
import { exportFile } from '../scripts/help-shots/wishExport.mjs';

/**
 * THE TRACKER'S SAVED WISH HISTORY, through the browser's own unzipping and
 * database. Vitest holds each part (`xlsx.test.ts`, `paimonLog.test.ts`,
 * `wishLog.test.ts`, `session.test.ts`) on Node's inflate and a fake
 * IndexedDB; this holds that the file, the page, the save and the reload work
 * together, in Safari's engine too.
 *
 * Every wish here is made up. Never use a player's export.
 */

const HEAD = ['Type', 'Name', 'Time', '⭐', 'Pity'];
const CHARACTER = [
	['Weapon', 'Cool Steel', '2026-01-10 20:00:00', '3', '1'],
	['Character', 'Fischl', '2026-01-11 20:00:00', '4', '2'],
	['Weapon', 'Slingshot', '2026-01-12 20:00:00', '3', '3'],
	['Character', 'Keqing', '2026-01-13 20:00:00', '5', '4'],
	// Two in one second, as a ten-pull's are.
	['Weapon', 'Debate Club', '2026-02-01 20:00:00', '3', '1'],
	['Weapon', 'Debate Club', '2026-02-01 20:00:00', '3', '2'],
	['Character', 'Beidou', '2026-02-20 20:00:00', '4', '3'],
	['Weapon', 'Magic Guide', '2026-02-21 20:00:00', '3', '4']
];
const WEAPON = [['Weapon', 'Rust', '2026-01-15 20:00:00', '4', '1']];

/** The first six character wishes and the weapon banner's one: 7. */
const EARLIER = exportFile('earlier.xlsx', {
	'Character Event': [HEAD, ...CHARACTER.slice(0, 6)],
	'Weapon Event': [HEAD, ...WEAPON]
});
/** The game has dropped the oldest four; two are shared, and two are new. */
const LATER = exportFile('later.xlsx', { 'Character Event': [HEAD, ...CHARACTER.slice(4)] });

/** The Overview's count of wishes, every banner. */
const total = (page: Page) => page.locator('.ov-wish .ov-fig');

async function addExport(page: Page, button: string, file: typeof EARLIER) {
	const chooser = page.waitForEvent('filechooser');
	await page.getByRole('button', { name: button }).click();
	await (await chooser).setFiles(file);
}

test('an imported wish history survives a reload, and a later export adds to it', async ({
	page
}) => {
	await openTool(page, '/tracker');
	await addExport(page, 'Read a Paimon.moe export', EARLIER);
	await expect(total(page), 'the first export').toHaveText('7');

	await page.reload();
	await expect(total(page), 'saved').toHaveText('7');

	await addExport(page, 'Add an export', LATER);
	await expect(total(page), 'only the new wishes are added').toHaveText('9');

	await page.reload();
	await expect(total(page), 'both exports saved').toHaveText('9');
});
