// Each kind's facts besides its form (KINDS), the lists built from them, and a module's palette pair.
import type { IconName } from '#lib/Icon.svelte';

/** New module's categories, in this order (owner, 2026-10-08; four since the same day; six since 2026-10-29); each
 * category alphabetical by name. 'folder' is not a preset: Modules adds it to Basics where a folder may go. */
const CATEGORY_NAMES = ['Basics', 'Today', 'Creative', 'Home Lab', 'Tools & fun', 'Media'] as const;
/** What gro knows about a kind besides its form. `icon`: its symbol (its button in Modules, its place in a closed
 * folder's tile). `about`: what it is, in a line, shown when the pointer rests on it in New module (owner,
 * 2026-10-20), the Swedish names' meaning included. `alsoCalled`: English words that still find the Swedish-named
 * tools in Search (owner, 2026-10-20: färg is still "palette"). `clicks`: its tile does one thing when clicked, so
 * another module (the Logo) can use it. `grows` (owner, 2026-10-16): at 1 × 1 it shows a small face, and a click
 * grows the whole module out of the tile (GrowOut, in ModuleView), this big in half-cells, with what it shows there
 * (`all`: all the monitors, all the spans). */
type KindFacts = {
	icon: IconName;
	category: (typeof CATEGORY_NAMES)[number];
	about: string;
	alsoCalled?: string;
	clicks?: true;
	grows?: { w: number; h: number; all?: (v: Record<string, unknown>) => Record<string, unknown> };
};
/** Each kind's facts, one row each; a new kind needs a row here, a preset in `templates` and a component in
 * ModuleView's `DIRECT`. */
