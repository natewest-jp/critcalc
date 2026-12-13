// Reading a Paimon.moe export into a wish log (`$lib/storage/wishLog.ts`).

import {
	isLogTime,
	LOG_BANNERS,
	type LogBanner,
	type LogRow,
	type WishLog
} from '$lib/storage/wishLog';
import { readXlsx, XlsxError } from './xlsx';

// Matched against the exported file's own text (its title, sheet names and
// column headers), so these stay as the file writes them, in English.
export const PAIMON_TITLE = 'Paimon.moe Wish History Export';
const PAIMON_SHEETS: Record<LogBanner, string> = {
	character: 'Character Event',
	weapon: 'Weapon Event',
	chronicled: 'Chronicled Wish',
	standard: 'Standard',
	beginner: "Beginners' Wish"
};

/** Excel's day number (from 1899-12-30) as 'YYYY-MM-DD HH:mm:ss'. */
export function fromSerial(serial: number): string {
	const ms = Math.round((serial - 25569) * 86400) * 1000;
	return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

/** A banner sheet's wishes, oldest first; null when its header isn't Paimon.moe's. */
export function rowsOfSheet(sheet: string[][] | undefined): LogRow[] | null {
	if (!sheet) return null;
	const [head, ...rows] = sheet;
	const col = (h: string) => head?.indexOf(h) ?? -1;
	const typeAt = col('Type');
	const nameAt = col('Name');
	const timeAt = col('Time');
	const starAt = col('⭐');
	if (nameAt < 0 || timeAt < 0 || starAt < 0) return null;
	const out: LogRow[] = [];
	for (const r of rows) {
		const name = r[nameAt];
		const raw = r[timeAt] ?? '';
		const time = /^\d+(\.\d+)?$/.test(raw) ? fromSerial(Number(raw)) : raw;
		const star = Number(r[starAt]);
		if (!name || !isLogTime(time) || (star !== 3 && star !== 4 && star !== 5)) continue;
		out.push([time, name, star, typeAt >= 0 && r[typeAt] === 'Character' ? 1 : 0]);
	}
	return out;
}

export type LogError = 'not-a-workbook' | 'not-paimon' | 'no-wishes';

/** Every banner of a Paimon.moe "Wish History Export" (format 3 or 4). */
export function logFromPaimonSheets(sheets: Map<string, string[][]>): WishLog | LogError {
	const info = sheets.get('Information');
	if (!info?.some((r) => r[0] === PAIMON_TITLE)) return 'not-paimon';
	const banners: WishLog['banners'] = {};
	let any = false;
	for (const b of LOG_BANNERS) {
		const rows = rowsOfSheet(sheets.get(PAIMON_SHEETS[b]));
		if (b === 'character' && rows === null) return 'not-paimon';
		if (rows && rows.length > 0) {
			banners[b] = rows;
			any = true;
		}
	}
	return any ? { v: 1, banners } : 'no-wishes';
}

/** Read an exported file. Nothing leaves the device. */
export async function readPaimonLog(buffer: ArrayBuffer): Promise<WishLog | LogError> {
	try {
		return logFromPaimonSheets((await readXlsx(buffer)).sheets);
	} catch (e) {
		if (e instanceof XlsxError) return 'not-a-workbook';
		throw e;
	}
}
