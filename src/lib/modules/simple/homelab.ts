// The presets in New module's Home Lab category.
import type { Field, Template } from '#lib/modules/simple/types.js';

// Pi-hole (owner's call, 2026-10-04): today's numbers from one of the owner's Pi-holes, through a connection
// (Settings → Connections; read on gro's server, src/lib/server/services/pihole.ts). Look only.
export const pihole: Template = {
	id: 'pihole',
	name: 'Pi-hole',
	size: { w: 8, h: 6 },
	fields: [
		{ key: 'connection', label: 'Pi-hole', kind: 'connection', service: 'pihole' },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'ringColour', label: 'Colour', kind: 'colour' }
	],
	defaults: { connection: '', locale: 'en-GB', ringColour: '' },
	generate: () => ({
		html: `<div class="pihole">Pi-hole</div>`,
		css: `.pihole { height: 100%; display: grid; place-items: center; }`,
		js: ''
	})
};

// Docker (owner's calls, 2026-10-05): the containers on the owner's server, through a connection (a read-only
// docker-socket-proxy; read on gro's server, src/lib/server/services/docker.ts). Look only.
export const docker: Template = {
	id: 'docker',
	name: 'Docker',
	size: { w: 8, h: 10 },
	fields: [
		{ key: 'connection', label: 'Docker', kind: 'connection', service: 'docker' },
		{ key: 'style', label: 'Show as', kind: 'select', options: [['list', 'List'], ['icons', 'Icons'], ['summary', 'Summary']] },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'ringColour', label: 'Colour', kind: 'colour' }
	],
	defaults: { connection: '', style: 'list', locale: 'en-GB', ringColour: '' },
	generate: () => ({ html: `<div class="docker">Docker</div>`, css: `.docker { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Ports (owner's calls, 2026-10-12; ports.ts, Ports.svelte, read at /api/ports): the server's container ports through
// a Docker connection, with Close (stops the container, asked first) and Start; the ports open on the machine gro
// runs on; "Is port … free?".
export const ports: Template = {
	id: 'ports',
	name: 'Ports',
	size: { w: 8, h: 10 },
	fields: [
		{ key: 'connection', label: 'Docker', kind: 'connection', service: 'docker' },
		{ key: 'host', label: 'This machine’s ports too', kind: 'checkbox' }
	],
	defaults: { connection: '', host: true, names: '{}' },
	generate: () => ({ html: `<div class="ports">Ports</div>`, css: `.ports { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Since you last looked (owner's calls, 2026-10-11; src/lib/events.ts, watching in src/lib/server/watch.ts): what
// changed on the owner's Docker, Uptime Kuma and disks, the latest first, as many as set here; Clear history.
// Backups (owner, 2026-11-02; Backups.svelte, rules in backups.ts, gro's side src/lib/server/backups.ts): each
// backup job checks in when done; the tile shows OK, failed or late per job.
export const backupsKind: Template = {
	id: 'backups',
	name: 'Backups',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'checkin', label: 'Checking in', kind: 'checkin' },
		{ key: 'jobs', label: 'Jobs', kind: 'textarea', hint: 'Optional. A job a line, its name and how often it runs: "nightly 1d", "db 6h", "photos 1w" (a day when not said). It is late once that time has passed without a check-in. Empty: every job that has checked in, a day each.' }
	],
	defaults: { address: '', jobs: '' },
	generate: () => ({ html: `<div class="backups">Backups</div>`, css: `.backups { height: 100%; display: grid; place-items: center; }`, js: '' })
};
// Nextcloud (owner's calls, 2026-10-11): Storage, Recent files, Server health and Notifications, each switched on
// or off here, through a connection (read on gro's server, src/lib/server/services/nextcloud.ts). Look only.
export const nextcloud: Template = {
	id: 'nextcloud',
	name: 'Nextcloud',
	size: { w: 8, h: 10 },
	fields: [
		{ key: 'connection', label: 'Nextcloud', kind: 'connection', service: 'nextcloud' },
		{ key: 'storage', label: 'Storage', kind: 'checkbox' },
		{ key: 'recent', label: 'Recent files', kind: 'checkbox' },
		{ key: 'health', label: 'Server health (admins)', kind: 'checkbox' },
		{ key: 'notes', label: 'Notifications', kind: 'checkbox' },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'ringColour', label: 'Colour', kind: 'colour' }
	],
	defaults: { connection: '', storage: true, recent: true, health: true, notes: true, locale: 'en-GB', ringColour: '' },
	generate: () => ({ html: `<div class="nc">Nextcloud</div>`, css: `.nc { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Immich (owner, 2026-10-26): photos from an album, or at random, slowly changing (Immich.svelte).
// GitHub (owner, 2026-11-02; GitHub.svelte, rules in github.ts, gro's side services/github.ts): your repos,
// notifications and activity, with a token.
export const githubKind: Template = {
	id: 'github',
	name: 'GitHub',
	size: { w: 8, h: 12 },
	fields: [
		{ key: 'connection', label: 'GitHub', kind: 'connection', service: 'github' },
		{ key: 'repos', label: 'Repos', kind: 'textarea', hint: 'Optional: owner/name a line (or their GitHub links), up to 12. Empty: your 8 most lately pushed.' },
		{
			key: 'setup',
			label: 'Setting up',
			kind: 'help',
			intro: 'gro reads GitHub with a token of yours, kept on gro’s server. A classic token is needed for notifications (the newer fine-grained ones cannot read them).',
			steps: [
				['On GitHub: Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token (classic).', 'https://github.com/settings/tokens'],
				['Tick repo (for private repos; public_repo is enough for public ones) and notifications. No expiry, or note when it ends.'],
				['In gro: Settings → Connections → Add, GitHub, paste the token; then pick it above.']
			]
		}
	],
	defaults: { connection: '', repos: '' },
	generate: () => ({ html: `<div class="gh">GitHub</div>`, css: `.gh { height: 100%; display: grid; place-items: center; }`, js: '' })
};
// Speed test (owner, 2026-11-02; SpeedTest.svelte, rules in speedtest.ts, gro's side services/speedtest.ts): the
// internet's speed from Speedtest Tracker.
export const speedtestKind: Template = {
	id: 'speedtest',
	name: 'Speed test',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'connection', label: 'Speedtest Tracker', kind: 'connection', service: 'speedtest' },
		{ key: 'days', label: 'History', kind: 'select', options: [['1', 'A day'], ['7', 'A week'], ['30', 'A month']] },
		{
			key: 'setup',
			label: 'Setting up',
			kind: 'help',
			intro: 'gro reads Speedtest Tracker, a free app that tests your internet on a schedule and keeps the results (one Docker container).',
			steps: [
				['Run Speedtest Tracker (its Docker Compose guide), and let it test on a schedule.', 'https://docs.speedtest-tracker.dev/getting-started/installation/using-docker-compose'],
				['In Speedtest Tracker, open its address with /admin/api-tokens at the end, and make a token that can Read Results.'],
				['In gro: Settings → Connections → Add, Speedtest Tracker, its address and the token; then pick it above.']
			]
		}
	],
	defaults: { connection: '', days: '7' },
	generate: () => ({ html: `<div class="st">Speed test</div>`, css: `.st { height: 100%; display: grid; place-items: center; }`, js: '' })
};
export const immich: Template = {
	id: 'immich',
	name: 'Immich',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'connection', label: 'Immich', kind: 'connection', service: 'immich' },
		{ key: 'album', label: 'Album', hint: 'Its name in Immich. Empty: photos at random from the whole library.', kind: 'text' },
		{ key: 'every', label: 'Change every', kind: 'range', min: 5, max: 120, step: 5, unit: ' s' },
		{ key: 'fit', label: 'Photo', kind: 'select', options: [['fill', 'Fill'], ['fit', 'Fit']] },
		{ key: 'date', label: 'When and where', kind: 'checkbox' }
	],
	defaults: { connection: '', album: '', every: 15, fit: 'fill', date: true },
	generate: () => ({ html: `<div class="im">Immich</div>`, css: `.im { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Jellyfin (owner, 2026-10-26): what plays now and the latest added, through a connection (Jellyfin.svelte).
export const jellyfin: Template = {
	id: 'jellyfin',
	name: 'Jellyfin',
	size: { w: 12, h: 12 },
	fields: [
		{ key: 'connection', label: 'Jellyfin', kind: 'connection', service: 'jellyfin' },
		{ key: 'playing', label: 'Now playing', kind: 'checkbox' },
		{ key: 'latest', label: 'Latest added', kind: 'checkbox' },
		{ key: 'count', label: 'How many latest', kind: 'range', min: 4, max: 40, step: 2, active: (v) => v.latest !== false }
	],
	defaults: { connection: '', playing: true, latest: true, count: 12 },
	generate: () => ({ html: `<div class="jf">Jellyfin</div>`, css: `.jf { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Downloads (owner, 2026-10-27): what qBittorrent, Transmission or SABnzbd is downloading, through a connection
// (Downloads.svelte); pause and resume.
export const downloads: Template = {
	id: 'downloads',
	name: 'Downloads',
	size: { w: 10, h: 10 },
	fields: [
		{ key: 'connection', label: 'Downloads from', kind: 'connection', service: ['qbittorrent', 'transmission', 'sabnzbd'] },
		{ key: 'show', label: 'Show', kind: 'select', options: [['active', 'Unfinished'], ['all', 'All']] },
		{ key: 'count', label: 'How many', kind: 'range', min: 3, max: 30, step: 1 }
	],
	defaults: { connection: '', show: 'active', count: 10 },
	generate: () => ({ html: `<div class="dl">Downloads</div>`, css: `.dl { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Home Assistant (owner's calls, 2026-10-11): the things picked in Edit, through a connection (read on gro's
// server, src/lib/server/services/homeassistant.ts). Readings shown; lights and switches switched on and off.
export const homeassistant: Template = {
	id: 'homeassistant',
	name: 'Home Assistant',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'connection', label: 'Home Assistant', kind: 'connection', service: 'homeassistant' },
		{ key: 'entities', label: 'Things to show', kind: 'entities' },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] }
	],
	defaults: { connection: '', entities: '[]', locale: 'en-GB' },
	generate: () => ({ html: `<div class="ha">Home Assistant</div>`, css: `.ha { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// Uptime Kuma (owner's calls, 2026-10-11): the monitors on one of the owner's status pages, through a connection
// (read on gro's server, src/lib/server/services/uptimekuma.ts). List, Icons or Summary, as Docker. Look only.
export const uptimekuma: Template = {
	id: 'uptimekuma',
	name: 'Uptime Kuma',
	size: { w: 8, h: 8 },
	fields: [
		{ key: 'connection', label: 'Uptime Kuma', kind: 'connection', service: 'uptimekuma' },
		{ key: 'style', label: 'Show as', kind: 'select', options: [['list', 'List'], ['icons', 'Icons'], ['summary', 'Summary']] },
		{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
		{ key: 'ringColour', label: 'Colour', kind: 'colour' }
	],
	defaults: { connection: '', style: 'list', locale: 'en-GB', ringColour: '' },
	generate: () => ({ html: `<div class="kuma">Uptime Kuma</div>`, css: `.kuma { height: 100%; display: grid; place-items: center; }`, js: '' })
};

// The machine gro runs on (owner's calls, 2026-10-04; read on gro's server, src/lib/server/system.ts): the
// server once gro runs there. Show as Circles, Bars or Rings (stored 'nested'; 'rings' was Circles before
// 2026-10-05, so it still means them). System Monitor (processor, memory, temperature), Disk Monitor and Network
// Monitor. Nothing to install and no connection needed.
const look = (extra: Field[]): Field[] => [
	...extra,
	{ key: 'locale', label: 'Language', kind: 'select', options: [['en-GB', 'English'], ['sv-SE', 'Swedish']] },
	{ key: 'ringColour', label: 'Colour', kind: 'colour' }
];
const plain = (cls: string) => () => ({ html: `<div class="${cls}"></div>`, css: `.${cls} { height: 100%; }`, js: '' });
export const system: Template = {
	id: 'system',
	name: 'System Monitor',
	size: { w: 8, h: 6 },
	fields: look([
		{ key: 'style', label: 'Show as', kind: 'select', options: [['circles', 'Circles'], ['bars', 'Bars'], ['nested', 'Rings']] },
		{ key: 'face', label: 'On a 1 × 1 tile', hint: 'One ring; a click shows them all', kind: 'select', options: [['cpu', 'CPU'], ['memory', 'Memory'], ['temp', 'Temp']] },
		{ key: 'cpu', label: 'Processor', kind: 'checkbox' },
		{ key: 'memory', label: 'Memory', kind: 'checkbox' },
		{ key: 'temp', label: 'Temperature', kind: 'checkbox' },
		{ key: 'about', label: 'Machine name and uptime', kind: 'checkbox' }
	]),
	defaults: { style: 'circles', face: 'cpu', cpu: true, memory: true, temp: true, about: true, locale: 'en-GB', ringColour: '' },
	generate: plain('system')
};
export const disks: Template = {
	id: 'disks',
	name: 'Disk Monitor',
	size: { w: 8, h: 6 },
	fields: look([
		{ key: 'style', label: 'Show as', kind: 'select', options: [['circles', 'Circles'], ['bars', 'Bars'], ['nested', 'Rings']] },
		{ key: 'names', label: 'Disks', kind: 'disks' }
	]),
	defaults: { style: 'circles', face: '', names: '{}', hidden: '[]', only: '', locale: 'en-GB', ringColour: '' },
	generate: plain('disks')
};
// Public IP moved in (owner, 2026-11-16): the address the internet sees gro's machine as, between Down and Up when on
// (publicip.ts; fetched by gro's server from ipwho.is), its place and provider on pointing; a click copies it.
export const network: Template = {
	id: 'network',
	name: 'Network Monitor',
	size: { w: 8, h: 4 },
	fields: look([
		{ key: 'iface', label: 'Connection (blank for all)', kind: 'text' },
		{ key: 'bits', label: 'Speeds in bits (Mbit/s)', kind: 'checkbox' },
		{ key: 'ip', label: 'Public IP (between Down and Up)', kind: 'checkbox' },
		{ key: 'blur', label: 'Blur the IP until pointed at', kind: 'checkbox', active: (v) => !!v.ip }
	]),
	defaults: { iface: '', bits: false, ip: false, blur: false, locale: 'en-GB', ringColour: '' },
	generate: plain('network')
};
