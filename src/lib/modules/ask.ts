// Ask (owner, 2026-10-18): quick questions to an AI, from Ollama (on the owner's own machine, free and private),
// Gemini (a free tier with limits; Google may use what is asked), Claude or ChatGPT (paid per question through their
// API; a normal subscription does not cover it). gro's server asks (src/lib/server/ask.ts) and the key stays there.
// These are the rules both sides share. Pure.

export const AI_KINDS = ['ollama', 'gemini', 'anthropic', 'openai'] as const;
export type AiKind = (typeof AI_KINDS)[number];
export type Message = { role: 'user' | 'assistant'; content: string };

/** What gro tells the AI first: short answers unless asked for more. */
export const system = (short: boolean) =>
	short
		? 'You answer quick questions on a dashboard. Be brief: a sentence or a few, a short list at most, unless asked for more. No preamble.'
		: 'You answer questions on a dashboard. Be clear and to the point.';

/** The text in one line of a streamed answer ('' when it has none). Claude, ChatGPT and Gemini send lines
 * "data: {…}"; Ollama sends a JSON object per line. */
export function chunkText(kind: AiKind, line: string): string {
	const raw = kind === 'ollama' ? line.trim() : line.startsWith('data:') ? line.slice(5).trim() : '';
	if (!raw || raw === '[DONE]') return '';
	let j: any;
	try {
		j = JSON.parse(raw);
	} catch {
		return '';
	}
	if (kind === 'ollama') return typeof j?.message?.content === 'string' ? j.message.content : '';
	if (kind === 'anthropic') return j?.type === 'content_block_delta' && typeof j.delta?.text === 'string' ? j.delta.text : '';
	if (kind === 'openai') return typeof j?.choices?.[0]?.delta?.content === 'string' ? j.choices[0].delta.content : '';
	const parts = j?.candidates?.[0]?.content?.parts;
	return Array.isArray(parts) ? parts.map((p: { text?: unknown }) => (typeof p?.text === 'string' ? p.text : '')).join('') : '';
}

/** An error the service sent, in its own words when it gave any. */
export function errorText(body: string): string {
	try {
		const j = JSON.parse(body);
		const m = j?.error?.message ?? j?.error ?? j?.message;
		return typeof m === 'string' ? m : '';
	} catch {
		return '';
	}
}

/** The models worth offering for questions, from a service's own list (ChatGPT's and Gemini's lists hold models
 * for pictures, speech and more). */
export function chatModels(kind: AiKind, ids: string[]): string[] {
	if (kind === 'openai') return ids.filter((id) => /^(gpt-|o\d|chatgpt)/.test(id) && !/audio|realtime|tts|transcribe|image|search|embedding|instruct/.test(id));
	if (kind === 'gemini') return ids.filter((id) => /^gemini/.test(id) && !/image|tts|live|embedding|audio/.test(id));
	return ids;
}

/** Automatic: a fast, cheap model for quick questions (the services list their newest first; Ollama's first). */
export function autoModel(kind: AiKind, ids: string[]): string {
	const prefer: Record<AiKind, RegExp | null> = { ollama: null, anthropic: /haiku/, openai: /mini/, gemini: /flash(?!.*(lite|thinking|exp|preview))/ };
	const p = prefer[kind];
	// Not a model made to drop its safeguards (Ollama names them so): those only when picked in Edit.
	const plain = ids.filter((id) => !/uncensored|abliterated|nsfw|noromaid/i.test(id));
	return (p && plain.find((id) => p.test(id))) || plain[0] || ids[0] || '';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Inline: `code`, **bold**, *italic*, [words](https://…). On text already escaped. */
const inline = (s: string) =>
	s
		.replace(/`([^`]+)`/g, '<code>$1</code>')
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<em>$2</em>')
		.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

/** An answer (Markdown, as AIs write) as safe HTML: everything escaped first, then paragraphs, headings, lists,
 * code blocks and the inline marks above. Nothing the AI writes can become a tag of its own. */
export function answerHtml(md: string): string {
	const out: string[] = [];
	let list: 'ul' | 'ol' | null = null;
	let para: string[] = [];
	const flush = () => {
		if (para.length) out.push(`<p>${inline(para.join('<br>'))}</p>`);
		para = [];
	};
	const endList = () => {
		if (list) out.push(`</${list}>`);
		list = null;
	};
	const lines = esc(md).split('\n');
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]!;
		if (/^\s*```/.test(line)) {
			flush(), endList();
			const code: string[] = [];
			while (++i < lines.length && !/^\s*```/.test(lines[i]!)) code.push(lines[i]!);
			out.push(`<pre><code>${code.join('\n')}</code></pre>`);
			continue;
		}
		const h = /^\s*#{1,6}\s+(.*)$/.exec(line);
		const ul = /^\s*[-*+]\s+(.*)$/.exec(line);
		const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
		if (h) (flush(), endList(), out.push(`<p><strong>${inline(h[1]!)}</strong></p>`));
		else if (ul || ol) {
			flush();
			const want = ul ? 'ul' : 'ol';
			if (list !== want) (endList(), out.push(`<${want}>`), (list = want));
			out.push(`<li>${inline((ul ?? ol)![1]!)}</li>`);
		} else if (!line.trim()) (flush(), endList());
		else (endList(), para.push(line));
	}
	flush(), endList();
	return out.join('');
}
