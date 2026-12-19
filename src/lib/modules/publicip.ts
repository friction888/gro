// Public IP (owner's pick, 2026-10-05): the address the internet sees gro's machine as (the home's, once gro
// runs on the server), with its place and internet provider. From ipwho.is (free, no key, no sign-up),
// fetched by gro's server like all outside data (/api/data), so every Public IP tile shares one answer.

export const LOOKUP = 'https://ipwho.is/';
export const REFRESH = 10 * 60 * 1000; // ms; the server keeps the answer this long too

export type PublicIp = { ip: string; place: string; provider: string };

/** The answer read into what the tile shows. Throws with a reason when there is no address in it. */
export function readIp(a: { ip?: unknown; success?: boolean; message?: string; city?: string; country?: string; connection?: { isp?: string; org?: string } }): PublicIp {
	if (a?.success === false || typeof a?.ip !== 'string') throw new Error(a?.message ? `ipwho.is: ${a.message}` : 'No address in the answer.');
	return {
		ip: a.ip,
		place: [a.city, a.country].filter(Boolean).join(', '),
		provider: a.connection?.isp || a.connection?.org || ''
	};
}
