import { readClient } from '#lib/modules/gcal.js';
import { error, json } from '@sveltejs/kit';
import { ConnectionInput, getConnection, keyFor, tryAgain, type Connection } from '#lib/server/connections.js';
import { piholeStats } from '#lib/server/services/pihole.js';
import { dockerInfo } from '#lib/server/services/docker.js';
import { kumaInfo } from '#lib/server/services/uptimekuma.js';
import { haStates } from '#lib/server/services/homeassistant.js';
import { nextcloudInfo } from '#lib/server/services/nextcloud.js';
import { jellyfinInfo } from '#lib/server/services/jellyfin.js';
import { downloadsInfo } from '#lib/server/services/downloads.js';
import { arrEvents } from '#lib/server/services/arr.js';
import { immichPhotos } from '#lib/server/services/immich.js';
import { speedInfo } from '#lib/server/services/speedtest.js';
import { githubInfo } from '#lib/server/services/github.js';
import { speed } from '#lib/modules/speedtest.js';
import { testMovieKey } from '#lib/server/movies.js';
import { models } from '#lib/server/ask.js';
import { AI_KINDS, type AiKind } from '#lib/modules/ask.js';

// Try a connection before (or after) saving it: Settings → Connections → Test. With an id, the key kept for
// it is used unless a new one is given.
export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	const parsed = ConnectionInput.safeParse(body);
	if (!parsed.success) error(400, parsed.error.issues[0]?.message ?? 'That connection is not right.');
	// The browser tests never reach a real service.
	if (process.env.GRO_TEST === '1') error(502, 'No services in the browser tests.');
	const kept = typeof body?.id === 'string' ? getConnection(body.id) : undefined;
	let secret: string;
	try {
		secret = keyFor(parsed.data, kept);
	} catch (e) {
		error(400, (e as Error).message);
	}
	const c: Connection = { id: kept?.id ?? 'test', ...parsed.data, secret };
	tryAgain(c.url); // a Test always tries for real, even a service that was away a moment ago
	try {
		if (c.kind === 'tmdb' || c.kind === 'omdb') return json({ message: await testMovieKey(c.kind, c.secret) });
		if (c.kind === 'google') return json({ message: readClient(c.secret) ? 'Looks right: now press Sign in with Google in a Calendar’s Edit.' : 'Paste the Client ID (it ends in .apps.googleusercontent.com), a space, then the Client secret.' });
		if (c.kind === 'spotify') return json({ message: /^[0-9a-f]{32}$/i.test(c.secret.trim()) ? 'Looks right: now press Log in to Spotify on a Spotify tile.' : 'A Client ID is 32 letters and digits (developer.spotify.com → Dashboard → your app → Settings).' });
		if (AI_KINDS.includes(c.kind as AiKind)) {
			const m = await models(c);
			return json({ message: `Works: ${m.models.length} models to ask${m.auto ? ` (Automatic picks ${m.auto})` : ''}.` });
		}
		if (c.kind === 'docker') {
			const d = await dockerInfo(c);
			const up = d.containers.filter((x) => x.state === 'running').length;
			return json({ message: `Works: Docker${d.version ? ' ' + d.version : ''}, ${d.containers.length} containers (${up} running).` });
		}
		if (c.kind === 'nextcloud') {
			const n = await nextcloudInfo(c, ['storage']);
			if (n.errors.storage) throw new Error(n.errors.storage);
			return json({ message: `Works: Nextcloud, ${Math.round(n.storage!.used / 1e9)} GB used.` });
		}
		if (c.kind === 'homeassistant') {
			const list = await haStates(c);
			return json({ message: `Works: Home Assistant, ${list.length} things (${list.filter((e) => e.switchable).length} lights and switches).` });
		}
		if (c.kind === 'sonarr' || c.kind === 'radarr') {
			const now = new Date();
			const list = await arrEvents(c, now.toISOString(), new Date(now.getTime() + 30 * 86_400_000).toISOString());
			return json({ message: `Works: ${list.length} ${c.kind === 'radarr' ? 'film releases' : 'episodes'} in the next 30 days.` });
		}
		if (c.kind === 'github') {
			const g = await githubInfo(c, []);
			return json({ message: `Works: signed in as ${g.login}, ${g.repos.length} repos${g.missing.length ? `; ${g.missing.join('; ')}` : ''}.` });
		}
		if (c.kind === 'speedtest') {
			const s = await speedInfo(c, 1);
			return json({ message: s.latest ? `Works: the latest test ${speed(s.latest.down)} down, ${speed(s.latest.up)} up.` : 'Works, but there is no test yet.' });
		}
		if (c.kind === 'immich') {
			const i = await immichPhotos(c, '');
			return json({ message: `Works: Immich gave ${i.photos.length} photos at random.` });
		}
		if (c.kind === 'qbittorrent' || c.kind === 'transmission' || c.kind === 'sabnzbd') {
			const d = await downloadsInfo(c);
			const open = d.items.filter((x) => x.state !== 'seeding' && x.state !== 'done').length;
			return json({ message: `Works: ${d.app}, ${open ? `${open} unfinished` : 'nothing downloading'}${d.items.length > open ? `, ${d.items.length - open} done` : ''}.` });
		}
		if (c.kind === 'jellyfin') {
			const j = await jellyfinInfo(c, 5);
			return json({ message: `Works: ${j.server}, ${j.playing.length ? `${j.playing.length} playing now` : 'nothing playing now'}, ${j.latest.length} lately added.` });
		}
		if (c.kind === 'uptimekuma') {
			const k = await kumaInfo(c);
			const up = k.monitors.filter((m) => m.state === 'up').length;
			return json({ message: `Works: ${k.title || 'the status page'}, ${k.monitors.length} monitors (${up} up).` });
		}
		const s = await piholeStats(c);
		return json({ message: `Works: Pi-hole ${s.version}, ${s.total.toLocaleString('en-GB')} queries today.` });
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'It did not answer.');
	}
}
