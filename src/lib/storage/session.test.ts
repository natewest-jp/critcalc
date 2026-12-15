/**
 * Two browser tabs on one store (redesign bug sweep 2026-10-23, §1): two
 * storage sessions, each its own module graph (`vi.resetModules`), over ONE
 * fake IndexedDB, one lock manager and Node's BroadcastChannel. Every case
 * here failed on the code before the storage-hardening round.
 */
import type { LogRow, WishLog } from './wishLog';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { get, getAll, getMeta, openDb, put, setMeta, tombstone } from './db';
import {
	THEORYCRAFT_ID,
	makeTheorycraft,
	type ProfileRecord,
	type RotationBody,
	type RotationDocument
} from './records';

function memoryStorage(): Storage {
	const m = new Map<string, string>();
	return {
		get length() {
			return m.size;
		},
		key: (i: number) => [...m.keys()][i] ?? null,
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, String(v)),
		removeItem: (k: string) => void m.delete(k),
		clear: () => m.clear()
	};
}

function fakeLocks(): LockManager {
	type Held = { abort: (e: Error) => void };
	const held = new Map<string, Held>();
	const queue = new Map<string, (() => void)[]>();
	const abortError = (msg: string) => Object.assign(new Error(msg), { name: 'AbortError' });
	const grant = (
		name: string,
		cb: (l: Lock | null) => unknown,
		res: (v: unknown) => void,
		rej: (e: unknown) => void
	) => {
		const entry: Held = { abort: rej };
		held.set(name, entry);
		Promise.resolve(cb({ name, mode: 'exclusive' } as Lock)).then(
			(v) => {
				if (held.get(name) === entry) {
					held.delete(name);
					queue.get(name)?.shift()?.();
				}
				res(v);
			},
			(e) => rej(e)
		);
	};
	return {
		request(
			name: string,
			a: LockOptions | ((l: Lock | null) => unknown),
			b?: (l: Lock | null) => unknown
		) {
			const options = typeof a === 'function' ? {} : a;
			const cb = (typeof a === 'function' ? a : b)!;
			return new Promise((res, rej) => {
				const cur = held.get(name);
				if (cur && options.ifAvailable) return res(cb(null));
				if (cur && options.steal) {
					cur.abort(abortError('stolen'));
					return grant(name, cb, res, rej);
				}
				if (!cur) return grant(name, cb, res, rej);
				const turn = () => grant(name, cb, res, rej);
				const q = queue.get(name) ?? [];
				q.push(turn);
				queue.set(name, q);
				options.signal?.addEventListener('abort', () => {
					const i = q.indexOf(turn);
					if (i < 0) return;
					q.splice(i, 1);
					rej(abortError('aborted'));
				});
			});
		},
		async query() {
			return { held: [...held.keys()].map((name) => ({ name })), pending: [] };
		}
	} as unknown as LockManager;
}

const T = Date.now() - 10_000;
let factory: IDBFactory;
let listeners: { type: string; fn: (e: unknown) => void }[];
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function stubBrowser(locks: LockManager | undefined) {
	vi.stubGlobal('indexedDB', factory);
	vi.stubGlobal('navigator', { locks });
	vi.stubGlobal('addEventListener', (type: string, fn: (e: unknown) => void) =>
		listeners.push({ type, fn })
	);
	vi.stubGlobal('document', {
		addEventListener: () => {},
		querySelector: () => null,
		visibilityState: 'visible'
	});
	const url = new URL('http://localhost/planner?next');
	vi.stubGlobal('location', {
		reload: vi.fn(),
		href: url.href,
		pathname: url.pathname,
		search: url.search,
		origin: url.origin,
		host: url.host,
		protocol: url.protocol,
		hash: ''
	});
}

