// Immich, gro's side (owner, 2026-10-26; rules in src/lib/modules/immich.ts): an album's photos by its name, or a
// random handful from the whole library, with an API key (Immich → Account Settings → API Keys). Photos through gro,
// at Immich's preview size, as the page cannot reach the home network. Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { pickAlbum, readPhotos, type ImmichInfo } from '#lib/modules/immich.js';

const root = (c: Connection) => c.url.replace(/\/+$/, '').replace(/\/api$/, '');

async function ask(c: Connection, path: string, init: RequestInit = {}): Promise<any> {
	const res = await serviceFetch(`${root(c)}/api${path}`, { ...init, headers: { 'x-api-key': c.secret, accept: 'application/json', ...(init.body && { 'content-type': 'application/json' }) } }).catch(() => {
		throw new Error(`Immich did not answer at ${root(c)}.`);
	});
	if (res.status === 401 || res.status === 403) throw new Error('Immich did not accept the API key (Account Settings → API Keys).');
	if (!res.ok) throw new Error(`Immich answered ${res.status}.`);
	return res.json();
}

/** The photos of the album called `album`, or 100 at random from the whole library when it is ''. */
export async function immichPhotos(c: Connection, album: string): Promise<ImmichInfo> {
	if (!album.trim()) return { base: root(c), album: '', photos: readPhotos(await ask(c, '/search/random', { method: 'POST', body: JSON.stringify({ size: 100, type: 'IMAGE' }) })) };
	const found = pickAlbum(await ask(c, '/albums'), album);
	if (!found) throw new Error(`Immich has no album called “${album.trim()}”.`);
	const full = await ask(c, `/albums/${encodeURIComponent(found.id)}`);
	return { base: root(c), album: found.name, photos: readPhotos(full?.assets) };
}

/** One photo at Immich's preview size. */
export async function immichPhoto(c: Connection, id: string): Promise<{ type: string; body: Buffer } | null> {
	const res = await serviceFetch(`${root(c)}/api/assets/${encodeURIComponent(id)}/thumbnail?size=preview`, { headers: { 'x-api-key': c.secret } }).catch(() => null);
	if (!res?.ok) return null;
	return { type: res.headers.get('content-type') ?? 'image/jpeg', body: Buffer.from(await res.arrayBuffer()) };
}