export const KINDS = {
	header: { icon: 'type', category: 'Basics', alsoCalled: 'heading title greeting led sign dot matrix ticker marquee scrolling split flap departure board neon typewriter', about: 'Words in big letters: a heading, a greeting, the date or time; plain, or an LED sign, split-flap board, neon sign or typewriter, still or scrolling.' },
	bookmark: { icon: 'bookmark', category: 'Basics', about: 'A link to a site, shown by its icon or picture.' },
	note: { icon: 'note', category: 'Basics', alsoCalled: 'note checklist todo to do list tasks tick', about: 'A note you write on the tile; links and bold when not writing.' },
	picture: { icon: 'image', category: 'Basics', about: 'A photo, an icon, gro’s logo or your own; it can be a link or open a window.' },
	search: { icon: 'search', category: 'Basics', about: 'Search your dashboard and the web.' },
	dashboards: { icon: 'layers', category: 'Basics', about: 'Buttons to your other dashboards.' },
	settings: { icon: 'settings', category: 'Basics', clicks: true, about: 'Opens Settings; bigger, it shows quick settings.' },
	themeswitch: { icon: 'palette', category: 'Basics', clicks: true, about: 'One tap wears your next saved theme.' },
	packages: { icon: 'box', category: 'Today', about: "Parcels on their way: each opens its carrier's tracking page (the carrier guessed from the number)." },
	clock: { icon: 'clock', category: 'Today', about: 'The time, digital or with hands, in any time zone.' },
	calendar: { icon: 'calendar', category: 'Today', about: 'The month, with events from a calendar link or Google Calendar.', grows: { w: 10, h: 10 } },
	timer: { icon: 'timer', category: 'Today', alsoCalled: 'timer countdown days until date birthday christmas holiday', about: 'Counts down minutes and rings, or the days to a date: a holiday, a birthday.' },
	timepast: { icon: 'pie', category: 'Today', about: 'How much of the day, week, month and year has gone.', grows: { w: 8, h: 8, all: (v) => ({ ...v, day: true, week: true, month: true, year: true }) } },
	weather: { icon: 'cloud', category: 'Today', about: 'Weather now and the coming days for a place.', grows: { w: 10, h: 6 } },
	bills: { icon: 'repeat', category: 'Today', about: 'Your subscriptions: what they cost and when they charge.' },
	story: { icon: 'film', category: 'Creative', clicks: true, alsoCalled: 'storyboard frames shots film video', about: 'A storyboard: frames in order, sketched or from photos, with shots, moves, seconds and notes; a PDF of sheets.' },
	motion: { icon: 'play', category: 'Creative', clicks: true, alsoCalled: 'animation animate animated keyframes timeline video gif lottie movement', about: 'Animation: text, shapes, photos and what draw made, moved with keyframes; video, GIF, SVG or Lottie.' },
	inspire: { icon: 'sparkle', category: 'Creative', about: 'A new picture every day, graphic design or a photo, and its main colours to copy.' },
	sketch: { icon: 'pen', category: 'Creative', clicks: true, alsoCalled: 'drawing sketch paint brush form dotshape dots shapes icons icon ikon pixel print raster halftone dither duotone riso poster photo', about: 'Draw by hand, in pixels or with shapes, and make bookmark icons; or print a photo as halftone or riso, and posters.' },
	paint: { icon: 'pencil', category: 'Creative', alsoCalled: 'paint canvas sketch doodle scribble draw drawing whiteboard pencil', about: 'A canvas on the tile to sketch something fast, at any size.' },
	palettes: { icon: 'palette', category: 'Creative', clicks: true, alsoCalled: 'palettes colours färg farg', about: 'A palette tool: generate, lock, try filters, check contrast.' },
	designtools: { icon: 'ruler', category: 'Creative', clicks: true, alsoCalled: 'stil quickkit ratios fonts css', about: 'Ratios, fonts and CSS for designers.' },
	board: { icon: 'sticky', category: 'Creative', clicks: true, alsoCalled: 'pinboard bord', about: 'A big board to pin links, notes, post-its and pictures.' },
	disks: { icon: 'drive', category: 'Home Lab', about: 'How full the disks are.', grows: { w: 10, h: 6, all: (v) => ({ ...v, hidden: '[]' }) } },
	docker: { icon: 'box', category: 'Home Lab', about: 'Your Docker containers: running or stopped.' },
	uptimekuma: { icon: 'heartbeat', category: 'Home Lab', about: 'Your Uptime Kuma monitors: up or down.' },
	homeassistant: { icon: 'house', category: 'Home Lab', about: 'Lights and sensors from Home Assistant.' },
	nextcloud: { icon: 'circles', category: 'Home Lab', about: 'Your Nextcloud: storage, recent files, health.' },
	jellyfin: { icon: 'film', category: 'Home Lab', about: 'Your Jellyfin: what plays now and the latest added, as posters.' },
	immich: { icon: 'image', category: 'Home Lab', about: 'Photos from your Immich, an album or at random, slowly changing.' },
	downloads: { icon: 'download', category: 'Home Lab', about: 'What qBittorrent, Transmission or SABnzbd is downloading: speed, time left, pause and resume.' },
	backups: { icon: 'restore', category: 'Home Lab', alsoCalled: 'backup backups borg borgmatic restic kopia rsync duplicati healthcheck heartbeat', about: 'Whether your backups worked: each backup job checks in when done (Borg, restic, anything); OK, failed or late.' },
	speedtest: { icon: 'activity', category: 'Home Lab', alsoCalled: 'speed test speedtest internet bandwidth download upload ping ookla tracker', about: "Your internet's speed now and over the last days, from Speedtest Tracker." },
	github: { icon: 'code', category: 'Home Lab', alsoCalled: 'github git repo repos pull requests issues ci actions builds notifications', about: "What's new on your GitHub repos: open pull requests and issues, builds, your notifications and activity." },
	ports: { icon: 'plug', category: 'Home Lab', about: 'Which ports are in use on this machine.' },
	network: { icon: 'activity', category: 'Home Lab', alsoCalled: 'network speed public ip address internet provider', about: 'Download and upload speed right now, and the address the internet sees you as.' },
	pihole: { icon: 'shield', category: 'Home Lab', about: 'Ads blocked by your Pi-hole.' },
	system: { icon: 'cpu', category: 'Home Lab', about: "This machine's CPU, memory and temperature.", grows: { w: 10, h: 6, all: (v) => ({ ...v, cpu: true, memory: true, temp: true, about: true }) } },
	ask: { icon: 'sparkle', category: 'Tools & fun', about: 'Quick questions to an AI.', grows: { w: 12, h: 10 } },
	converter: { icon: 'scale', category: 'Tools & fun', about: 'Units and currencies.' },
	words: { icon: 'book', category: 'Tools & fun', about: 'Translate, a dictionary, synonyms, rhymes, word facts and an encyclopedia, the ones you pick.' },
	chars: { icon: 'omega', category: 'Tools & fun', about: 'Special characters to copy: arrows, symbols, letters.' },
	qr: { icon: 'qr', category: 'Tools & fun', about: 'A link as a QR code, for your phone.' },
	landrop: { icon: 'send', category: 'Tools & fun', about: 'Send text and files between this computer and your phone.' },
	passwords: { icon: 'lock', category: 'Tools & fun', alsoCalled: 'password passphrase generator secure random words', about: 'A strong password or a passphrase of random words, made on your machine and never kept; a tap copies it.' },
	dice: { icon: 'square', category: 'Tools & fun', clicks: true, about: 'Roll a die: d4 to d20.' },
	feed: { icon: 'rss', category: 'Media', about: 'News on your topics, and the day’s biggest stories.' },
	youtube: { icon: 'video', category: 'Media', about: 'The newest videos from your channels.' },
	spotify: { icon: 'play', category: 'Media', about: 'What plays on Spotify, and your last playlists.' },
	movies: { icon: 'film', category: 'Media', about: 'New movies and series to watch, and where.' },
	wikipedia: { icon: 'book', category: 'Media', about: 'Random articles, and search.' },
} satisfies Record<string, KindFacts>;
export type KindId = keyof typeof KINDS;
const rows = Object.entries(KINDS as Record<string, KindFacts>);

