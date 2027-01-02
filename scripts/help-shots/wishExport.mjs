/**
 * The invented wish history Help's Tracker shots show: a workbook laid out as
 * a Paimon.moe export, built here so no player's history is ever in the repo.
 * Every 5★ is written out below, on a banner that featured it; the wishes
 * between them are filler, the same on every run.
 */
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const PHASES = JSON.parse(
	readFileSync(new URL('../../src/lib/data/banners/banners.json', import.meta.url), 'utf8')
);
const LIST = Array.isArray(PHASES) ? PHASES : PHASES.banners;

/**
 * 🎛️ The 5★s, oldest first: the day of the wish, its pity, and its name. On
 * the character banner they run through a loss and its guarantee, two wins,
 * and a full counter's likely Radiance, and end on 41 pity with a 50/50 next.
 */
const FIVES = {
	character: [
		['2026-01-15', 76, 'Columbina'],
		['2026-02-05', 74, 'Keqing'],
		['2026-02-27', 79, 'Varka'],
		['2026-03-19', 22, 'Diluc'],
		['2026-04-10', 77, 'Linnea'],
		['2026-05-01', 75, 'Mona'],
		['2026-05-22', 78, 'Nicole'],
		['2026-06-11', 73, 'Lohen'],
		['2026-07-03', 46, 'Sandrone'],
		['2026-08-14', 80, 'Jean'],
		['2026-09-03', 75, 'Flins'],
		['2026-09-25', 77, 'Vodyanitsa'],
		['2026-10-15', 31, 'Skirk'],
		['2026-11-06', 75, 'Furina'],
		['2026-11-26', 41, null]
	],
	weapon: [
		['2026-02-27', 64, 'Gest of the Mighty Wolf'],
		['2026-09-25', 28, null]
	],
	standard: [
		['2026-03-01', 72, 'Tighnari'],
		['2026-10-20', 55, null]
	]
};
const SHEETS = { character: 'Character Event', weapon: 'Weapon Event', standard: 'Standard' };
const THREES = ['Debate Club', 'Cool Steel', 'Slingshot', 'Magic Guide', 'Black Tassel'];
const PLAIN_FOURS = ['Favonius Sword', 'The Bell', 'Rust'];

/** A 5★ weapon's name, by what the export calls its type. */
const isWeapon = (banner, name) => banner === 'weapon' || PLAIN_FOURS.includes(name);

function rowsOf(banner) {
	const rows = [['Type', 'Name', 'Time', '⭐', 'Pity']];
	let sinceFour = 0;
	let k = 0;
	for (const [day, pity, name] of FIVES[banner]) {
		const phase = LIST.find(
			(p) => p.kind === banner && p.start.slice(0, 10) < day && day <= p.end.slice(0, 10)
		);
		const fours = phase?.four ?? ['Beidou', 'Fischl', 'Rust'];
		for (let n = 1; n <= pity; n++, k++) {
			const last = n === pity && name;
			// A ten-pull lands in one second, and the tens come a minute apart.
			const at = `${day} 20:${String(Math.floor((n - 1) / 10)).padStart(2, '0')}:00`;
			const four = !last && ++sinceFour >= 7 + (k % 4);
			if (four) sinceFour = 0;
			const what = last
				? name
				: four
					? k % 3
						? fours[k % fours.length]
						: PLAIN_FOURS[k % PLAIN_FOURS.length]
					: THREES[k % THREES.length];
			const character = last ? banner !== 'weapon' : four && !isWeapon(banner, what);
			rows.push([
				character ? 'Character' : 'Weapon',
				what,
				at,
				last ? '5' : four ? '4' : '3',
				String(n)
			]);
		}
	}
	return rows;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sheetXml = (rows) =>
	`<worksheet><sheetData>${rows
		.map(
			(row, r) =>
				`<row r="${r + 1}">${row
					.map(
						(cell, c) =>
							`<c r="${String.fromCharCode(65 + c)}${r + 1}" t="inlineStr"><is><t>${esc(cell)}</t></is></c>`
					)
					.join('')}</row>`
		)
		.join('')}</sheetData></worksheet>`;

/**
 * A ZIP of the given parts, deflated as a spreadsheet's are, so the browser's
 * own inflate reads them. The Tracker's reader doesn't check CRCs.
 */
function zip(parts) {
	const locals = [];
	const centrals = [];
	let offset = 0;
	for (const [name, text] of Object.entries(parts)) {
		const path = Buffer.from(name);
		const raw = Buffer.from(text);
		const data = deflateRawSync(raw);
		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(8, 8);
		local.writeUInt32LE(data.length, 18);
		local.writeUInt32LE(raw.length, 22);
		local.writeUInt16LE(path.length, 26);
		const central = Buffer.alloc(46);
		central.writeUInt32LE(0x02014b50, 0);
		central.writeUInt16LE(8, 10);
		central.writeUInt32LE(data.length, 20);
		central.writeUInt32LE(raw.length, 24);
		central.writeUInt16LE(path.length, 28);
		central.writeUInt32LE(offset, 42);
		locals.push(local, path, data);
		centrals.push(central, path);
		offset += 30 + path.length + data.length;
	}
	const dir = Buffer.concat(centrals);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(centrals.length / 2, 8);
	end.writeUInt16LE(centrals.length / 2, 10);
	end.writeUInt32LE(dir.length, 12);
	end.writeUInt32LE(offset, 16);
	return Buffer.concat([...locals, dir, end]);
}

/**
 * A Paimon.moe export holding the given banner sheets (title → rows, header
 * first), as Playwright's `setInputFiles` takes a file.
 * @param {string} name
 * @param {Record<string, string[][]>} banners
 */
export function exportFile(name, banners) {
	/** @type {Record<string, string[][]>} */
	const sheets = {
		Information: [['Paimon.moe Wish History Export'], ['Version', '4']],
		...banners
	};
	const names = Object.keys(sheets);
	return {
		name,
		mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		buffer: zip({
			'xl/workbook.xml': `<workbook><sheets>${names
				.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
				.join('')}</sheets></workbook>`,
			'xl/_rels/workbook.xml.rels': `<Relationships>${names
				.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`)
				.join('')}</Relationships>`,
			...Object.fromEntries(
				names.map((n, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheets[n])])
			)
		})
	};
}

/** The history Help's shots show, as an export. */
export const inventedExport = () =>
	exportFile(
		'invented-history.xlsx',
		Object.fromEntries(Object.entries(SHEETS).map(([b, title]) => [title, rowsOf(b)]))
	);
