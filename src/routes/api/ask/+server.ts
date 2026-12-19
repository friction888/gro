// Ask through gro (src/lib/server/ask.ts): `GET ?models=<connection id>` the models it offers and the one Automatic
// picks; `POST { connection, model, messages, short }` the answer, streamed as plain text. Never an AI in the browser
// tests (they stub this route).
import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { AI_KINDS, type AiKind } from '#lib/modules/ask.js';
import { getConnection } from '#lib/server/connections.js';
import { ask, models } from '#lib/server/ask.js';

function aiConnection(id: string | null) {
	const c = id ? getConnection(id) : undefined;
	if (!c || !AI_KINDS.includes(c.kind as AiKind)) error(404, 'Pick where answers come from in Edit (add one in Settings → Connections first).');
	return c;
}

export async function GET({ url }) {
	if (process.env.GRO_TEST === '1') error(404, 'No AI (test)');
	const c = aiConnection(url.searchParams.get('models'));
	try {
		return json(await models(c));
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'It did not answer.');
	}
}

const Question = z.object({
	connection: z.string(),
	model: z.string().max(200).default(''),
	short: z.boolean().default(true),
	messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(20_000) })).min(1).max(40)
});

export async function POST({ request }) {
	if (process.env.GRO_TEST === '1') error(404, 'No AI (test)');
	const q = Question.safeParse(await request.json().catch(() => null));
	if (!q.success) error(400, 'That question is not right.');
	const c = aiConnection(q.data.connection);
	try {
		return new Response(await ask(c, q.data.model, q.data.messages, q.data.short), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'It did not answer.');
	}
}
