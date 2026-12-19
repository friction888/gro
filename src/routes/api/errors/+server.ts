import { appendFileSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

// Errors on the page (owner, 2026-11-16: bugs that came and went before anyone could look): the page sends each one
// here (src/hooks.client.ts) and it is written as a line of JSON to errors.log next to the database (another
// database, the tests' or the preview's, keeps its own file). Kept under 512 KB: past that, the newest half stays.
// POST /api/errors  { message, stack?, where?, page? }  →  204
const DB = process.env.DATABASE_PATH ?? 'data/gro.db';
const LOG = DB === ':memory:' ? '' : join(dirname(DB), basename(DB) === 'gro.db' ? 'errors.log' : `errors-${basename(DB, '.db')}.log`);
const MAX = 512 * 1024;
const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined);

export async function POST({ request }) {
	const raw = (await request.text()).slice(0, 16_000);
	let v: Record<string, unknown> = {};
	try {
		v = JSON.parse(raw);
	} catch {
		return new Response('Not JSON', { status: 400 });
	}
	const line = { at: new Date().toISOString(), message: cut(v.message, 1000) ?? '?', where: cut(v.where, 100), page: cut(v.page, 300), stack: cut(v.stack, 4000) };
	if (LOG) {
		try {
			if ((statSync(LOG, { throwIfNoEntry: false })?.size ?? 0) > MAX) writeFileSync(LOG, readFileSync(LOG, 'utf8').slice(-MAX / 2).replace(/^[^\n]*\n/, ''));
			appendFileSync(LOG, JSON.stringify(line) + '\n');
		} catch {
			// a full disk or a read-only folder: the page carries on either way
		}
	}
	return new Response(null, { status: 204 });
}
