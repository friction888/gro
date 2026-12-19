// The presets in New module's Tools & fun category.
import { oneCell } from '#lib/modules/simple/basics.js';
import type { Template } from '#lib/modules/simple/types.js';
import { escape } from '#lib/modules/simple/urls.js';

// LAN drop (owner's calls, 2026-10-12; src/lib/drops.ts, src/lib/server/drops.ts, the phone page /drop): text or a
// file from the desktop to the phone and back through gro; gone after `keep` hours.
export const landrop: Template = {
	id: 'landrop',
	name: 'LAN drop',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'keep', label: 'Drops go after', kind: 'range', min: 1, max: 168, step: 1, unit: ' h' },
		{ key: 'address', label: 'Address for the phone', kind: 'text', hint: 'Blank: gro finds it. Set it if the phone cannot open the QR code’s address, like http://192.168.1.2:4760 or your Tailscale name.' }
	],
	defaults: { keep: 24, address: '' },
	generate: () => ({ html: `<div class="drop">LAN drop</div>`, css: `.drop { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Dice (owner, 2026-10-19): the role-playing set, and its colour (a module colour; Auto the tile's Accent).
export const dice: Template = {
	...oneCell('dice', 'Dice'),
	fields: [
		{ key: 'sides', label: 'Die', kind: 'select', options: [['4', 'd4'], ['6', 'd6'], ['8', 'd8'], ['10', 'd10'], ['12', 'd12'], ['20', 'd20'], ['100', 'd100 (1 to 100, on a d10)']] },
		{ key: 'dieColour', label: 'Colour', kind: 'colour' }
	],
	defaults: { sides: '6', dieColour: '' }
};
// Passwords (owner, 2026-11-02; Passwords.svelte, rules in passwords.ts): a passphrase or a password, made in the browser.
export const passwordsKind: Template = {
	...oneCell('passwords', 'Passwords'),
	size: { w: 8, h: 4 },
	fields: [
		{ key: 'mode', label: 'Make', kind: 'select', options: [['phrase', 'Passphrase (random words)'], ['password', 'Password (characters)']] },
		{ key: 'words', label: 'Words', kind: 'range', min: 3, max: 10, step: 1, active: (v) => v.mode !== 'password' },
		{ key: 'sep', label: 'Between words', kind: 'select', options: [['-', 'Dash'], ['.', 'Dot'], ['_', 'Underscore'], ['space', 'Space']], active: (v) => v.mode !== 'password' },
		{ key: 'capitals', label: 'Capital first letters', kind: 'checkbox', active: (v) => v.mode !== 'password' },
		{ key: 'length', label: 'Length', kind: 'range', min: 8, max: 64, step: 1, active: (v) => v.mode === 'password' },
		{ key: 'symbols', label: 'Symbols', kind: 'checkbox', active: (v) => v.mode === 'password' }
	],
	defaults: { mode: 'phrase', words: 5, sep: '-', capitals: true, length: 20, symbols: true }
};

// Ask (owner, 2026-10-18; ask.ts, Ask.svelte, src/lib/server/ask.ts): quick questions to an AI, from one of the
// owner's AI connections (Ollama, Gemini, Claude or ChatGPT); the model from that service's own list.
export const ask: Template = {
	id: 'ask',
	name: 'Ask',
	size: { w: 10, h: 10 },
	fields: [
		{
			key: 'setup',
			label: 'Setting up',
			kind: 'help',
			intro: 'Ask needs an AI to answer, added in Settings → Connections. Ollama runs on your own computer: free and private, simpler answers. Gemini has a free tier (Google may use what you ask). Claude and ChatGPT cost a little per question through their API; a normal subscription (claude.ai, ChatGPT Plus) does not cover it.',
			steps: [
				['Ollama: install it, then run "ollama pull llama3.2" once. In gro: Connections → Kind Ollama, address http://localhost:11434 (from Docker: http://host.docker.internal:11434).', 'https://ollama.com/download'],
				['Gemini: Get API key in Google AI Studio, then Connections → Kind Gemini, paste it.', 'https://aistudio.google.com/apikey'],
				['Claude: an account at the Claude Console, add credit, Create Key; then Connections → Kind Claude, paste it.', 'https://console.anthropic.com/settings/keys'],
				['ChatGPT: an account at the OpenAI Platform, add credit, Create new secret key; then Connections → Kind ChatGPT, paste it.', 'https://platform.openai.com/api-keys'],
				['Test, Add, and pick it here under Answers from.']
			]
		},
		{ key: 'connection', label: 'Answers from', kind: 'connection', service: ['ollama', 'gemini', 'anthropic', 'openai'] },
		{ key: 'model', label: 'Model', kind: 'aimodel' },
		{ key: 'short', label: 'Short answers', kind: 'checkbox' },
		{ key: 'textSize', label: 'Text size', kind: 'range', min: 10, max: 20, unit: 'px' }
	],
	defaults: { connection: '', model: '', short: true, textSize: 13 },
	generate: () => ({ html: `<div class="ask">Ask</div>`, css: `.ask { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// QR handoff (owner, 2026-10-07; qr.ts, Qr.svelte): a link pasted on the tile as a QR code for the phone.
export const qr: Template = {
	id: 'qr',
	name: 'QR handoff',
	size: { w: 8, h: 10 },
	fields: [],
	defaults: { text: '' },
	generate: () => ({ html: `<div class="qr">QR handoff</div>`, css: `.qr { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Converter (owner's calls, 2026-10-07; convert.ts, Converter.svelte): currencies at the ECB's daily rates
// (frankfurter.dev, no key) and units, switched on the tile.
export const converter: Template = {
	id: 'converter',
	name: 'Converter',
	size: { w: 8, h: 6 },
	fields: [{ key: 'locale', label: 'Numbers written', kind: 'select', options: [['en-GB', 'English (1,234.5)'], ['sv-SE', 'Swedish (1 234,5)']] }],
	defaults: { mode: 'currency', amount: '100', cfrom: 'EUR', cto: 'SEK', kind: 'length', ufrom: 'in', uto: 'cm', locale: 'en-GB' },
	generate: () => ({ html: `<div class="converter">Converter</div>`, css: `.converter { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Special Characters (owner's list, 2026-10-09; chars.ts, SpecialChars.svelte): a click copies; the latest eight
// first. `recent` is the Latest list (JSON), saved from the tile.
// Words (owner, 2026-10-27): Translate, Dictionary, Synonyms, Rhymes, Word facts and Encyclopedia, each on or off; as
// tabs or all at once (Words.svelte; sources in words.ts).
const LANG_OPTIONS: [string, string][] = [
	['en', 'English'], ['sv', 'Swedish'], ['no', 'Norwegian'], ['da', 'Danish'], ['fi', 'Finnish'], ['is', 'Icelandic'], ['de', 'German'], ['nl', 'Dutch'], ['fr', 'French'], ['es', 'Spanish'],
	['pt', 'Portuguese'], ['it', 'Italian'], ['pl', 'Polish'], ['ru', 'Russian'], ['uk', 'Ukrainian'], ['el', 'Greek'], ['tr', 'Turkish'], ['ar', 'Arabic'], ['ja', 'Japanese'], ['zh', 'Chinese']
];
export const words: Template = {
	id: 'words',
	name: 'Words',
	size: { w: 10, h: 10 },
	fields: [
		{ key: 'lang', label: 'Language of the words', kind: 'select', options: LANG_OPTIONS },
		{ key: 'layout', label: 'Show', kind: 'select', options: [['tabs', 'Tabs'], ['all', 'All at once']] },
		{ key: 'translate', group: 'Shows', label: 'Translate', kind: 'checkbox' },
		{ key: 'to', group: 'Shows', label: 'Translate into', kind: 'select', options: LANG_OPTIONS, active: (v) => v.translate !== false },
		{ key: 'dictionary', group: 'Shows', label: 'Dictionary', kind: 'checkbox' },
		{ key: 'synonyms', group: 'Shows', label: 'Synonyms (thesaurus)', kind: 'checkbox' },
		{ key: 'rhymes', group: 'Shows', label: 'Rhymes (English words)', kind: 'checkbox' },
		{ key: 'facts', group: 'Shows', label: 'Word facts (said, forms, where it comes from)', kind: 'checkbox' },
		{ key: 'encyclopedia', group: 'Shows', label: 'Encyclopedia (Wikipedia)', kind: 'checkbox' }
	],
	defaults: { lang: 'en', to: 'sv', translate: true, dictionary: true, synonyms: true, rhymes: true, facts: true, encyclopedia: true, layout: 'tabs', word: '' },
	generate: () => ({ html: `<div class="w">Words</div>`, css: `.w { height: 100%; display: grid; place-items: center; }`, js: '' })
};

export const chars: Template = {
	id: 'chars',
	name: 'Special Characters',
	size: { w: 8, h: 6 },
	fields: [{ key: 'recent', label: 'Latest', hint: 'The characters copied last', kind: 'clear' }],
	defaults: { recent: '[]' },
	generate: () => ({ html: `<div class="chars">Special Characters</div>`, css: `.chars { height: 100%; display: grid; place-items: center; }`, js: '' })
};