async function seed() {
	const db = await openDb(factory);
	await put(db, 'profiles', makeTheorycraft(T, 'aether'));
	const p: ProfileRecord = {
		id: 'p1',
		updatedAt: T,
		kind: 'real',
		name: 'Main',
		color: 'anemo',
		twin: 'aether',
		roster: { constellations: { bennett: 6 }, ownership: { bennett: 'owned' }, loadout: {} },
		current: { planner: 'd1' },
		createdAt: T
	};
	await put(db, 'profiles', p);
	const d: RotationDocument = {
		id: 'd1',
		updatedAt: T,
		profileId: 'p1',
		type: 'rotation',
		name: null,
		createdAt: T,
		body: {
			notation: 'Bennett E Q',
			slots: ['bennett', null, null, null],
			placed: [true, false, false, false]
		}
	};
	await put(db, 'documents', d);
	await put(db, 'documents', {
		...d,
		id: 'd2',
		body: { ...d.body, notation: 'Bennett Q' },
		updatedAt: T - 5
	});
	await setMeta(db, { migratedAt: T, activeProfileId: 'p1', guestsMadeAt: T });
	return db;
}

async function tab() {
	vi.resetModules();
	vi.doMock('$app/environment', () => ({
		browser: true,
		dev: false,
		building: false,
		version: 't'
	}));
	const from = listeners.length;
	const { storageSession: s } = await import('./session.svelte');
	const { rotationTabs: rt } = await import('$lib/rotationTabs.svelte');
	const stores = await import('$lib/stores');
	await s.start();
	const mine = listeners.slice(from);
	const fire = (type: string, e: unknown = {}) =>
		mine.filter((l) => l.type === type).forEach((l) => l.fn(e));
	const edit = async (text: string) => {
		rt.notation = text;
		rt.persist();
	};
	return { s, rt, stores, fire, edit };
}

let db: IDBDatabase;
/** A stored rotation's notation. */
const notationOf = async (id: string) =>
	((await get(db, 'documents', id))?.body as RotationBody | undefined)?.notation;

beforeEach(async () => {
	vi.unstubAllGlobals();
	factory = new IDBFactory();
	listeners = [];
	vi.stubGlobal('localStorage', memoryStorage());
	stubBrowser(fakeLocks());
	db = await seed();
});

