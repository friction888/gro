// News's biggest stories (src/lib/server/news.ts): GET /api/news?kinds=[{"id":"regular","n":4,"span":"week",
// "places":["SE"],"first":1},…] (each kind: how many, day or week, its places, its number among the tile's labels).
// Never the internet in browser tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { knownPlace, NEWS_KINDS, type KindId } from '#lib/modules/feeds.js';
import { biggest, type Ask } from '#lib/server/news.js';

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No news (test)');
	let list: unknown = [];
	try {
		list = JSON.parse(url.searchParams.get('kinds') ?? '[]');
	} catch {
		error(400, 'Not a list of kinds.');
	}
	const asks: Ask[] = (Array.isArray(list) ? list : []).slice(0, NEWS_KINDS.length).flatMap((k) => {
		if (!NEWS_KINDS.some((x) => x.id === k?.id)) return [];
		const places = (Array.isArray(k.places) ? k.places : []).map(String).filter(knownPlace).slice(0, 10);
		return [{ id: k.id as KindId, n: Math.min(20, Math.max(1, Number(k.n) || 3)), span: k.span === 'day' ? 'day' : 'week', places, first: Number(k.first) || 0 }];
	});
	return json(await biggest(asks));
}
