import { describe, expect, it } from 'vitest';
import { knownHost } from './hosts';

describe('site names gro answers to', () => {
	it('takes home-network names, addresses and Tailscale', () => {
		for (const h of ['localhost:4760', '192.168.1.20:4760', 'nas:4760', 'nas.local', 'gro.lan', 'nas.tail1234.ts.net', '[::1]:4760', '100.64.1.2']) expect(knownHost(h), h).toBe(true);
	});

	it('refuses a public name, unless listed in GRO_HOSTS', () => {
		expect(knownHost('evil.example.com')).toBe(false);
		expect(knownHost('gro.example.com:443', 'gro.example.com, other.org')).toBe(true);
		expect(knownHost(null)).toBe(false);
	});
});
