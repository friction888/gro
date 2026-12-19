// The presets in New module's Today category.
import { CURRENCIES } from '#lib/modules/bills.js';
import { ZONES } from '#lib/modules/clocktime.js';
import { FONTS } from '#lib/theme.js';
import type { Template } from '#lib/modules/simple/types.js';
import { escape } from '#lib/modules/simple/urls.js';

// Time past (owner's call, 2026-10-03): how much of the day, week, month and year has gone, as Bars or
// Rings (src/lib/modules/timepast.ts).
export const timepast: Template = {
	id: 'timepast',
	size: { w: 8, h: 6 },
	name: 'Time past',
	fields: [
		{ key: 'day', group: 'Shows', label: 'Day', kind: 'checkbox' },
		{ key: 'week', group: 'Shows', label: 'Week', kind: 'checkbox' },
		{ key: 'month', group: 'Shows', label: 'Month', kind: 'checkbox' },
		{ key: 'year', group: 'Shows', label: 'Year', kind: 'checkbox' },
		{ key: 'style', group: 'Look', label: 'Show as', kind: 'select', options: [['rings', 'Rings'], ['bars', 'Bars']] },
		{ key: 'face', group: 'Look', label: 'On a 1 × 1 tile', hint: 'One ring; a click shows them all', kind: 'select', options: [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']] },
		{ key: 'onRing', group: 'Look', label: 'Text on the rings', kind: 'checkbox', active: (v) => v.style !== 'bars' },
		{ key: 'barColour', group: 'Look', label: 'Colour', kind: 'colour' },
		{ key: 'locale', group: 'Look', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] }
	],
	defaults: { style: 'rings', face: 'day', onRing: false, day: true, week: true, month: true, year: true, locale: 'en-GB', barColour: '' },
	generate: () => ({
		html: `<div class="past"></div>`,
		css: `.past { height: 100%; display: grid; place-items: center; font-variant-numeric: tabular-nums; }`,
		js: `const d = new Date(), a = new Date(d.getFullYear(), 0, 1), b = new Date(d.getFullYear() + 1, 0, 1);
document.querySelector('.past').textContent = Math.floor(((d - a) / (b - a)) * 100) + '% of the year';`
	})
};

// Timer (owner's calls, 2026-10-03; rules in src/lib/modules/countdown.ts): the length is typed on the tile
// itself, Start, the time counting down inside a ring (Circle) or a frame the tile's shape (Square) that fills,
// a soft chime when done; the Name shows
// under the time. `endsAt` is the running timer's end (saved, so every open gro tab shows it); 0 when
// stopped. `seconds`: the length last set on the tile.
// Countdown merged back in (owner, 2026-11-16): **Counts down** Minutes (the timer) or To a date (Countdown.svelte,
// the days to one date, big; Every year for birthdays and Christmas), one kind again.
export const timer: Template = {
	id: 'timer',
	name: 'Timer',
	size: { w: 8, h: 6 },
	fields: [
		{ key: 'counts', label: 'Counts down', kind: 'select', options: [['minutes', 'Minutes'], ['date', 'To a date']] },
		{ key: 'shape', label: 'Shape', kind: 'select', options: [['circle', 'Circle'], ['square', 'Square']], active: (v) => v.counts !== 'date' },
		{ key: 'sound', label: 'Chime when time is up', kind: 'checkbox', active: (v) => v.counts !== 'date' },
		{ key: 'date', label: 'Date', kind: 'date', active: (v) => v.counts === 'date' },
		{ key: 'yearly', label: 'Every year (birthdays, Christmas)', kind: 'checkbox', active: (v) => v.counts === 'date' },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'ringColour', label: 'Colour', kind: 'colour' }
	],
	defaults: { counts: 'minutes', title: '', seconds: 600, shape: 'circle', sound: true, date: '', yearly: false, locale: 'en-GB', ringColour: '', endsAt: 0 },
	generate: (v) => ({
		html: `<div class="timer">${escape(String(Math.round(Number(v.seconds ?? 600) / 60)))}:00</div>`,
		css: `.timer { height: 100%; display: grid; place-items: center; font-size: calc(min(var(--w), var(--h)) * 0.22); font-variant-numeric: tabular-nums; }`,
		js: ''
	})
};

