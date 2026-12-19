import { describe, expect, it } from 'vitest';
import { addParcel, carrierOf, guessCarrier, readParcels, removeParcel, trackUrl } from './packages';

describe('Packages', () => {
	it('guesses the carrier from the number', () => {
		expect(guessCarrier('1Z999AA10123456784')).toBe('ups');
		expect(guessCarrier('RR123456785SE')).toBe('postnord');
		expect(guessCarrier('rr 123456785 gb')).toBe('royalmail');
		expect(guessCarrier('LX123456785NO')).toBe('bring');
		expect(guessCarrier('9400111899223197428490')).toBe('usps');
		expect(guessCarrier('1234567890')).toBe('dhl');
		expect(guessCarrier('JJD0099999999')).toBe('dhl');
		expect(guessCarrier('123456789012')).toBe('fedex');
		expect(guessCarrier('01234567890123')).toBe('dpd');
		expect(guessCarrier('XYZ')).toBe('other');
	});
	it('links to the carrier\'s tracking page, or the one picked', () => {
		const p = { id: 'a', name: 'Shoes', number: '1Z999AA10123456784' };
		expect(trackUrl(p)).toBe('https://www.ups.com/track?tracknum=1Z999AA10123456784');
		expect(carrierOf({ ...p, carrier: 'gls' })).toBe('gls');
		expect(trackUrl({ ...p, number: 'odd one' })).toBe('https://t.17track.net/en#nums=ODDONE');
	});
	it('reads, adds and removes parcels', () => {
		let list = addParcel([], ' Shoes ', ' RR123456785SE ', undefined, 'a');
		expect(list).toEqual([{ id: 'a', name: 'Shoes', number: 'RR123456785SE' }]);
		expect(addParcel(list, 'x', '   ')).toBe(list);
		list = addParcel(list, '', '123', 'dpd', 'b');
		expect(readParcels(JSON.stringify([...list, { id: 'c', number: 'n', carrier: 'nope' }]))).toEqual([...list, { id: 'c', name: '', number: 'n' }]);
		expect(removeParcel(list, 'a').map((p) => p.id)).toEqual(['b']);
	});
});
