// Packages (owner, 2026-10-29): parcels on their way, each a name and a tracking number; a click opens the
// carrier's own tracking page. The carrier is guessed from the number's shape, or picked; anything unknown goes to
// 17TRACK, which tracks most carriers worldwide. Status read with carriers' API keys is for later. Pure, tested.

export const CARRIERS = {
	postnord: ['PostNord', 'https://tracking.postnord.com/tracking.html?id='],
	dhl: ['DHL', 'https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id='],
	ups: ['UPS', 'https://www.ups.com/track?tracknum='],
	fedex: ['FedEx', 'https://www.fedex.com/fedextrack/?trknbr='],
	usps: ['USPS', 'https://tools.usps.com/go/TrackConfirmAction?tLabels='],
	royalmail: ['Royal Mail', 'https://www.royalmail.com/track-your-item#/tracking-results/'],
	dpd: ['DPD', 'https://tracking.dpd.de/status/en_US/parcel/'],
	gls: ['GLS', 'https://gls-group.com/EU/en/parcel-tracking?match='],
	bring: ['Bring', 'https://tracking.bring.com/tracking/'],
	other: ['17TRACK', 'https://t.17track.net/en#nums=']
} as const satisfies Record<string, readonly [name: string, url: string]>;
export type Carrier = keyof typeof CARRIERS;

export type Parcel = { id: string; name: string; number: string; carrier?: Carrier };

const clean = (n: string) => n.replace(/\s+/g, '').toUpperCase();

/** The carrier a tracking number most likely belongs to, by its shape. */
export function guessCarrier(raw: string): Carrier {
	const n = clean(raw);
	if (/^1Z[0-9A-Z]{16}$/.test(n)) return 'ups';
	// A postal item's number (UPU S10: two letters, nine digits, the country): the country's post.
	const postal = n.match(/^[A-Z]{2}\d{9}([A-Z]{2})$/)?.[1];
	if (postal) return ({ SE: 'postnord', DK: 'postnord', FI: 'other', NO: 'bring', GB: 'royalmail', US: 'usps', DE: 'dhl' } as Record<string, Carrier>)[postal] ?? 'other';
	if (/^(9[2-5])\d{18,20}$/.test(n)) return 'usps';
	if (/^\d{10}$/.test(n) || /^JJD\d+$/.test(n) || /^JVGL\d+$/.test(n)) return 'dhl';
	if (/^\d{12}$/.test(n) || /^\d{15}$/.test(n)) return 'fedex';
	if (/^\d{14}$/.test(n)) return 'dpd';
	return 'other';
}

export const carrierOf = (p: Parcel): Carrier => p.carrier ?? guessCarrier(p.number);
export const trackUrl = (p: Parcel) => CARRIERS[carrierOf(p)][1] + encodeURIComponent(clean(p.number));

export function readParcels(raw: unknown): Parcel[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v) ? v.filter((p) => typeof p?.id === 'string' && typeof p?.number === 'string').map(({ id, name, number, carrier }) => ({ id, name: String(name ?? ''), number, ...(carrier in CARRIERS ? { carrier } : {}) })) : [];
	} catch {
		return [];
	}
}

export function addParcel(list: Parcel[], name: string, number: string, carrier?: Carrier, id = Math.random().toString(36).slice(2, 10)): Parcel[] {
	if (!clean(number)) return list;
	return [...list, { id, name: name.trim(), number: number.trim(), ...(carrier ? { carrier } : {}) }];
}
export const removeParcel = (list: Parcel[], id: string) => list.filter((p) => p.id !== id);
