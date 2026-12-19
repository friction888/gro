import { error, json } from '@sveltejs/kit';
import { answer, cache, connection } from '#lib/server/services/route.js';
import { downloadsAction, downloadsInfo } from '#lib/server/services/downloads.js';
import type { DownloadsInfo } from '#lib/modules/downloads.js';

// The Downloads module, from one of the owner's connections (qBittorrent, Transmission or SABnzbd).
// GET /api/downloads?c=<id> (kept 3 seconds, so a few tiles or tabs cost one request).
// POST { c, action: 'pause' | 'resume', id? }: one download, or all without an id.
const kept = cache<DownloadsInfo>(3_000);
const FAILED = 'The download app did not answer.';
const app = (id: unknown) =>
	connection(id, ['qbittorrent', 'transmission', 'sabnzbd'], 'downloads', 'a qBittorrent, Transmission or SABnzbd');

export async function GET({ url }) {
	const c = app(url.searchParams.get('c'));
	return json(await answer(FAILED, () => kept.get(c.id, () => downloadsInfo(c))));
}

export async function POST({ request }) {
	const body = await request.json().catch(() => null);
	const c = app(body?.c);
	const action = body?.action;
	if (action !== 'pause' && action !== 'resume') error(400, 'pause or resume');
	await answer(FAILED, () => downloadsAction(c, action, body?.id ? String(body.id) : undefined));
	kept.drop(c.id);
	return json({ ok: true });
}