// Each `tab()` re-imports the session's module graph (`vi.resetModules`), and that
// graph includes the message catalog, so a test here can take seconds under a full
// parallel run. A timed-out test keeps writing to the shared store into the next one.
describe('two tabs, one store', { timeout: 20_000 }, () => {
	it('a delete in tab B is not undone by tab A; A moves off it', async () => {
		const A = await tab();
		const B = await tab();
		expect(A.rt.tab.id).toBe('d1');
		expect(B.s.readOnly).toContain('d1');
		await B.s.remove('d1');
		await wait();
		await A.edit('Bennett E Q > Xiangling Q');
		await A.s.flush();
		expect((await get(db, 'documents', 'd1'))?.deleted).toBe(true);
		expect(A.rt.tab.id).toBe('d2');
	});

	it('rename + pin in tab B survive tab A autosaving (even before the message lands)', async () => {
		const A = await tab();
		const B = await tab();
		await B.s.rename('d1', 'National');
		await B.s.setPinned('d1', true);
		// No wait: A saves before the broadcast reaches it.
		await A.edit('Bennett E Q > Xiangling Q');
		await A.s.flush();
		let d = await get(db, 'documents', 'd1');
		expect(d?.name).toBe('National');
		expect(d?.pinned).toBe(true);
		expect((d?.body as RotationBody).notation).toBe('Bennett E Q > Xiangling Q');
		await wait();
		expect(A.rt.tab.label).toBe('National');
		// And A's later saves keep them.
		await A.edit('Bennett E Q > Xiangling Q E');
		await A.s.flush();
		d = await get(db, 'documents', 'd1');
		expect([d?.name, d?.pinned]).toEqual(['National', true]);
	});

	it('a Library rename in a tab showing it read-only reaches the store', async () => {
		await tab();
		const B = await tab();
		await B.s.rename('d1', 'Renamed in B');
		expect((await get(db, 'documents', 'd1'))?.name).toBe('Renamed in B');
		expect(B.rt.tab.label).toBe('Renamed in B');
	});

	it('one failed write does not end autosave', async () => {
		const A = await tab();
		const proto = Object.getPrototypeOf(db.transaction('documents').objectStore('documents'));
		const real = proto.put;
		let fail = 1;
		const spy = vi.spyOn(proto, 'put').mockImplementation(function (
			this: unknown,
			...args: unknown[]
		) {
			if (fail-- > 0) throw new DOMException('full', 'QuotaExceededError');
			return real.apply(this, args);
		});
		await A.edit('Bennett E Q > FAILS ONCE');
		await A.s.flush();
		expect(A.s.saveFailed).toBe(true);
		expect(await notationOf('d1')).toBe('Bennett E Q');
		// The work stayed pending: the next flush (the retry) writes it.
		await A.s.flush();
		expect(await notationOf('d1')).toBe('Bennett E Q > FAILS ONCE');
		expect(A.s.saveFailed).toBe(false);
		await A.edit('Bennett E Q > LATER');
		await A.s.flush();
		expect(await notationOf('d1')).toBe('Bennett E Q > LATER');
		spy.mockRestore();
	});

	it('a failed restore leaves the page saving', async () => {
		const A = await tab();
		const proto = Object.getPrototypeOf(db.transaction('documents').objectStore('documents'));
		const spy = vi.spyOn(proto, 'clear').mockImplementation(() => {
			throw new DOMException('nope', 'UnknownError');
		});
		await expect(
			A.s.restore({
				ok: true,
				store: { profiles: [], documents: [], teams: [], activeProfileId: 'theorycraft' },
				data: {},
				legacy: false
			} as never)
		).rejects.toThrow();
		spy.mockRestore();
		await A.edit('Bennett E Q > AFTER RESTORE FAILED');
		await A.s.flush();
		expect(await notationOf('d1')).toBe('Bennett E Q > AFTER RESTORE FAILED');
	});

	it('a restore in another tab: nothing pending here writes over it', async () => {
		const A = await tab();
		await A.edit('Bennett E Q > STALE PENDING');
		const B = await tab();
		await B.s.restore({
			ok: true,
			store: {
				profiles: [makeTheorycraft(T, 'aether')],
				documents: [],
				teams: [],
				activeProfileId: 'theorycraft'
			},
			data: {},
			legacy: false
		} as never);
		await wait();
		A.fire('pagehide');
		await A.s.flush();
		await wait();
		expect(await get(db, 'documents', 'd1')).toBeUndefined();
		const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
		expect(keys.filter((k) => k?.startsWith('critcalc:journal'))).toEqual([]);
	});

	it('a deleted active profile opens Theorycraft, not the old layout', async () => {
		await tombstone(db, 'profiles', 'p1', T + 1);
		const A = await tab();
		expect(A.s.active).toBe(true);
		expect(A.s.profile?.id).toBe('theorycraft');
	});

	it('a read-only tab takes the document back when the holder lets go', async () => {
		const A = await tab();
		const B = await tab();
		expect(B.s.readOnly).toContain('d1');
		await A.s.switchTo('theorycraft');
		await wait(50);
		expect(B.s.readOnly).not.toContain('d1');
		await B.edit('Bennett E Q > FROM B');
		await B.s.flush();
		expect(await notationOf('d1')).toBe('Bennett E Q > FROM B');
	});

	it('without Web Locks the tools still load and save', async () => {
		stubBrowser(undefined);
		const A = await tab();
		expect(A.s.active).toBe(true);
		await A.edit('Bennett E Q > NO LOCKS');
		await A.s.flush();
		expect(await notationOf('d1')).toBe('Bennett E Q > NO LOCKS');
	});

	it('two tabs on the first load make ONE what-if copy, and the rotation keeps its place', async () => {
		await put(db, 'documents', {
			...((await get(db, 'documents', 'd1')) as RotationDocument),
			body: {
				notation: 'Bennett E Q',
				slots: ['bennett', null, null, null],
				placed: [true, false, false, false],
				con: { bennett: 2 }
			}
		});
		await setMeta(db, { guestsMadeAt: undefined });
		await Promise.all([tab(), tab()]);
		const copies = (await getAll(db, 'documents', 'theorycraft')).filter((d) => d.pairId);
		expect(copies).toHaveLength(1);
		expect((await get(db, 'documents', 'd1'))?.updatedAt).toBe(T);
	});

	it('two tabs editing one roster each keep their change', async () => {
		const A = await tab();
		const B = await tab();
		A.stores.constellations.setLevel('xiangling', 4);
		B.stores.constellations.setLevel('bennett', 2);
		await wait(500);
		const p = await get(db, 'profiles', 'p1');
		expect(p?.roster.constellations).toMatchObject({ bennett: 2, xiangling: 4 });
	});

	it('a reload inside the save delay keeps the edit (journal)', async () => {
		const A = await tab();
		await A.edit('Bennett E Q > LAST KEYSTROKE');
		A.stores.constellations.setLevel('xiangling', 3);
		await wait(0);
		A.fire('pagehide');
		// The page dies before its IndexedDB writes land: simulate by never awaiting them,
		// and checking the journal holds the work.
		const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
		expect(keys.some((k) => k?.startsWith('critcalc:journal:'))).toBe(true);
	});

	it('the next page replays a journal the dying page left', async () => {
		localStorage.setItem(
			'critcalc:journal:dead',
			JSON.stringify({
				at: Date.now(),
				docs: [
					{
						id: 'd1',
						type: 'rotation',
						name: null,
						body: {
							notation: 'Bennett E Q > REPLAYED',
							slots: ['bennett', null, null, null],
							placed: [true, false, false, false]
						},
						profileId: 'p1'
					}
				],
				roster: { profileId: 'p1', changes: { constellations: { set: { xiangling: 3 }, del: [] } } }
			})
		);
		const C = await tab();
		expect(C.rt.notation).toBe('Bennett E Q > REPLAYED');
		expect((await get(db, 'profiles', 'p1'))?.roster.constellations).toMatchObject({
			xiangling: 3,
			bennett: 6
		});
	});

	it('deleting a profile tells a tab holding one of its documents', async () => {
		const A = await tab();
		const B = await tab();
		await B.s.switchTo('theorycraft');
		await B.s.deleteProfile('p1');
		await wait(50);
		await A.edit('Bennett E Q > WRITE BACK?');
		await A.s.flush();
		expect((await get(db, 'documents', 'd1'))?.deleted).toBe(true);
		expect(A.s.profile?.id).toBe('theorycraft');
	});
});

