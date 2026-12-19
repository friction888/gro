// Words (owner, 2026-10-27): Translate, Dictionary, Synonyms, Rhymes, Word facts and Encyclopedia in one module, each
// switched on or off in Edit. Free sources without a key, through gro's server (/api/data): Wiktionary (definitions in
// any language; word facts and other languages' synonyms from its page), Datamuse (English synonyms and rhymes),
// MyMemory (translation) and Wikipedia (the summary). Pure: addresses built and answers read.

/** Languages: code (Wikipedia, MyMemory), the name Wiktionary heads its section with, and its key in Wiktionary's definitions. */
export const LANGS: [code: string, name: string, wikt: string][] = [
	['en', 'English', 'en'], ['sv', 'Swedish', 'sv'], ['no', 'Norwegian Bokmål', 'nb'], ['da', 'Danish', 'da'], ['fi', 'Finnish', 'fi'],
	['is', 'Icelandic', 'is'], ['de', 'German', 'de'], ['nl', 'Dutch', 'nl'], ['fr', 'French', 'fr'], ['es', 'Spanish', 'es'],
	['pt', 'Portuguese', 'pt'], ['it', 'Italian', 'it'], ['pl', 'Polish', 'pl'], ['ru', 'Russian', 'ru'], ['uk', 'Ukrainian', 'uk'],
	['el', 'Greek', 'el'], ['tr', 'Turkish', 'tr'], ['ar', 'Arabic', 'ar'], ['ja', 'Japanese', 'ja'], ['zh', 'Chinese', 'zh']
];
const lang = (code: string) => LANGS.find(([c]) => c === code) ?? LANGS[0]!;
export const langName = (code: string) => (code === 'no' ? 'Norwegian' : lang(code)[1]);

export type Part = 'translate' | 'dictionary' | 'synonyms' | 'rhymes' | 'facts' | 'encyclopedia';
export const PARTS: [part: Part, label: string][] = [
	['translate', 'Translate'], ['dictionary', 'Dictionary'], ['synonyms', 'Synonyms'], ['rhymes', 'Rhymes'], ['facts', 'Word facts'], ['encyclopedia', 'Encyclopedia']
];

const WIKT = 'https://en.wiktionary.org';
const enc = encodeURIComponent;

/** HTML to plain text: tags out, the common entities read. */
export function plain(html: string): string {
	return html
		.replace(/<(style|script)[\s\S]*?<\/\1>/g, '') // an etymology tree brings its own styles
		.replace(/<[^>]+>/g, '')
		.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
		.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" })[e] ?? '')
		.replace(/\s+/g, ' ')
		.trim();
}

// ---- Dictionary: Wiktionary's definitions, every language on one page ----
export const definitionUrl = (word: string) => `${WIKT}/api/rest_v1/page/definition/${enc(word.trim())}`;
export type Sense = { pos: string; defs: { text: string; example?: string }[] };
/** The senses in `code`'s language (the definitions are in English, as Wiktionary writes them). */
export function readDefinitions(json: unknown, code: string): Sense[] {
	const list = (json as Record<string, unknown> | null)?.[lang(code)[2]];
	if (!Array.isArray(list)) return [];
	return list
		.map((s: any): Sense => ({
			pos: String(s?.partOfSpeech ?? ''),
			defs: (Array.isArray(s?.definitions) ? s.definitions : [])
				.map((d: any) => ({ text: plain(String(d?.definition ?? '')), example: d?.parsedExamples?.[0]?.example ? plain(String(d.parsedExamples[0].example)) : undefined }))
				.filter((d: { text: string }) => d.text)
				.slice(0, 8)
		}))
		.filter((s) => s.defs.length);
}

// ---- Word facts and other languages' synonyms: the language's own section of the Wiktionary page ----
export const sectionsUrl = (word: string) => `${WIKT}/w/api.php?action=parse&page=${enc(word.trim())}&prop=sections&format=json&formatversion=2&redirects=1`;
/** The number of `code`'s language section on the page, or null when the word has none in that language. */
export function readSection(json: unknown, code: string): string | null {
	const sections = (json as { parse?: { sections?: { toclevel: number; line: string; index: string }[] } } | null)?.parse?.sections ?? [];
	return sections.find((s) => s.toclevel === 1 && s.line === lang(code)[1])?.index ?? null;
}
export const wikitextUrl = (word: string, section: string) => `${WIKT}/w/api.php?action=parse&page=${enc(word.trim())}&section=${enc(section)}&prop=wikitext&format=json&formatversion=2&redirects=1`;
export const readWikitext = (json: unknown) => String((json as { parse?: { wikitext?: string } } | null)?.parse?.wikitext ?? '');

/** Only what Word facts shows, from a language section's wikitext: its heading, Etymology, Pronunciation and each
 * part of speech's heading and headword line (where the forms are). Kept short, as it travels in an address. */
