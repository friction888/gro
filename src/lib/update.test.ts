import { describe, expect, it } from 'vitest';
import { isNewer, readRelease } from './update';

describe('update', () => {
	it('compares versions number by number, not as text', () => {
		expect(isNewer('v0.10.0', '0.9.0')).toBe(true);
		expect(isNewer('0.1.0', '0.1.0')).toBe(false);
		expect(isNewer('v0.1.0', '0.2.0')).toBe(false);
		expect(isNewer('1.0.0-beta', '0.9.9')).toBe(true);
	});
	it('reads GitHub’s latest release, and nothing else', () => {
		expect(readRelease({ tag_name: 'v0.2.0', body: ' Faster.\n', html_url: 'https://github.com/friction888/gro/releases/tag/v0.2.0' })).toEqual({ version: '0.2.0', notes: 'Faster.', url: 'https://github.com/friction888/gro/releases/tag/v0.2.0' });
		expect(readRelease({ tag_name: 'v0.2.0', html_url: 'https://evil.example/' })?.url).toBe('https://github.com/friction888/gro/releases');
		expect(readRelease({ message: 'Not Found' })).toBeNull();
		expect(readRelease(null)).toBeNull();
	});
});
