import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK } from './theme';
import { isWorn, themeLook, wearing } from './themes';

describe('Themes', () => {
	const look = { ...DEFAULT_LOOK, palette: 'Dawn', custom: ['#111111', '#222222', '#333333', '#444444', '#eeeeee'], corners: 20, yourName: 'Alex', picture: '2026-10-14T10:00:00Z' };
	it('keeps the look, not your name or how gro behaves', () => {
		const t = themeLook(look);
		expect(t).toMatchObject({ palette: 'Dawn', corners: 20, picture: '2026-10-14T10:00:00Z' });
		expect('yourName' in t || 'groupSnap' in t || 'statusDots' in t).toBe(false);
	});
	it('puts a theme on: its parts set, what it has not taken off', () => {
		const plain = themeLook({ ...DEFAULT_LOOK, corners: 4 });
		const change = wearing(plain);
		expect(change).toMatchObject({ corners: 4, palette: DEFAULT_LOOK.palette });
		expect('custom' in change && change.custom).toBe(undefined); // own colours off
		expect(change.picture).toBe(undefined);
		expect(wearing(themeLook(look), 'new-time').picture).toBe('new-time');
	});
	it('knows the theme a dashboard wears', () => {
		const t = { id: '1', name: 'Mine', look: themeLook(look), picture: true };
		expect(isWorn({ ...look, picture: 'another-time' }, t)).toBe(true);
		expect(isWorn({ ...look, corners: 3 }, t)).toBe(false);
		expect(isWorn({ ...look, picture: undefined }, t)).toBe(false);
	});
});