// Calendar (owner's call, 2026-10-03): the month, with dots on days that have events (click a day for them),
// the next ones listed if Upcoming is on, from a calendar link (.ics) read on gro's server (/api/calendar). Weeks start on Monday.
export const calendar: Template = {
	id: 'calendar',
	size: { w: 8, h: 6 },
	name: 'Calendar',
	fields: [
		{ key: 'url', label: 'Calendar link (.ics or webcal://)', kind: 'text' },
		// Sonarr's episodes and Radarr's films on their days (owner, 2026-10-26; arr.ts, /api/arr).
		{ key: 'sonarr', label: 'Sonarr (episodes)', kind: 'connection', service: 'sonarr' },
		{ key: 'radarr', label: 'Radarr (films)', kind: 'connection', service: 'radarr' },
		{
			key: 'linkHelp',
			label: 'Finding your calendar link',
			kind: 'help',
			intro: 'The easy way, two minutes: most calendars give a private link that gro can read (only read). Paste it above. A link shows the events, but not the colours you give single events in Google Calendar (for those, see Advanced below).',
			steps: [
				['Google Calendar (on a computer): Settings ⚙ → under Settings for my calendars, click your calendar → Integrate calendar → Secret address in iCal format: copy it. Each calendar has its own.', 'https://calendar.google.com/calendar/r/settings'],
				['iCloud (Apple Calendar): on the Mac, Calendar → right-click the calendar → Share Calendar → Public Calendar: copy the webcal:// link. On iPhone: Calendars → ⓘ → Public Calendar → Share Link.'],
				['Outlook.com: Settings → Calendar → Shared calendars → Publish a calendar: pick it, Can view all details → Publish, then copy the ICS link.', 'https://outlook.live.com/calendar/0/options/calendar/SharedCalendars'],
				['Nextcloud, Proton, Fastmail and others: look for Share, Publish, Subscribe or iCal in the calendar’s settings.'],
				['Keep the link to yourself: anyone who has it can see your calendar.']
			]
		},
		{ key: 'google', label: 'Google Calendar', kind: 'google' },
		{
			key: 'googleHelp',
			label: 'Setting up Google Calendar (advanced)',
			kind: 'help',
			active: (v) => !!v.google,
			intro: 'Once, about 10 minutes: your own free Google project lets gro read your calendars (only read) with the colours you give events. Google’s calendar link has no colours.',
			steps: [
				['Make a project (any name, like gro).', 'https://console.cloud.google.com/projectcreate'],
				['Turn on the Google Calendar API in it (Enable).', 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com'],
				['Google Auth Platform → Get started: app name gro, your email, Audience External, your email again, agree, Create. Leave Branding’s other boxes empty.', 'https://console.cloud.google.com/auth/overview'],
				['Audience → Test users → Add users: your own Gmail address → Save. Leave the app in Testing (publishing needs a website of your own).', 'https://console.cloud.google.com/auth/audience'],
				['Clients → Create client → Desktop app → Create. Keep the Client ID and Client secret.', 'https://console.cloud.google.com/auth/clients'],
				['In gro: Settings → Connections → Google Calendar: the Client ID, a space, then the Client secret.'],
				['Save here, then Edit again and Sign in with Google. Google says it has not verified the app (it is your own): Continue.'],
				['A Testing app’s sign-in lasts 7 days: when the Calendar says so, Sign in with Google here again.']
			]
		},
		{ key: 'showUpcoming', label: 'Upcoming events beside or under the month', kind: 'checkbox' },
		{ key: 'weekNumbers', label: 'Week numbers', kind: 'checkbox' },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] }
	],
	defaults: { sonarr: '', radarr: '', url: '', google: false, showUpcoming: false, weekNumbers: true, locale: 'en-GB' },
	generate: () => ({
		html: `<div class="calendar"></div>`,
		css: `.calendar { height: 100%; display: grid; place-items: center; text-transform: uppercase; }`,
		js: `document.querySelector('.calendar').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });`
	})
};

