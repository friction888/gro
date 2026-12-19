// Ask, gro's side (owner, 2026-10-18; rules in src/lib/modules/ask.ts): the owner's AI connection (Ollama, Gemini,
// Claude or ChatGPT) is asked here and the answer streamed back to the tile as plain text; keys never leave the
// server. Ollama is at an address the owner gave (the home network allowed, as for other services); the others have
// fixed addresses.
import { autoModel, chatModels, chunkText, errorText, system, type AiKind, type Message } from '#lib/modules/ask.js';
import type { Connection } from '#lib/server/connections.js';

const NAMES: Record<AiKind, string> = { ollama: 'Ollama', gemini: 'Gemini', anthropic: 'Claude', openai: 'ChatGPT' };
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

async function failed(res: Response, kind: AiKind): Promise<never> {
	const said = errorText(await res.text().catch(() => ''));
	if (res.status === 401 || res.status === 403) throw new Error(`${NAMES[kind]} did not accept the key (Settings → Connections).${said ? ' ' + said : ''}`);
	if (res.status === 429) throw new Error(`${NAMES[kind]} says too many questions for now (or no credit left).${said ? ' ' + said : ''}`);
	throw new Error(said ? `${NAMES[kind]}: ${said}` : `${NAMES[kind]} did not answer (${res.status}).`);
}

/** The models a connection can answer with, and the one Automatic picks. */
export async function models(c: Connection): Promise<{ models: string[]; auto: string }> {
	const kind = c.kind as AiKind;
	const signal = AbortSignal.timeout(8_000);
	let ids: string[] = [];
	if (kind === 'ollama') {
		const res = await fetch(`${c.url}/api/tags`, { signal }).catch(() => null);
		if (!res) throw new Error(`gro cannot reach Ollama at ${c.url}. Is it running? From Docker, use http://host.docker.internal:11434.`);
		if (!res.ok) await failed(res, kind);
		ids = ((await res.json())?.models ?? []).map((m: { name: string }) => m.name);
		if (!ids.length) throw new Error('Ollama has no models yet: run "ollama pull llama3.2" on its computer.');
	} else if (kind === 'anthropic') {
		const res = await fetch('https://api.anthropic.com/v1/models?limit=100', { signal, headers: { 'x-api-key': c.secret, 'anthropic-version': '2023-06-01' } });
		if (!res.ok) await failed(res, kind);
		ids = ((await res.json())?.data ?? []).map((m: { id: string }) => m.id);
	} else if (kind === 'openai') {
		const res = await fetch('https://api.openai.com/v1/models', { signal, headers: { authorization: `Bearer ${c.secret}` } });
		if (!res.ok) await failed(res, kind);
		ids = ((await res.json())?.data ?? []).map((m: { id: string; created: number }) => m).sort((a: { created: number }, b: { created: number }) => b.created - a.created).map((m: { id: string }) => m.id);
	} else {
		const res = await fetch(`${GEMINI}/models?pageSize=200&key=${encodeURIComponent(c.secret)}`, { signal });
		if (!res.ok) await failed(res, kind);
		ids = ((await res.json())?.models ?? [])
			.filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes('generateContent'))
			.map((m: { name: string }) => m.name.replace(/^models\//, ''))
			.reverse(); // Google lists the oldest first
	}
	const list = chatModels(kind, ids);
	return { models: list, auto: autoModel(kind, list) };
}

/** The request that asks `kind` with the conversation, streaming. */
function request(c: Connection, kind: AiKind, model: string, messages: Message[], short: boolean): [string, RequestInit] {
	const json = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
	if (kind === 'ollama') return [`${c.url}/api/chat`, json({ model, stream: true, messages: [{ role: 'system', content: system(short) }, ...messages] })];
	if (kind === 'anthropic') return ['https://api.anthropic.com/v1/messages', json({ model, stream: true, max_tokens: short ? 1024 : 4096, system: system(short), messages }, { 'x-api-key': c.secret, 'anthropic-version': '2023-06-01' })];
	if (kind === 'openai') return ['https://api.openai.com/v1/chat/completions', json({ model, stream: true, messages: [{ role: 'system', content: system(short) }, ...messages] }, { authorization: `Bearer ${c.secret}` })];
	return [
		`${GEMINI}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(c.secret)}`,
		json({ systemInstruction: { parts: [{ text: system(short) }] }, contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) })
	];
}

/** Ask, and give the answer as a stream of text as it comes. Throws (before streaming) when the service refuses. */
export async function ask(c: Connection, model: string, messages: Message[], short: boolean): Promise<ReadableStream<Uint8Array>> {
	const kind = c.kind as AiKind;
	const use = model || (await models(c)).auto;
	if (!use) throw new Error(`${NAMES[kind]} offers no model to ask.`);
	const [url, init] = request(c, kind, use, messages, short);
	const res = await fetch(url, { ...init, signal: AbortSignal.timeout(180_000) }).catch(() => null);
	if (!res) throw new Error(`gro cannot reach ${NAMES[kind]}.`);
	if (!res.ok || !res.body) await failed(res, kind);
	const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
	const encode = new TextEncoder();
	let rest = '';
	return new ReadableStream({
		// Reads until it has text to give: a pull that gives nothing is not asked again.
		async pull(out) {
			for (;;) {
				const { value, done } = await reader.read();
				if (done) {
					const last = chunkText(kind, rest);
					if (last) out.enqueue(encode.encode(last));
					return out.close();
				}
				const lines = (rest + value).split('\n');
				rest = lines.pop() ?? '';
				const text = lines.map((l) => chunkText(kind, l)).join('');
				if (text) return out.enqueue(encode.encode(text));
			}
		},
		cancel: () => reader.cancel()
	});
}
