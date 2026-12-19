// Sonarr and Radarr in the Calendar (owner, 2026-10-26; from Homarr's list): upcoming episodes at their air time and
// films on their release days, read on gro's server (src/lib/server/services/arr.ts) with each app's API key. Their
// answers read here into the Calendar's events. Pure.
import type { CalEvent } from '#lib/modules/calendar.js';

import { str } from '#lib/modules/str.js';
const pad = (n: unknown) => String(Number(n) || 0).padStart(2, '0');
const day = (iso: string) => iso.slice(0, 10);
const nextDay = (d: string) => new Date(Date.parse(d + 'T00:00:00Z') + 86_400_000).toISOString().slice(0, 10);

/** Sonarr's calendar (with its series): each episode at its air time, as long as it runs, opening the series. */
export function readSonarr(json: unknown, base: string): CalEvent[] {
	return (Array.isArray(json) ? json : [])
		.filter((e: any) => e?.airDateUtc && e?.series?.title)
		.map((e: any): CalEvent => {
			const start = new Date(e.airDateUtc);
			const minutes = Number(e.runtime) || Number(e.series.runtime) || 30;
			return {
				title: `${e.series.title} S${pad(e.seasonNumber)}E${pad(e.episodeNumber)}`,
				start: start.toISOString(),
				end: new Date(start.getTime() + minutes * 60_000).toISOString(),
				allDay: false,
				notes: [str(e.title), e.hasFile ? 'Downloaded' : ''].filter(Boolean).join(' · '),
				place: 'Sonarr',
				link: e.series.titleSlug ? `${base.replace(/\/+$/, '')}/series/${e.series.titleSlug}` : undefined
			};
		});
}

const RELEASES: [key: string, what: string][] = [['inCinemas', 'in cinemas'], ['digitalRelease', 'digital'], ['physicalRelease', 'on disc']];

/** Radarr's calendar: each film on each of its release days that falls between `from` and `to` (days, as 2026-10-26). */
export function readRadarr(json: unknown, base: string, from: string, to: string): CalEvent[] {
	return (Array.isArray(json) ? json : [])
		.filter((m: any) => m?.title)
		.flatMap((m: any) =>
			RELEASES.filter(([k]) => typeof m[k] === 'string' && day(m[k]) >= from && day(m[k]) <= to).map(([k, what]): CalEvent => ({
				title: `${m.title} (${what})`,
				start: day(m[k]),
				end: nextDay(day(m[k])),
				allDay: true,
				notes: [m.year ? String(m.year) : '', m.hasFile ? 'Downloaded' : ''].filter(Boolean).join(' · '),
				place: 'Radarr',
				link: m.titleSlug ? `${base.replace(/\/+$/, '')}/movie/${m.titleSlug}` : undefined
			}))
		);
}