/**
 * ⚓ Loadouts belong to teams (teamLoadout.ts, Nate 2026-10-24): the roster's
 * default retires into the teams and the teamless rotations, and a team's
 * rotation inherits the team's loadout through the `loadout` store.
 */
describe('team loadouts', () => {
	const FOUR = ['bennett', 'xiangling', 'xingqiu', 'sucrose'];
	async function seedTeam(rosterLoadout: ProfileRecord['roster']['loadout']) {
		const p = (await get(db, 'profiles', 'p1'))!;
		await put(db, 'profiles', { ...p, roster: { ...p.roster, loadout: rosterLoadout } });
		await put(db, 'teams', {
			id: 't1',
			updatedAt: T,
			profileId: 'p1',
			name: 'National',
			slots: [...FOUR],
			loadout: { xingqiu: { weaponId: 'sacrificial_sword', weaponRefinement: 5 } },
			createdAt: T
		});
		const d1 = (await get(db, 'documents', 'd1')) as RotationDocument;
		await put(db, 'documents', {
			...d1,
			id: 'd3',
			body: {
				...d1.body,
				notation: 'Bennett Q',
				slots: [...FOUR],
				placed: [true, true, true, true]
			}
		});
	}

	it('the roster default retires into the team and the teamless rotations', async () => {
		await seedTeam({
			bennett: { artifactSetId: 'noblesse_oblige' },
			xingqiu: { weaponId: 'favonius_sword', weaponRefinement: 1, artifactSetId: 'emblem' }
		});
		await tab();
		const team = await get(db, 'teams', 't1');
		// The team's own choice stands; the default fills only what it left unset.
		expect(team?.loadout).toEqual({
			bennett: { artifactSetId: 'noblesse_oblige' },
			xingqiu: { weaponId: 'sacrificial_sword', weaponRefinement: 5, artifactSetId: 'emblem' }
		});
		const d1 = (await get(db, 'documents', 'd1')) as RotationDocument;
		expect(d1.body.loadout).toEqual({ bennett: { artifactSetId: 'noblesse_oblige' } });
		expect(d1.updatedAt).toBe(T);
		// The team's rotation inherits instead of holding a copy.
		expect(((await get(db, 'documents', 'd3')) as RotationDocument).body.loadout).toBeUndefined();
		expect((await get(db, 'profiles', 'p1'))?.roster.loadout).toEqual({});
	});

	it("a team's rotation reads the team's loadout, live", async () => {
		await seedTeam({});
		const A = await tab();
		await A.s.open('d3');
		await wait(50);
		const inherited = () => A.rt.inheritedLoadout();
		expect(inherited().xingqiu?.weaponId).toBe('sacrificial_sword');
		expect(A.rt.team?.id).toBe('t1');
		await A.s.setTeamLoadout('t1', 'bennett', { artifactSetId: 'noblesse_oblige' });
		await wait(50);
		expect(inherited().bennett?.artifactSetId).toBe('noblesse_oblige');
		// A rotation with no team inherits nothing, never the roster.
		await A.s.open('d1');
		await wait(50);
		expect(inherited()).toEqual({});
		expect(A.rt.team).toBeNull();
	});

	it("a what-if copy takes the team's loadout into Theorycraft", async () => {
		await seedTeam({});
		const A = await tab();
		await A.s.open('d3');
		await wait(50);
		await A.s.whatIf('bennett', 1);
		const copy = (await getAll(db, 'documents', 'theorycraft')).find((d) => !d.deleted);
		expect((copy as RotationDocument).body.loadout?.xingqiu).toEqual({
			weaponId: 'sacrificial_sword',
			weaponRefinement: 5
		});
	});
});

