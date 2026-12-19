// Every preset, in New module's order, and finding one by id.
import { bookmark, dashboards, header, note, picture, search, settings, themeswitch } from '#lib/modules/simple/basics.js';
import { board, designtools, inspireKind, motionKind, paintKind, palettes, sketch, storyKind } from '#lib/modules/simple/creative.js';
import { backupsKind, disks, docker, downloads, githubKind, homeassistant, immich, jellyfin, network, nextcloud, pihole, ports, speedtestKind, system, uptimekuma } from '#lib/modules/simple/homelab.js';
import { CATEGORIES } from '#lib/modules/simple/kinds.js';
import { feed, movies, spotify, wikipedia, youtube } from '#lib/modules/simple/media.js';
import { bills, calendar, clock, packagesKind, timepast, timer, weather } from '#lib/modules/simple/today.js';
import { ask, chars, converter, dice, landrop, passwordsKind, qr, words } from '#lib/modules/simple/tools.js';
import type { Template } from '#lib/modules/simple/types.js';

export const templates: Template[] = [header, bookmark, note, picture, clock, calendar, timer, timepast, weather, paintKind, packagesKind, system, disks, network, pihole, docker, uptimekuma, homeassistant, nextcloud, jellyfin, immich, downloads, backupsKind, speedtestKind, githubKind, ports, landrop, dashboards, feed, palettes, sketch, inspireKind, storyKind, motionKind, board, bills, youtube, spotify, movies, wikipedia, ask, themeswitch, dice, passwordsKind, qr, converter, designtools, chars, words, search, settings];
export const template = (id: string) => templates.find((t) => t.id === id);
/** The categories with their presets, alphabetical by the name shown; a preset no category names goes to Other. */
export function categorised(): { name: string; ids: string[] }[] {
	const name = (id: string) => (id === 'folder' ? 'Folder' : (template(id)?.name ?? id));
	const named = new Set(CATEGORIES.flatMap(([, ids]) => ids));
	const other = templates.map((t) => t.id).filter((id) => !named.has(id));
	return [...CATEGORIES, ['Other', other] as [string, string[]]]
		.map(([n, ids]) => ({ name: n, ids: ids.filter((id) => id === 'folder' || template(id)).sort((a, b) => name(a).localeCompare(name(b))) }))
		.filter((c) => c.ids.length);
}
