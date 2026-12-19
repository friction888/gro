import { describe, expect, it } from 'vitest';
import { LOOKUP, readIp } from './publicip';

describe('public ip', () => {
	it('asks over https', () => expect(LOOKUP.startsWith('https://')).toBe(true));

	it('reads the address, place and provider', () => {
		expect(readIp({ ip: '203.0.113.7', success: true, city: 'Goteborg', country: 'Sweden', connection: { isp: 'Telia', org: 'Telia AB' } })).toEqual({
			ip: '203.0.113.7',
			place: 'Goteborg, Sweden',
			provider: 'Telia'
		});
		expect(readIp({ ip: '2001:db8::1', connection: { org: 'Bahnhof' } })).toEqual({ ip: '2001:db8::1', place: '', provider: 'Bahnhof' });
	});

	it('says why when there is no address', () => {
		expect(() => readIp({ success: false, message: 'Reserved range' })).toThrow('ipwho.is: Reserved range');
		expect(() => readIp({})).toThrow(/no address/i);
	});
});