/** ⚓ One team per set: the Trash's Restore keeps the rule Save keeps. */
describe('restoring a team', () => {
	const FOUR = ['bennett', 'xiangling', 'xingqiu', 'sucrose'];
	const team = (id: string, name: string) => ({
		id,
		updatedAt: T,
		profileId: 'p1',
		name,
		slots: [...FOUR],
		createdAt: T
	});

	it('comes back even while another live team holds its four', async () => {
		await put(db, 'teams', team('t1', 'Old'));
		await tombstone(db, 'teams', 't1', T + 1);
		await put(db, 'teams', team('t2', 'New'));
		const A = await tab();
		expect(await A.s.untrash('teams', 't1')).toBe(true);
		expect((await getAll(db, 'teams', 'p1')).map((t) => t.name).sort()).toEqual(['New', 'Old']);
	});
});

describe('a shared link leaves Theorycraft for its own tab (flip-readiness §3)', () => {
	/** A browser tab is its own sessionStorage; a reload keeps it. */
	const inTab = async (session: Storage) => {
		vi.stubGlobal('sessionStorage', session);
		return tab();
	};

	it('the next new tab opens back in the profile the link left', async () => {
		const A = await inTab(memoryStorage());
		expect(await A.s.toTheorycraft()).toBe(true);
		expect(A.s.profile?.id).toBe(THEORYCRAFT_ID);
		expect((await getMeta(db)).returnToProfileId).toBe('p1');

		const B = await inTab(memoryStorage());
		expect(B.s.profile?.id).toBe('p1');
		const meta = await getMeta(db);
		expect(meta.activeProfileId).toBe('p1');
		expect(meta.returnToProfileId).toBeUndefined();
	});

	it('a reload of the link tab stays in Theorycraft', async () => {
		const linkTabStorage = memoryStorage();
		const A = await inTab(linkTabStorage);
		await A.s.toTheorycraft();
		const reloaded = await inTab(linkTabStorage);
		expect(reloaded.s.profile?.id).toBe(THEORYCRAFT_ID);
		expect((await getMeta(db)).returnToProfileId).toBe('p1');
	});

	it('a switch the visitor makes themselves cancels the return', async () => {
		const A = await inTab(memoryStorage());
		await A.s.toTheorycraft();
		await A.s.switchTo('p1', null);
		await A.s.switchTo(THEORYCRAFT_ID, null);
		expect((await getMeta(db)).returnToProfileId).toBeUndefined();
		const B = await inTab(memoryStorage());
		expect(B.s.profile?.id).toBe(THEORYCRAFT_ID);
	});
});

