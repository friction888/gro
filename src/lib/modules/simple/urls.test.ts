import { describe, expect, it } from 'vitest';
import { isPicture } from './urls.js';

describe('Simple types', () => {
	it('shows only pictures gro keeps as own pictures', () => {
		expect(isPicture('/api/images/0123456789abcdef0123456789abcdef')).toBe(true);
		expect(isPicture('data:image/png;base64,AAAA')).toBe(true);
		expect(isPicture('https://example.com/x.png')).toBe(false);
		expect(isPicture('/api/images/../dashboard')).toBe(false);
	});
});
