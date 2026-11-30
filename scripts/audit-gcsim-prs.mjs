/**
 * scripts/audit-gcsim-prs.mjs
 *
 * Lists the open gcsim pull requests that could give us frames early. gcsim's
 * main branch is only half the source: a contributor often posts a whole
 * character as a PR weeks before it merges, and most kits need only its frames.
 * Read-only: it prints review candidates and writes nothing. The daily check-in
 * runs it every day, whether or not gcsim's main moved.
 *
 *   node scripts/audit-gcsim-prs.mjs
 *
 * It looks at two groups of characters:
 *   no source   gcsim's main has nothing for them (the "No gcsim source" line
 *               of docs/curation/gcsim-frames-diff.md, written by
 *               audit-gcsim-frames.mjs from the checked-out clone)
 *   from a PR   `meta.framesSource: "gcsim-pr"`: our frames came from a PR,
 *               so they go stale when it moves, closes, or merges
 *
 * For each, the open PRs that name it in the title or add its
 * `internal/characters/<key>/` directory, with each PR's head, compared
 * against `gcsim.prs` in docs/checkin/state.json (what the last check-in saw):
 *   new      a PR the check-in hasn't seen
 *   moved    its head changed since the check-in saw it
 *
 * And the tags that no longer match the source:
 *   a `gcsim-pr` character now on gcsim's main (re-run the writers against
 *   main, then retag it `gcsim`), and a `gcsim` character with no source on
 *   main (its frames came from somewhere else; find out where and retag).
 *
 * The last line is the `gcsim.prs` object to store in the state file.
 * One `gh pr list` request (needs `gh` signed in).
 */

import { execFileSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { gcsimKeyFor } from './lib/gcsim-map.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHAR_DIR = join(ROOT, 'src/lib/data/characters');

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const diff = await readFile(join(ROOT, 'docs/curation/gcsim-frames-diff.md'), 'utf8');
const noSourceLine = diff.match(/No gcsim source[^\n]*\n\n> ([^\n]+)/);
if (!noSourceLine) throw new Error('gcsim-frames-diff.md has no "No gcsim source" line');
const noSource = new Set(noSourceLine[1].split(', ').filter((id) => id !== 'blank'));

const chars = new Map();
for (const file of (await readdir(CHAR_DIR)).filter((f) => f.endsWith('.json'))) {
	const c = await readJson(join(CHAR_DIR, file));
	if (c.id !== 'blank') chars.set(c.id, c);
}

const seen = (await readJson(join(ROOT, 'docs/checkin/state.json'))).gcsim?.prs ?? {};

const prs = JSON.parse(
	execFileSync(
		'gh',
		[
			'pr',
			'list',
			'--repo',
			'genshinsim/gcsim',
			'--state',
			'open',
			'--limit',
			'300',
			'--json',
			'number,title,headRefOid,updatedAt,isDraft,files'
		],
		{ encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
	)
);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The PRs that name this character in the title or add its directory. A big
 *  PR's file list can come back truncated, which is why the title counts too. */
function prsFor(id, c) {
	const names = new Set([id.split('_').pop(), ...(c.name ?? '').split(/\s+/)]);
	const words = [...names].filter((w) => w.length > 2).map(escape);
	const title = new RegExp(`\\b(${words.join('|')})\\b`, 'i');
	const dirs = [gcsimKeyFor(id), id.split('_').pop()].map((k) => `internal/characters/${k}/`);
	return prs.filter(
		(p) => title.test(p.title) || p.files.some((f) => dirs.some((d) => f.path.startsWith(d)))
	);
}

const store = {};
const lines = [];
const tagIssues = [];
const watched = [...chars.values()]
	.filter((c) => noSource.has(c.id) || c.meta?.framesSource === 'gcsim-pr')
	.sort((a, b) => a.id.localeCompare(b.id));

for (const c of watched) {
	const tag = c.meta?.framesSource ?? 'default';
	const onMain = !noSource.has(c.id);
	if (tag === 'gcsim-pr' && onMain)
		tagIssues.push(`${c.id}: tagged gcsim-pr, now on gcsim main (re-run the writers, retag)`);
	if (tag === 'gcsim' && !onMain)
		tagIssues.push(`${c.id}: tagged gcsim, but gcsim main has no source`);
	if (onMain) continue;

	const found = prsFor(c.id, c);
	const label = `${c.id} (${tag})`.padEnd(26);
	if (!found.length) {
		lines.push(`${label} —`);
		continue;
	}
	const parts = found.map((p) => {
		const key = `#${p.number}@${p.headRefOid.slice(0, 9)}`;
		const before = (seen[c.id] ?? []).find((s) => s.startsWith(`#${p.number}@`));
		const status = !before ? 'new' : before === key ? 'seen' : `moved from ${before.split('@')[1]}`;
		const frames = p.files.some((f) => f.path.endsWith('/attack.go')) ? ', attack.go' : '';
		const draft = p.isDraft ? ', draft' : '';
		return `${key} ${p.updatedAt.slice(0, 10)} "${p.title}" [${status}${frames}${draft}]`;
	});
	store[c.id] = found.map((p) => `#${p.number}@${p.headRefOid.slice(0, 9)}`);
	lines.push(`${label} ${parts.join(' · ')}`);
}

console.log(
	`[audit-gcsim-prs] ${prs.length} open gcsim PRs · ${watched.length} characters watched\n`
);
for (const l of lines) console.log(l);
if (tagIssues.length) {
	console.log('\ntags that no longer match the source');
	for (const t of tagIssues) console.log(`  ${t}`);
}
console.log(`\nstate gcsim.prs: ${JSON.stringify(store)}`);