describe('a store the session cannot start on (⚓ Nate 2026-10-31)', () => {
	/** A tab whose session meets a store that fails once: `failing` says
	 *  which call on the real store throws (the first time it is met). */
	async function failingTab(failing: (name: string, args: unknown[]) => boolean) {
		vi.resetModules();
		vi.doMock('$app/environment', () => ({
			browser: true,
			dev: false,
			building: false,
			version: 't'
		}));
		vi.doMock('./db', async (importOriginal) => {
			const real = await importOriginal<typeof import('./db')>();
			let failed = false;
			const trap =
				<A extends unknown[], R>(name: string, fn: (...a: A) => Promise<R>) =>
				(...a: A): Promise<R> => {
					if (!failed && failing(name, a)) {
						failed = true;
						return Promise.reject(new Error('the store went away'));
					}
					return fn(...a);
				};
			return { ...real, getMeta: trap('getMeta', real.getMeta), get: trap('get', real.get) };
		});
		const { storageSession: s } = await import('./session.svelte');
		const { rotationTabs: rt } = await import('$lib/rotationTabs.svelte');
		const { ensureStorage } = await import('./boot');
		const { LocalDb } = await import('./localDb');
		const { notices } = await import('$lib/notices.svelte');
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		await s.start();
		vi.doUnmock('./db');
		const store = await ensureStorage();
		return { s, rt, notices, inMemory: store instanceof LocalDb && store.kind === 'memory' };
	}

	it('starts again on a store in memory, and says so', async () => {
		const { s, rt, notices, inMemory } = await failingTab((name) => name === 'getMeta');
		expect(inMemory).toBe(true);
		expect(s.active).toBe(true);
		expect(s.profile?.id).toBe(THEORYCRAFT_ID);
		expect(rt.restored).toBe(true);
		expect(notices.banners.some((b) => b.key === 'memory-store')).toBe(true);
	});

	/** The real profile's lineup will not read: the store opens, and the
	 *  session's start on it fails partway. */
	async function brokenLineup() {
		const p1 = (await get(db, 'profiles', 'p1')) as ProfileRecord;
		await put(db, 'profiles', { ...p1, current: { planner: 'd1', builder: 'L1' } });
		return (name: string, args: unknown[]) => name === 'get' && args[2] === 'L1';
	}

	it('backs up, and deletes, the browser’s own store, not the one in memory', async () => {
		const { s, inMemory } = await failingTab(await brokenLineup());
		expect(inMemory).toBe(true);
		const file = await s.backup(T);
		expect(file?.store.documents.map((d) => d.id)).toEqual(expect.arrayContaining(['d1', 'd2']));
		await s.wipe();
		expect(await getAll(db, 'documents', 'p1')).toEqual([]);
	});

	it('gives up the waits the failed start began, so it takes no other tab’s lock', async () => {
		// The start fails after the Planner has already found d1 held by tab A
		// and begun waiting for it.
		const failing = await brokenLineup();
		const A = await tab();
		expect(A.rt.tab.id).toBe('d1');
		const B = await failingTab(failing);
		expect(B.inMemory).toBe(true);
		expect(B.s.readOnly).toEqual([]);
		// A lets d1 go. Without the fix B's wait took the lock and kept it, so a
		// new tab on the real store found d1 held by no tab it could see.
		await A.s.open('d2');
		await wait(50);
		const C = await tab();
		await C.s.open('d1');
		await wait(50);
		expect(C.s.readOnly).not.toContain('d1');
	});
});

