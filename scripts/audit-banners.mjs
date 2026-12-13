#!/usr/bin/env node
/**
 * scripts/audit-banners.mjs
 *
 * Diff the banner archive (`src/lib/data/banners/banners.json`) against the
 * Genshin Impact Fandom wiki's banner pages, through the MediaWiki API (about
 * eight requests): the Wish/List page names every event wish, and each
 * banner's page holds its times and featured items. Prints what disagrees and
 * any banner the archive doesn't have yet. A review-candidate generator, like
 * every audit: it changes nothing. How a new patch's banners get in is
 * `src/lib/data/banners/README.md`; the daily check-in runs this.
 *
 *   node scripts/audit-banners.mjs
 *
 * Exit code 1 when anything disagrees, so a check can rely on it.
 */

import { readFileSync } from 'node:fs';

const API = 'https://genshin-impact.fandom.com/api.php';
const UA = 'critcalc-banner-audit/1.0 (+https://critcalc.app)';
const ARCHIVE = new URL('../src/lib/data/banners/banners.json', import.meta.url);

/** The wiki's wish types, as the archive's kinds. Paimon.moe's exports put a
 *  Lightrace Wish with the Chronicled Wishes, and so does the archive. */
const KIND = {
	'Character Event': 'character',
	'Weapon Event': 'weapon',
	Chronicled: 'chronicled',
	Lightrace: 'chronicled'
};

async function api(params) {
	const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
	const res = await fetch(url, { headers: { 'User-Agent': UA } });
	if (!res.ok) throw new Error(`${res.status} from the wiki for ${params.page ?? params.titles}`);
	return res.json();
}

const decode = (s) =>
	s
		.replace(/&#39;/g, "'")
		.replace(/&quot;/g, '"')
		.replace(/&amp;/g, '&')
		.replace(/&#95;/g, '_')
		.replace(/&#8212;/g, '—');

/** "Version 7.2: …" or "Version Luna III: …" → "7.2" / "6.2": the wiki writes
 *  the 6.x versions as Luna I, Luna II and on, and the archive keeps numbers. */
function wikiVersion(heading) {
	const v = heading.match(/^Version (.*?):/)?.[1] ?? '';
	const luna = v.match(/^Luna ([IVX]+)$/);
	if (!luna) return v;
	const n = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'].indexOf(luna[1]);
	return `6.${n}`;
}

/** Every banner page Wish/List names, with the version heading it sits under. */
async function listPages() {
	const html = (await api({ action: 'parse', page: 'Wish/List', prop: 'text' })).parse.text;
	const pages = [];
	let version = '';
	const row =
		/<th colspan="2" id="[^"]*">(.*?)<\/th>|<td><a href="\/wiki\/[A-Za-z_]+" title="[^"]*">[^<]*(?:<br \/>[^<]*)?<\/a><\/td><td>(.*?)<\/td><\/tr>/gs;
	for (const m of html.matchAll(row)) {
		if (m[1]) {
			version = wikiVersion(decode(m[1].replace(/<[^>]+>/g, '')));
			continue;
		}
		for (const t of m[2].matchAll(/<br \/><a href="[^"]*" title="([^"]*)">/g)) {
			pages.push({ page: decode(t[1]), version });
		}
	}
	return pages;
}

const field = (text, key) =>
	text.match(new RegExp(`^\\|\\s*${key}\\s*=\\s*(.*?)\\s*$`, 'm'))?.[1] ?? null;

/** A banner page's infobox and featured pool. */
function readPage(text) {
	const pool = text.match(/\{\{Wish Pool([\s\S]*?)\n\}\}/)?.[1] ?? '';
	const five = [];
	const four = [];
	for (const [, key, value] of pool.matchAll(/\|\s*(\w+_F)\s*=\s*([^|}]*)/g)) {
		const items = value
			.replace(/\n/g, ' ')
			.split(';')
			.map((s) => s.trim())
			.filter(Boolean);
		(key.includes('_5_') ? five : four).push(...items);
	}
	return {
		type: field(text, 'type'),
		start: field(text, 'time_start'),
		end: field(text, 'time_end'),
		five,
		four
	};
}

async function readPages(titles) {
	const out = new Map();
	for (let i = 0; i < titles.length; i += 50) {
		const batch = titles.slice(i, i + 50);
		const d = await api({
			action: 'query',
			prop: 'revisions',
			rvprop: 'content',
			rvslots: 'main',
			titles: batch.join('|')
		});
		for (const p of d.query.pages) {
			out.set(p.title, p.revisions ? readPage(p.revisions[0].slots.main.content) : null);
		}
	}
	return out;
}

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const time = (t) => (t && t.length === 16 ? `${t}:00` : t);

const { banners } = JSON.parse(readFileSync(ARCHIVE, 'utf8'));
const listed = await listPages();
const pages = await readPages([...new Set(listed.map((p) => p.page))]);

// The wiki's banners, grouped as the archive groups them: one entry per kind
// and phase (both character banners of a phase together).
const wiki = new Map();
for (const { page, version } of listed) {
	const p = pages.get(page);
	if (!p || !KIND[p.type]) {
		console.log(`? ${page}: no banner infobox the audit can read`);
		continue;
	}
	const kind = KIND[p.type];
	const key = `${kind} ${p.start?.slice(0, 10)}`;
	const w = wiki.get(key) ?? { kind, version, names: [], starts: [], ends: [], five: [], four: [] };
	w.names.push(page.replace(/\/[^/]*$/, ''));
	w.starts.push(time(p.start));
	w.ends.push(time(p.end));
	for (const n of p.five) if (!w.five.includes(n)) w.five.push(n);
	for (const n of p.four) if (!w.four.includes(n)) w.four.push(n);
	wiki.set(key, w);
}

const findings = [];
const seen = new Set();
for (const b of banners) {
	const key = `${b.kind} ${b.start.slice(0, 10)}`;
	const w = wiki.get(key);
	if (!w) {
		findings.push(`${key}: not on the wiki's Wish/List`);
		continue;
	}
	seen.add(key);
	const say = (what, ours, theirs) =>
		findings.push(`${key}: ${what} ${JSON.stringify(ours)}, wiki ${JSON.stringify(theirs)}`);
	if (b.version !== w.version) say('version', b.version, w.version);
	if (!w.starts.includes(b.start)) say('start', b.start, w.starts);
	if (!w.ends.every((e) => e === b.end)) say('end', b.end, w.ends);
	if (b.kind !== 'weapon' && !sameSet(b.names, w.names)) say('names', b.names, w.names);
	// The wiki's Chronicled pages list their pool as prose, not a Wish Pool.
	if (b.kind !== 'chronicled') {
		if (!sameSet(b.five, w.five)) say('5★', b.five, w.five);
		if (!sameSet(b.four, w.four)) say('4★', b.four, w.four);
	}
}
for (const [key, w] of wiki) {
	if (!seen.has(key))
		findings.push(`${key}: on the wiki, not in the archive (${w.names.join(' / ')})`);
}

console.log(`Compared ${banners.length} archive banners with ${wiki.size} on the wiki.`);
for (const f of findings) console.log(`- ${f}`);
if (findings.length === 0) console.log('They agree.');
process.exitCode = findings.length ? 1 : 0;
