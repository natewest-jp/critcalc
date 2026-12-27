import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	failedCharacters,
	getLoadedCharacter,
	loadCharacter,
	retryUnreachable
} from './characterData';

// The loaded and failed maps outlive a test, so each test has a character of
// its own.
const whyFailed = (id: string) => failedCharacters().find((f) => f.id === id)?.why;
const ok = (id: string) => ({ ok: true, status: 200, json: async () => ({ id }) });
const status = (code: number) => ({ ok: false, status: code, json: async () => ({}) });

describe('loadCharacter', () => {
	const fetchMock = vi.fn();
	beforeEach(() => {
		vi.useFakeTimers();
		fetchMock.mockReset();
		vi.stubGlobal('fetch', fetchMock);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	/** Settle a load, through any wait before its retry. */
	const settle = async <T>(p: Promise<T>): Promise<T> => {
		await vi.runAllTimersAsync();
		return p;
	};

	it('loads once and keeps the payload', async () => {
		fetchMock.mockResolvedValue(ok('linnea'));
		expect((await settle(loadCharacter('linnea')))?.id).toBe('linnea');
		await settle(loadCharacter('linnea'));
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(getLoadedCharacter('linnea')?.id).toBe('linnea');
		expect(whyFailed('linnea')).toBeUndefined();
	});

	it('a missing file means the site was updated: null, reported, and not asked for again', async () => {
		fetchMock.mockResolvedValue(status(404));
		expect(await settle(loadCharacter('fischl'))).toBeNull();
		expect(whyFailed('fischl')).toBe('updated');
		await settle(loadCharacter('fischl'));
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('a dropped connection is retried once, and says nothing if that works', async () => {
		fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValue(ok('xiao'));
		expect((await settle(loadCharacter('xiao')))?.id).toBe('xiao');
		expect(whyFailed('xiao')).toBeUndefined();
	});

	it('a connection that stays down is reported, then cleared by a later load', async () => {
		fetchMock.mockRejectedValue(new TypeError('offline'));
		expect(await settle(loadCharacter('kachina'))).toBeNull();
		expect(whyFailed('kachina')).toBe('unreachable');
		fetchMock.mockResolvedValue(ok('kachina'));
		await settle(retryUnreachable());
		expect(getLoadedCharacter('kachina')?.id).toBe('kachina');
		expect(whyFailed('kachina')).toBeUndefined();
	});

	it('a server error counts as a connection problem, not an update', async () => {
		fetchMock.mockResolvedValue(status(503));
		await settle(loadCharacter('odette'));
		expect(whyFailed('odette')).toBe('unreachable');
	});

	it('an unknown id is null, with nothing asked for or reported', async () => {
		expect(await settle(loadCharacter('nobody'))).toBeNull();
		expect(fetchMock).not.toHaveBeenCalled();
		expect(whyFailed('nobody')).toBeUndefined();
	});
});