// The lists other code reads, built from KINDS.
export const TYPE_ICONS: Record<string, IconName> = Object.fromEntries(rows.map(([id, k]) => [id, k.icon]));
export const ABOUT: Record<string, string> = Object.fromEntries(rows.map(([id, k]) => [id, k.about]));
export const ALSO_CALLED: Record<string, string> = Object.fromEntries(rows.filter(([, k]) => k.alsoCalled).map(([id, k]) => [id, k.alsoCalled!]));
export const CLICK_KINDS = rows.filter(([, k]) => k.clicks).map(([id]) => id);
export const growsOf = (id: string) => (KINDS as Record<string, KindFacts>)[id]?.grows;
export const CATEGORIES: [name: string, ids: string[]][] = CATEGORY_NAMES.map((n) => [n, [...(n === 'Basics' ? ['folder'] : []), ...rows.filter(([, k]) => k.category === n).map(([id]) => id)]]);
/** A three-pair palette's pair by kind (owner, 2026-11-18): time and the day the first (gro's yellows), your own
 * things the second (pink and purple), the machine and tools the third (turquoise and green). */
const KIND_PAIR: Record<string, number> = { Today: 0, Basics: 1, Creative: 1, Media: 1, 'Home Lab': 2, 'Tools & fun': 2 };
/** The pair a module's accents come from, 0 to 2: its own (Modules → Tile), else by kind or in turns (`index`: its place
 * on the board); 0 when the palette has one pair. */
export function pairFor(module: { type: string; look: { pair?: number }; config?: unknown }, index: number, pairs: 'kind' | 'turns', count: number): number {
	if (count < 3) return 0;
	if (module.look.pair) return module.look.pair - 1;
	if (pairs === 'turns') return index % 3;
	const kind = module.type === 'folder' ? 'folder' : ((module.config as { simple?: { template?: string } } | undefined)?.simple?.template ?? module.type);
	const category = kind === 'folder' ? 'Basics' : CATEGORIES.find(([, ids]) => ids.includes(kind))?.[0];
	return KIND_PAIR[category ?? 'Basics'] ?? 1;
}
