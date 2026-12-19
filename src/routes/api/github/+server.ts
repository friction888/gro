import { json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { githubInfo } from '#lib/server/services/github.js';
import { readRepoList } from '#lib/modules/github.js';

// The GitHub module, from one of the owner's connections. GET /api/github?c=<id>&repos=<owner/name,…> (kept 5 minutes:
// about a dozen questions to GitHub each time, of its 5000 an hour).
const kept = cache<unknown>(5 * 60_000);

export async function GET({ url }) {
	const c = connection(url.searchParams.get('c'), 'github', 'GitHub');
	const names = readRepoList((url.searchParams.get('repos') ?? '').split(',').join('\n')).slice(0, 12);
	return json(await answer('GitHub did not answer.', () => kept.get(`${c.id}|${names.join(',')}`, () => githubInfo(c, names))));
}