export const clock: Template = {
	id: 'clock',
	name: 'Clock',
	size: { w: 8, h: 4 },
	// Its own settings (owner's calls, 2026-10-01): Digital or Analogue, a time zone, the date's format, and the
	// look Text has (src/lib/modules/clocktime.ts).
	fields: [
		{ key: 'showAs', label: 'Show as', kind: 'select', options: [['digital', 'Digital'], ['analogue', 'Analogue']] },
		{ key: 'h24', group: 'Time', label: '24-hour time', kind: 'checkbox', active: (v) => v.showAs !== 'analogue' },
		{ key: 'seconds', group: 'Time', label: 'Show seconds', kind: 'checkbox' },
		{ key: 'tz', group: 'Time', label: 'Time zone', kind: 'select', options: [['', 'Local (this computer)'], ...ZONES.map((z): [string, string] => [z, z.replace(/_/g, ' ')])] },
		{ key: 'date', group: 'Date', label: 'Show date', kind: 'checkbox' },
		{ key: 'dateFormat', group: 'Date', label: 'Date', kind: 'select', options: [['long', 'Long'], ['short', 'Short'], ['numeric', 'Numeric']], active: (v) => v.date !== false },
		{ key: 'locale', group: 'Date', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'sizeMode', group: 'Look', label: 'Text size', kind: 'select', options: [['auto', 'Auto'], ['fixed', 'Fixed']], active: (v) => v.showAs !== 'analogue' },
		{ key: 'textSize', group: 'Look', label: 'Size', kind: 'range', min: 10, max: 120, step: 1, unit: 'px', active: (v) => v.showAs !== 'analogue' && v.sizeMode === 'fixed' },
		{ key: 'align', group: 'Look', label: 'Align', kind: 'select', options: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] },
		{ key: 'weight', group: 'Look', label: 'Weight', kind: 'select', options: [['regular', 'Regular'], ['bold', 'Bold'], ['black', 'Black']], active: (v) => v.showAs !== 'analogue' },
		{ key: 'font', group: 'Look', label: 'Font', kind: 'select', options: [['', 'As dashboard'], ...Object.keys(FONTS).map((f): [string, string] => [f, f])] },
		{ key: 'textColour', group: 'Look', label: 'Text colour', kind: 'colour' }
	],
	defaults: { showAs: 'digital', h24: true, seconds: false, tz: '', date: true, dateFormat: 'long', locale: 'en-GB', sizeMode: 'auto', textSize: 48, align: 'center', weight: 'black', textColour: '', font: '' },
	generate: (v) => ({
		html: `<div class="clock">\n  <div class="time"></div>\n  <div class="date"></div>\n</div>`,
		css: `.clock { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.time { font-size: calc(min(var(--w) * 0.2, var(--h) * 0.4)); font-variant-numeric: tabular-nums; }
.date { font-size: calc(min(var(--w) * 0.07, var(--h) * 0.14)); opacity: 0.7; }`,
		js: `const time = document.querySelector('.time');
const date = document.querySelector('.date');
function tick() {
  const now = new Date();
  time.textContent = now.toLocaleTimeString(${JSON.stringify(String(v.locale))}, { hour: '2-digit', minute: '2-digit'${v.seconds ? ", second: '2-digit'" : ''}, hour12: ${!v.h24} });
  date.textContent = ${v.date ? `now.toLocaleDateString(${JSON.stringify(String(v.locale))}, { weekday: 'long', day: 'numeric', month: 'long' })` : "''"};
}
tick();
setInterval(tick, 1000);`
	})
};

