// Jellyfin, gro's side (owner, 2026-10-26; rules in src/lib/modules/jellyfin.ts): what plays now (its sessions) and
// what was added last (an administrator's Latest, the one Jellyfin's home screen shows), with an API key made in
// Jellyfin's Dashboard → API Keys. Posters through gro too, as the page cannot reach the home network. Look only.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { readLatest, readSessions, type JellyfinInfo } from '#lib/modules/jellyfin.js';

const root = (c: Connection) => c.url.replace(/\/+$/, '').replace(/\/web\/?.*$/, '');

async function ask(c: Connection, path: string): Promise<any> {
	const res = await serviceFetch(`${root(c)}${path}`, { headers: { authorization: `MediaBrowser Token="${c.secret}"`, accept: 'application/json' } }).catch(() => {
		throw new Error(`Jellyfin did not answer at ${root(c)}.`);
	});
	if (res.status === 401 || res.status === 403) throw new Error('Jellyfin did not accept the API key (Dashboard → API Keys).');
	if (!res.ok) throw new Error(`Jellyfin answered ${res.status}.`);
	return res.json();
}

// Whose Latest to read: the first administrator (an API key belongs to no user), found once per connection.
const users = new Map<string, string>();
async function viewer(c: Connection): Promise<string> {
	const known = users.get(c.id);
	if (known) return known;
	const list = (await ask(c, '/Users')) as { Id?: string; Policy?: { IsAdministrator?: boolean } }[];
	const id = (list.find((u) => u.Policy?.IsAdministrator) ?? list[0])?.Id;
	if (!id) throw new Error('Jellyfin has no users yet.');
	users.set(c.id, id);
	return id;
}

/** What plays now and the `n` added last. */
export async function jellyfinInfo(c: Connection, n: number): Promise<JellyfinInfo> {
	const [about, sessions, latest] = await Promise.all([
		ask(c, '/System/Info/Public'),
		ask(c, '/Sessions?activeWithinSeconds=960'),
		viewer(c).then((u) => ask(c, `/Users/${u}/Items/Latest?Limit=${n}&Fields=ProductionYear,ChildCount&IncludeItemTypes=Movie,Episode`))
	]);
	return { server: String(about?.ServerName ?? 'Jellyfin'), serverId: String(about?.Id ?? ''), base: root(c), playing: readSessions(sessions), latest: readLatest(latest) };
}

/** An item's poster, as Jellyfin has it. */
export async function jellyfinPoster(c: Connection, id: string): Promise<{ type: string; body: Buffer } | null> {
	const res = await serviceFetch(`${root(c)}/Items/${encodeURIComponent(id)}/Images/Primary?fillHeight=360&quality=85`).catch(() => null);
	if (!res?.ok) return null;
	return { type: res.headers.get('content-type') ?? 'image/jpeg', body: Buffer.from(await res.arrayBuffer()) };
}
