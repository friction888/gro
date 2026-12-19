import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { dockerInfo, type DockerInfo } from '#lib/server/services/docker.js';

// The containers for the Docker module, from one of the owner's connections. Kept 10 seconds, so a few
// modules or tabs cost one request. GET /api/docker?c=<connection id>
const kept = cache<DockerInfo>(10_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'docker', 'Docker');
	return json(await answer('Docker did not answer.', () => kept.get(c.id, () => dockerInfo(c))));
}
