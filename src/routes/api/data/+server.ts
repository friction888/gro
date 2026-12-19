import { error } from '@sveltejs/kit';
import { INERT } from '#lib/server/inert.js';
import { fetchForModule } from '#lib/server/fetcher.js';

// Outside data for modules: gro fetches the address for them (see src/lib/server/fetcher.ts for the rules).
// GET /api/data?url=https://…&ttl=900000
export async function GET({ url }) {
	const target = url.searchParams.get('url');
	if (!target) error(400, 'No address given');
	const ttl = Number(url.searchParams.get('ttl') ?? 0);
	const r = await fetchForModule(target, Number.isFinite(ttl) ? ttl : 0);
	return new Response(r.body, {
		status: r.status,
		headers: { ...INERT, 'content-type': r.type, 'x-gro-cached': r.cached ? '1' : '0' }
	});
}
