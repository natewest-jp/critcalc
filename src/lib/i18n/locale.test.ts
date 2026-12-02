/**
 * The locale module's stored-list reader, and the one place outside it that
 * spells the locales by hand: `app.html`'s pre-paint script, which reads the
 * hidden language buttons before Paraglide has loaded.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseLocale, locales, readLocales } from './locale';

describe('readLocales', () => {
	it('keeps the site’s own locales and drops anything else', () => {
		expect(readLocales(['zh', 'fr', 'ja', null])).toEqual(['ja', 'zh']);
	});
	it('reads anything that is not a list as none', () => {
		expect(readLocales('ja')).toEqual([]);
		expect(readLocales(undefined)).toEqual([]);
	});
});

describe('app.html', () => {
	it('names every prefixed locale in its pre-paint script', () => {
		const html = readFileSync(join(__dirname, '..', '..', 'app.html'), 'utf8');
		const list = html.match(/var locale = (\[[^\]]*\])\.indexOf\(first\)/)?.[1];
		expect(list).toBeDefined();
		const named = JSON.parse(list!.replace(/'/g, '"')) as string[];
		expect([...named].sort()).toEqual(locales.filter((l) => l !== baseLocale).sort());
		expect(html).toContain(`: '${baseLocale}'`);
	});
});
