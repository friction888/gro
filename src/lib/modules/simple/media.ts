// The presets in New module's Media category.
import { readKinds, readTopics } from '#lib/modules/feeds.js';
import { COUNTRIES, GENRES, LISTS } from '#lib/modules/movies.js';
import { LANGUAGES } from '#lib/modules/wiki.js';
import type { Template } from '#lib/modules/simple/types.js';

// News (was RSS Feed; renamed 2026-10-14) (owner's calls, 2026-10-05; rules in src/lib/modules/feeds.ts): kinds of
// news ticked (`kinds`: each with its How much, number and countries; `amount` only for kinds stored before) and headlines on topics from the countries picked,
// a topic matched as a whole phrase, in all news or music sites only; or a site's own feed.
// Show as Timeline, Sections or Front page (remade 2026-10-05; List and One at a time before).
export const feed: Template = {
	id: 'feed',
	name: 'News',
	size: { w: 12, h: 16 },
	fields: [
		{ key: 'topics', label: 'Topics', kind: 'topics' },
		{ key: 'span', label: 'Headlines from the last', kind: 'select', options: [['week', 'Week'], ['month', 'Month'], ['year', 'Year']] },
		{ key: 'style', label: 'Show as', kind: 'select', options: [['timeline', 'Timeline'], ['sections', 'Sections'], ['front', 'Front page']] },
		{ key: 'labels', label: 'Topic labels', kind: 'checkbox', active: (v) => readTopics(v.topics).length + readKinds(v.kinds).length > 1 && v.style !== 'sections' },
		{ key: 'details', label: 'Source and time', kind: 'checkbox' },
		{ key: 'textSize', label: 'Text size', kind: 'range', min: 10, max: 20, step: 1, unit: 'px' },
		{ key: 'openIn', label: 'Open articles in', hint: 'A gro window shows the article’s text and pictures (paywalled sites only their start)', kind: 'select', options: [['reader', 'A gro window'], ['new', 'A new tab'], ['same', 'This tab']] },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] }
	],
	defaults: { topics: '[]', countries: 'SE,GB,US', kinds: '{}', amount: 'all', span: 'month', style: 'timeline', labels: true, details: true, textSize: 13, openIn: 'reader', locale: 'en-GB' },
	generate: (v) => ({
		html: `<ol class="feed"></ol>`,
		css: `.feed { height: 100%; margin: 0; padding: 0 0 0 1.2em; overflow-y: auto; display: grid; gap: 0.6em; align-content: start; }\n.feed a { color: inherit; }`,
		js: `// The first topic's headlines from Google News (the Simple version matches whole phrases and mixes every topic).
const topic = ${JSON.stringify(readTopics(v.topics)[0]?.q ?? 'Manchester United')};
gro.fetch('https://news.google.com/rss/search?q=' + encodeURIComponent('"' + topic + '"') + '&hl=en-GB&gl=GB&ceid=GB:en', 900000).then((xml) => {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  document.querySelector('.feed').innerHTML = '';
  for (const item of [...doc.querySelectorAll('item')].slice(0, 20)) {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = item.querySelector('link').textContent; a.target = '_blank'; a.textContent = item.querySelector('title').textContent;
    li.append(a); document.querySelector('.feed').append(li);
  }
});`
	})
};