export const weather: Template = {
	id: 'weather',
	name: 'Weather',
	size: { w: 8, h: 6 },
	// Its own settings (owner's calls, 2026-10-01): details, days ahead and hours, language and wind units, and
	// the look the others have (src/lib/modules/weather.ts). `days` (on/off) became Days ahead (off is 0).
	fields: [
		{ key: 'place', label: 'Place', kind: 'text' },
		{ key: 'unit', group: 'Units', label: 'Degrees', kind: 'select', options: [['c', 'Celsius'], ['f', 'Fahrenheit']] },
		{ key: 'windUnit', group: 'Units', label: 'Wind', kind: 'select', options: [['ms', 'm/s'], ['kmh', 'km/h'], ['mph', 'mph']] },
		{ key: 'locale', group: 'Units', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'daysAhead', group: 'Shows', label: 'Days ahead', kind: 'range', min: 0, max: 7, step: 1 },
		{ key: 'hours', group: 'Shows', label: 'Hours', kind: 'range', min: 0, max: 12, step: 1 },
		{ key: 'feels', group: 'Shows', label: 'Feels like', kind: 'checkbox' },
		{ key: 'wind', group: 'Shows', label: 'Wind speed', kind: 'checkbox' },
		{ key: 'rain', group: 'Shows', label: 'Rain chance', kind: 'checkbox' },
		{ key: 'humidity', group: 'Shows', label: 'Humidity', kind: 'checkbox' },
		{ key: 'sun', group: 'Shows', label: 'Sunrise and sunset', kind: 'checkbox' },
		{ key: 'iconSize', group: 'Look', label: 'Icon size', kind: 'range', min: 10, max: 60, step: 2, unit: '%' },
		{ key: 'align', group: 'Look', label: 'Align', kind: 'select', options: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] },
		{ key: 'textColour', group: 'Look', label: 'Text colour', kind: 'colour' },
		{ key: 'font', group: 'Look', label: 'Font', kind: 'select', options: [['', 'As dashboard'], ...Object.keys(FONTS).map((f): [string, string] => [f, f])] }
	],
	defaults: { place: 'Stockholm', unit: 'c', windUnit: 'ms', locale: 'en-GB', daysAhead: 4, hours: 0, feels: false, wind: false, rain: false, humidity: false, sun: false, iconSize: 28, align: 'center', textColour: '', font: '' },
	// Drawn directly by Weather.svelte. This code is what opening it in Advanced gives you: the same data,
	// fetched through gro (`gro.fetch`), drawn simply.
	generate: (v) => ({
		html: `<div class="weather"><div class="temp">…</div><div class="where"></div></div>`,
		css: `.weather { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.2em; }
.temp { font-size: calc(min(var(--w), var(--h)) * 0.28); font-weight: 800; }
.where { font-size: calc(12px * var(--text-scale, 1)); opacity: 0.75; }`,
		js: `const place = ${JSON.stringify(String(v.place))};
const unit = ${JSON.stringify(String(v.unit) === 'f' ? 'fahrenheit' : 'celsius')};
const temp = document.querySelector('.temp');
const where = document.querySelector('.where');
async function show() {
  try {
    const found = await gro.fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(place));
    const at = found.results && found.results[0];
    if (!at) throw new Error('Place not found');
    const w = await gro.fetch('https://api.open-meteo.com/v1/forecast?current=temperature_2m&timezone=auto&temperature_unit=' + unit +
      '&latitude=' + at.latitude + '&longitude=' + at.longitude);
    temp.textContent = Math.round(w.current.temperature_2m) + '°';
    where.textContent = at.name;
  } catch (e) {
    temp.textContent = '—';
    where.textContent = String(e.message || e);
  }
}
show();
setInterval(show, 15 * 60 * 1000);`
	})
};

// Subscriptions (owner's calls, 2026-10-07; src/lib/modules/bills.ts, Bills.svelte, BillsField.svelte): entered
// by hand; the monthly total and the next charges. One currency per module, no converting.
export const bills: Template = {
	id: 'bills',
	name: 'Subscriptions',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'bills', label: 'Subscriptions', kind: 'bills' },
		{ key: 'currency', label: 'Currency', kind: 'select', options: CURRENCIES.map((c): [string, string] => [c, c]) }
	],
	defaults: { bills: '[]', currency: 'SEK' },
	generate: () => ({ html: `<div class="bills">Subscriptions</div>`, css: `.bills { height: 100%; display: grid; place-items: center; }`, js: '' })
};

export const packagesKind: Template = {
	id: 'packages',
	name: 'Packages',
	size: { w: 6, h: 6 },
	// Packages (owner, 2026-10-29): Packages.svelte, packages.ts; its parcels are the module's own values.
	fields: [],
	defaults: {},
	generate: () => ({ html: `<div class="packages">Packages</div>`, css: `.packages { height: 100%; display: grid; place-items: center; font-weight: 700; }`, js: '' })
};