export function factsSource(wikitext: string, max = 3000): string {
	const lines = wikitext.split('\n');
	const out: string[] = [];
	let keep = false;
	let pos = false;
	for (const line of lines) {
		const head = line.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);
		if (head) {
			const name = head[2]!;
			keep = /^(Etymology|Pronunciation)/.test(name) || head[1]!.length === 2;
			pos = !keep && /^(Noun|Verb|Adjective|Adverb|Pronoun|Preposition|Conjunction|Interjection|Numeral|Proper noun|Article|Determiner|Particle)$/.test(name);
			if (keep || pos) out.push(line);
			continue;
		}
		if (keep) out.push(line);
		else if (pos && /^\{\{/.test(line)) (out.push(line), (pos = false)); // its headword line only
	}
	return out.join('\n').slice(0, max);
}
/** Wiktionary renders the bits on their own, as the word's page in its Wiktionary: section: the forms are built from
 * the page name, which is still the word there, while under the real page its etymology templates look at that
 * page's first language and answer with errors. */
export const renderUrl = (word: string, source: string) =>
	`${WIKT}/w/api.php?action=parse&title=${enc(`Wiktionary:${word.trim()}`)}&contentmodel=wikitext&prop=text&format=json&formatversion=2&disablelimitreport=1&disableeditsection=1&text=${enc(source)}`;
export type Facts = { ipa: string[]; origin: string; forms: string[] };
/** Pronunciations, where the word comes from and its forms (each part of speech's headword line), from the render. */
export function readFacts(json: unknown): Facts {
	const html = String((json as { parse?: { text?: string } } | null)?.parse?.text ?? '');
	const ipa = [...new Set([...html.matchAll(/<span class="IPA[^"]*">([^<]+)<\/span>/g)].map((m) => plain(m[1]!)))].slice(0, 4);
	const ety = html.match(/id="Etymology[^"]*"[\s\S]*?<\/div>([\s\S]*?)(?=<div class="mw-heading|$)/);
	const origin = ety ? plain(ety[1]!.replace(/<sup[\s\S]*?<\/sup>/g, '')) : '';
	const forms = [...html.matchAll(/<span class="headword-line">([\s\S]*?)<\/span>\s*<\/p>/g)].map((m) => plain(m[1]!)).filter(Boolean).slice(0, 4);
	return { ipa, origin: origin.length > 600 ? `${origin.slice(0, 600)}…` : origin, forms };
}
/** Synonyms written in a language section ({{syn|sv|byracka|vovve}} and the Synonyms lists' {{l|sv|…}}). */
export function wikitextSynonyms(wikitext: string): string[] {
	const words: string[] = [];
	for (const m of wikitext.matchAll(/\{\{syn\|[a-z-]+\|([^}]+)\}\}/g)) words.push(...m[1]!.split('|').filter((p) => !p.includes('=') && !p.startsWith('Thesaurus:')));
	const list = wikitext.match(/={3,6}\s*Synonyms\s*={3,6}\n([\s\S]*?)(?=\n=|$)/);
	if (list) for (const m of list[1]!.matchAll(/\{\{l\|[a-z-]+\|([^}|]+)/g)) words.push(m[1]!);
	return [...new Set(words.map((w) => w.replace(/<[^>]*>/g, '').trim()).filter(Boolean))].slice(0, 30);
}

// ---- English synonyms and rhymes: Datamuse ----
export const datamuseUrl = (kind: 'syn' | 'rhy', word: string) => `https://api.datamuse.com/words?rel_${kind}=${enc(word.trim().toLowerCase())}&max=40`;
export const readDatamuse = (json: unknown): string[] => (Array.isArray(json) ? json.map((w) => String(w?.word ?? '')).filter(Boolean) : []);

// ---- Translate: MyMemory ----
export const translateUrl = (text: string, from: string, to: string) => `https://api.mymemory.translated.net/get?q=${enc(text.trim())}&langpair=${enc(from)}|${enc(to)}`;
/** The translation, or why there is none (MyMemory answers 200 with its own status, such as a used-up day). */
export function readTranslation(json: unknown): { text: string } | { problem: string } {
	const j = json as { responseStatus?: number | string; responseDetails?: string; responseData?: { translatedText?: string } } | null;
	const text = plain(String(j?.responseData?.translatedText ?? ''));
	if (Number(j?.responseStatus) !== 200 || !text) return { problem: j?.responseDetails ? String(j.responseDetails) : 'No translation came back.' };
	return { text };
}

// ---- Encyclopedia: Wikipedia's summary ----
export const summaryUrl = (code: string, word: string) => `https://${code}.wikipedia.org/api/rest_v1/page/summary/${enc(word.trim().replace(/ /g, '_'))}?redirect=true`;
export type Summary = { title: string; extract: string; url: string };
export function readSummary(json: unknown): Summary | null {
	const j = json as { title?: string; extract?: string; type?: string; content_urls?: { desktop?: { page?: string } } } | null;
	if (!j?.extract || j.type === 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found') return null;
	return { title: String(j.title ?? ''), extract: String(j.extract), url: String(j.content_urls?.desktop?.page ?? '') };
}