// YouTube (owner's calls, 2026-10-14; youtube.ts, YouTube.svelte, YouTubeField.svelte): the newest videos from the
// channels picked in Edit, as thumbnail cards; played in a gro window; hidden ones (`hidden`) never come back.
export const youtube: Template = {
	id: 'youtube',
	name: 'YouTube',
	size: { w: 12, h: 8 },
	fields: [
		{ key: 'channels', label: 'Channels', kind: 'channels' },
		{ key: 'textSize', label: 'Text size', kind: 'range', min: 10, max: 20, unit: 'px' },
		{ key: 'hidden', label: 'Hidden videos', hint: 'Videos taken off with ×', kind: 'clear' }
	],
	defaults: { channels: '[]', textSize: 13, hidden: '[]' },
	generate: () => ({ html: `<div class="youtube">YouTube</div>`, css: `.youtube { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Spotify (owner's calls, 2026-10-16; Spotify.svelte, rules in spotify.ts, gro's side in src/lib/server/spotify.ts):
// what plays on the owner's Spotify, its controls and volume, and the last 10 playlists played from.
export const spotify: Template = {
	id: 'spotify',
	name: 'Spotify',
	size: { w: 8, h: 12 },
	fields: [
		{
			key: 'setup',
			label: 'Setting up',
			kind: 'help',
			intro: 'Spotify needs an app of your own at Spotify for Developers (free, about five minutes, once). Playing, pausing, skipping and the volume need Spotify Premium; without it the tile only shows what plays.',
			steps: [
				['Log in at Spotify for Developers → Create app. Any name and description. Redirect URI: the address the Spotify tile shows. Tick Web API, and Save.', 'https://developer.spotify.com/dashboard'],
				['In your new app: Settings → copy the Client ID.'],
				['In gro: Settings → Connections → Kind Spotify, paste the Client ID as the key, Add.'],
				['On the Spotify tile: Log in to Spotify, and Agree.']
			]
		},
		{ key: 'recent', label: 'Recently played', kind: 'checkbox' },
		{ key: 'textSize', label: 'Text size', kind: 'range', min: 10, max: 20, unit: 'px' }
	],
	defaults: { recent: true, textSize: 13 },
	generate: () => ({ html: `<div class="spotify">Spotify</div>`, css: `.spotify { height: 100%; display: grid; place-items: center; }`, js: '' })
};

export const movies: Template = {
	id: 'movies',
	name: 'Movies',
	size: { w: 12, h: 12 },
	fields: [
		{
			key: 'setup',
			label: 'Setting up',
			kind: 'help',
			intro: 'Sorry, but Movies needs two free accounts, at OMDb and TMDB. That is where the scores, posters, cast and where to watch come from. About ten minutes, once.',
			steps: [
				['OMDb: choose FREE, give your email and click the link in the email it sends. The key is in that email.', 'https://www.omdbapi.com/apikey.aspx'],
				['TMDB: make an account, then Settings → API → request an API key (personal use). Copy the API Key.', 'https://www.themoviedb.org/signup'],
				['In gro: Settings → Connections → Kind OMDb, paste the key, Test, Add. Then the same for TMDB.']
			]
		},
		{ key: 'country', label: 'Where to watch in', kind: 'select', options: COUNTRIES },
		{ key: 'mixFrom', label: 'Mix from', hint: 'What Mix, shown on every load, is made of. None picked: all of them.', kind: 'chips', options: [...LISTS, ...GENRES] },
		{ key: 'textSize', label: 'Text size', kind: 'range', min: 10, max: 20, unit: 'px' }
	],
	defaults: { country: 'SE', mixFrom: '', textSize: 13 },
	generate: () => ({ html: `<div class="movies">Movies</div>`, css: `.movies { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Wikipedia (owner's calls, 2026-10-14; wiki.ts, Wikipedia.svelte): search; an article's opening section in the tile
// with a link to the whole; a few random articles as cards meanwhile. Wikipedia in `lang`.
export const wikipedia: Template = {
	id: 'wikipedia',
	name: 'Wikipedia',
	size: { w: 12, h: 12 },
	fields: [{ key: 'lang', label: 'Wikipedia in', kind: 'select', options: LANGUAGES }, { key: 'textSize', label: 'Text size', kind: 'range', min: 10, max: 20, unit: 'px' }],
	defaults: { lang: 'en', textSize: 13 },
	generate: () => ({ html: `<div class="wikipedia">Wikipedia</div>`, css: `.wikipedia { height: 100%; display: grid; place-items: center; }`, js: '' })
};