/** The Visualizers keep each instrument's state in the profile (overhaul round 4). */
describe('the Visualizers’ instruments, saved per profile', () => {
	it('an instrument’s state is kept in the profile, and the next page reads it', async () => {
		const A = await tab();
		A.s.saveInstrument('wish', { v: 3, pulls: 120 });
		await wait(500);
		expect((await get(db, 'profiles', 'p1'))?.instruments).toEqual({
			wish: { v: 3, pulls: 120 }
		});
		const B = await tab();
		expect(B.s.instrumentState('wish')).toEqual({ v: 3, pulls: 120 });
		expect(B.s.instrumentState('crit')).toBeUndefined();
	});

	it('only where a slider comes to rest is written', async () => {
		const A = await tab();
		for (let pulls = 90; pulls <= 100; pulls++) A.s.saveInstrument('wish', { v: 3, pulls });
		await wait(500);
		expect((await get(db, 'profiles', 'p1'))?.instruments?.wish).toEqual({ v: 3, pulls: 100 });
	});

	it('two tabs saving different instruments each keep theirs', async () => {
		const A = await tab();
		const B = await tab();
		A.s.saveInstrument('wish', { v: 3, pulls: 120 });
		B.s.saveInstrument('crit', { v: 1, cr: 0.8 });
		await wait(500);
		expect((await get(db, 'profiles', 'p1'))?.instruments).toEqual({
			wish: { v: 3, pulls: 120 },
			crit: { v: 1, cr: 0.8 }
		});
	});

	it('a switch writes what is pending to the profile it belonged to', async () => {
		const A = await tab();
		A.s.saveInstrument('crit', { v: 1, cr: 0.9 });
		await A.s.switchTo(THEORYCRAFT_ID);
		expect((await get(db, 'profiles', 'p1'))?.instruments?.crit).toEqual({ v: 1, cr: 0.9 });
		expect((await get(db, 'profiles', THEORYCRAFT_ID))?.instruments).toBeUndefined();
		expect(A.s.instrumentState('crit')).toBeUndefined();
	});
});

/** The Tracker keeps the imported wishes in the profile (wish history plan, round 2). */
describe('the Tracker’s wish log, kept per profile', () => {
	const row = (time: string, name: string): LogRow => [time, name, 3, 0];
	const log = (...rows: LogRow[]): WishLog => ({ v: 1, banners: { character: rows } });
	const a = row('2026-01-01 10:00:00', 'A');
	const b = row('2026-01-02 10:00:00', 'B');
	const c = row('2026-01-03 10:00:00', 'C');

	it('an import is merged into what the profile holds, and says how many wishes were new', async () => {
		const A = await tab();
		expect(await A.s.mergeWishLog(log(a, b))).toBe(2);
		expect(await A.s.mergeWishLog(log(b, c))).toBe(1);
		expect((await get(db, 'profiles', 'p1'))?.wishLog).toEqual(log(a, b, c));
		expect(A.s.profile?.wishLog).toEqual(log(a, b, c));
	});

	it('the first import asks the browser to keep the data, and only the first', async () => {
		const persist = vi.fn(async () => false);
		const A = await tab();
		vi.stubGlobal('navigator', {
			locks: navigator.locks,
			storage: { persist, persisted: async () => false }
		});
		await A.s.mergeWishLog(log(a));
		await wait();
		expect(persist).toHaveBeenCalledTimes(1);
		await A.s.mergeWishLog(log(b));
		await wait();
		expect(persist).toHaveBeenCalledTimes(1);
	});

	it('two tabs importing at once both keep their wishes', async () => {
		const A = await tab();
		const B = await tab();
		await Promise.all([A.s.mergeWishLog(log(a)), B.s.mergeWishLog(log(c))]);
		expect((await get(db, 'profiles', 'p1'))?.wishLog).toEqual(log(a, c));
	});

	it('a log can be removed, and put back by Undo', async () => {
		const A = await tab();
		await A.s.mergeWishLog(log(a));
		expect(await A.s.setWishLog(undefined)).toBe(true);
		expect((await get(db, 'profiles', 'p1'))?.wishLog).toBeUndefined();
		await A.s.setWishLog(log(a));
		expect((await get(db, 'profiles', 'p1'))?.wishLog).toEqual(log(a));
	});

	it('stays with its own profile', async () => {
		const A = await tab();
		await A.s.mergeWishLog(log(a));
		await A.s.switchTo(THEORYCRAFT_ID);
		expect(A.s.profile?.wishLog).toBeUndefined();
	});
});
