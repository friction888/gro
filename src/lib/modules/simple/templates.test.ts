import { describe, expect, it } from 'vitest';
import { ABOUT, KINDS } from './kinds.js';
import { categorised, template, templates } from './templates.js';
import { escape, safeUrl } from './urls.js';

describe('Simple types', () => {
	it('are Text, Bookmark, Note, Icon / Logo / Pic, Clock, Calendar, Timer, Time past, Weather, System Monitor, Disk Monitor, Network Monitor, Pi-hole, Docker, Uptime Kuma, Home Assistant, Nextcloud, Jellyfin, Immich, Downloads, Ports, LAN drop, Dashboards, News, palette, draw, board, Subscriptions, YouTube, Spotify, Movies, Wikipedia, Ask, Theme switch, Dice, QR handoff, Converter, style, Special Characters, Words, Search and Settings, and each writes code from its defaults', () => {
		expect(templates.map((t) => t.name)).toEqual(['Text', 'Bookmark', 'Note', 'Icon / Logo / Pic', 'Clock', 'Calendar', 'Timer', 'Time past', 'Weather', 'Paint', 'Packages', 'System Monitor', 'Disk Monitor', 'Network Monitor', 'Pi-hole', 'Docker', 'Uptime Kuma', 'Home Assistant', 'Nextcloud', 'Jellyfin', 'Immich', 'Downloads', 'Backups', 'Speed test', 'GitHub', 'Ports', 'LAN drop', 'Dashboards', 'News', 'palette', 'draw', 'Inspiration', 'story', 'motion', 'board', 'Subscriptions', 'YouTube', 'Spotify', 'Movies', 'Wikipedia', 'Ask', 'Theme switch', 'Dice', 'Passwords', 'QR handoff', 'Converter', 'style', 'Special Characters', 'Words', 'Search', 'Settings']);
		for (const t of templates) {
			const code = t.generate(t.defaults);
			expect(code.html.length).toBeGreaterThan(0);
		}
	});

	it('text from the form cannot inject HTML', () => {
		const code = template('header')!.generate({ text: '<script>alert(1)</script>' });
		expect(code.html).not.toContain('<script>');
		// A note's text is not in its code at all: it is a value the note reads and saves itself.
		expect(template('note')!.generate({ text: 'secret', size: 'medium', align: 'left' }).html).not.toContain('secret');
		expect(escape('<a href="x">')).toBe('&#60;a href=&#34;x&#34;&#62;');
	});

	it('only web addresses become links', () => {
		expect(safeUrl('javascript:alert(1)')).toBe('');
		expect(safeUrl('not a url')).toBe('');
		expect(safeUrl('https://example.com')).toBe('https://example.com/');
		const code = template('bookmark')!.generate({ ...template('bookmark')!.defaults, url: 'javascript:alert(1)' });
		expect(code.html).not.toContain('javascript:');
	});

	it('the clock follows its options', () => {
		const code = template('clock')!.generate({ h24: false, seconds: true, date: false, locale: 'sv-SE' });
		expect(code.js).toContain("second: '2-digit'");
		expect(code.js).toContain('hour12: true');
		expect(code.js).toContain('"sv-SE"');
	});
	it('puts every kind in a category, each alphabetical', () => {
		const c = categorised();
		expect(c.map((x) => x.name)).toEqual(['Basics', 'Today', 'Creative', 'Home Lab', 'Tools & fun', 'Media']); // no Other: all placed (six since 2026-10-29)
		expect(c.flatMap((x) => x.ids).filter((id) => id !== 'folder').sort()).toEqual(templates.map((t) => t.id).sort());
		const names = (ids: string[]) => ids.map((id) => (id === 'folder' ? 'Folder' : template(id)!.name));
		for (const x of c) expect(names(x.ids)).toEqual([...names(x.ids)].sort((a, b) => a.localeCompare(b)));
		expect(names(c[0]!.ids)).toEqual(['Bookmark', 'Dashboards', 'Folder', 'Icon / Logo / Pic', 'Note', 'Search', 'Settings', 'Text', 'Theme switch']);
		expect(names(c[4]!.ids)).toEqual(['Ask', 'Converter', 'Dice', 'LAN drop', 'Passwords', 'QR handoff', 'Special Characters', 'Words']);
	});
	it('explains every kind in a line for New module (2026-10-20)', () => {
		expect(templates.filter((t) => !ABOUT[t.id]).map((t) => t.id)).toEqual([]);
	});
	it('has one row in KINDS for every preset, and a preset for every row', () => {
		expect(Object.keys(KINDS).sort()).toEqual(templates.map((t) => t.id).sort());
	});
});
