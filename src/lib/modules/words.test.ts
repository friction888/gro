import { describe, expect, it } from 'vitest';
import { factsSource, plain, readDatamuse, readDefinitions, readFacts, readSection, readSummary, readTranslation, translateUrl, wikitextSynonyms } from './words';

describe('Words', () => {
	it('reads Wiktionary definitions in the chosen language, as plain text', () => {
		const json = { sv: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'a <a href="/wiki/dog">dog</a>, a hound', parsedExamples: [{ example: 'Hon har en <b>hund</b>.' }] }, { definition: '' }] }], da: [] };
		expect(readDefinitions(json, 'sv')).toEqual([{ pos: 'Noun', defs: [{ text: 'a dog, a hound', example: 'Hon har en hund.' }] }]);
		expect(readDefinitions(json, 'de')).toEqual([]);
		expect(readDefinitions({ nb: [{ partOfSpeech: 'Noun', definitions: [{ definition: 'dog' }] }] }, 'no')[0]!.pos).toBe('Noun'); // Norwegian is Bokmål's key
	});
	it('finds the language\'s section by its heading', () => {
		const json = { parse: { sections: [{ toclevel: 1, line: 'Danish', index: '6' }, { toclevel: 2, line: 'Swedish', index: '9' }, { toclevel: 1, line: 'Swedish', index: '72' }] } };
		expect(readSection(json, 'sv')).toBe('72');
		expect(readSection(json, 'fi')).toBe(null);
	});
	it('keeps only what Word facts shows from a section', () => {
		const wt = ['==Swedish==', '', '===Etymology===', 'From {{inh|sv|gmq-osw|hunder}}.', '', '===Pronunciation===', '* {{IPA|sv|/hɵnd/}}', '', '===Noun===', '{{sv-noun|c}}', '', '# a [[dog]]', '', '====Declension====', '{{sv-decl-noun}}'].join('\n');
		expect(factsSource(wt)).toBe(['==Swedish==', '', '===Etymology===', 'From {{inh|sv|gmq-osw|hunder}}.', '', '===Pronunciation===', '* {{IPA|sv|/hɵnd/}}', '', '===Noun===', '{{sv-noun|c}}'].join('\n'));
	});
	it('reads the rendered facts: pronunciation, origin and forms', () => {
		const html = '<div class="mw-heading mw-heading3"><h3 id="Etymology">Etymology</h3></div><p>From Old Swedish <i>hunder</i><sup>[1]</sup>.</p><div class="mw-heading mw-heading3"><h3 id="Pronunciation">Pronunciation</h3></div><ul><li><span class="IPA nowrap">/hɵnd/</span></li></ul><div class="mw-heading"><h3>Noun</h3></div><p><span class="headword-line"><strong>hund</strong>&#160;<span class="gender"><abbr>c</abbr></span></span> </p>';
		expect(readFacts({ parse: { text: html } })).toEqual({ ipa: ['/hɵnd/'], origin: 'From Old Swedish hunder.', forms: ['hund c'] });
	});
	it('finds other languages\' synonyms in the wikitext', () => {
		expect(wikitextSynonyms('# a dog\n#: {{syn|sv|byracka|vovve<q:childish>|q1=x}}\n====Synonyms====\n* {{l|sv|jycke}}\n')).toEqual(['byracka', 'vovve', 'jycke']);
	});
	it('reads Datamuse, MyMemory and Wikipedia', () => {
		expect(readDatamuse([{ word: 'sappy' }, { word: 'snappy' }, {}])).toEqual(['sappy', 'snappy']);
		expect(readTranslation({ responseStatus: 200, responseData: { translatedText: 'hunden är glad' } })).toEqual({ text: 'hunden är glad' });
		expect(readTranslation({ responseStatus: 429, responseDetails: 'YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY' })).toEqual({ problem: 'YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY' });
		expect(translateUrl('the dog', 'en', 'sv')).toBe('https://api.mymemory.translated.net/get?q=the%20dog&langpair=en|sv');
		expect(readSummary({ title: 'Hund', extract: 'Hund är…', content_urls: { desktop: { page: 'https://sv.wikipedia.org/wiki/Hund' } } })).toEqual({ title: 'Hund', extract: 'Hund är…', url: 'https://sv.wikipedia.org/wiki/Hund' });
		expect(readSummary({ type: 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found' })).toBe(null);
		expect(plain('a &amp; b&#160;c')).toBe('a & b c');
	});
});

describe('Words, more', () => {
	it('leaves styles out of plain text', async () => {
		const { plain } = await import('./words');
		expect(plain('From <style>.mw-parser-output .etytree{width:1px}</style>Old Norse <i>hundr</i>')).toBe('From Old Norse hundr');
	});
});
