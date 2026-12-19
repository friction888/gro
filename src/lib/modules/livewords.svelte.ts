// Words in braces read from gro's server and free services (led.ts's SOURCES: jokes, quotes, the weather, the public
// IP, the machine), for a Text in any appearance (owner, 2026-11-30; once the LED Sign's own). Called while a
// component starts; `opts` is read reactively, and only the words its lines (or Random mix) ask for are fetched.
import { untrack } from 'svelte';
import { DAY, machineWords, SERVICES, SOURCES, sourcesIn, type Source } from '#lib/modules/led.js';
import { LOOKUP, readIp, REFRESH as IP_EVERY } from '#lib/modules/publicip.js';
import { placeUrl, readPlace, readWeather, weatherUrl } from '#lib/modules/weather.js';

const get = async (url: string, ttl: number) => {
	const res = await fetch(`/api/data?url=${encodeURIComponent(url)}&ttl=${ttl}`);
	if (!res.ok) throw new Error();
	return res.text();
};

export function liveWords(opts: () => { lines: string; random: boolean; place: string }): Partial<Record<Source, string>> {
	const known = $state<Partial<Record<Source, string>>>({});
	const wanted = $derived(opts().random ? (Object.keys(SOURCES) as Source[]) : sourcesIn(opts().lines));
	const wants = (...w: Source[]) => w.some((x) => wanted.includes(x));

	// Jokes, quotes and the rest: read once a day (gro's server keeps each answer a day, so it is the day's one).
	$effect(() => {
		for (const w of wanted) {
			const s = SERVICES[w];
			if (s && !untrack(() => known[w])) get(s.url, DAY).then((b) => (known[w] = s.read(b))).catch(() => {});
		}
	});
	$effect(() => {
		const place = opts().place.trim();
		if (!wants('{weather}') || !place) return;
		const load = async () => {
			try {
				const found = readPlace(JSON.parse(await get(placeUrl(place), 15 * 60_000)));
				const w = readWeather(found.name || place, JSON.parse(await get(weatherUrl(found.lat, found.lon, 'c'), 15 * 60_000)));
				known['{weather}'] = `${w.place} ${w.now.temp}° ${w.now.text}`;
			} catch {
				/* left out until it can be read */
			}
		};
		load();
		const t = setInterval(load, 15 * 60_000);
		return () => clearInterval(t);
	});
	$effect(() => {
		if (!wants('{ip}')) return;
		const load = () => get(LOOKUP, IP_EVERY).then((b) => (known['{ip}'] = readIp(JSON.parse(b)).ip)).catch(() => {});
		load();
		const t = setInterval(load, IP_EVERY);
		return () => clearInterval(t);
	});
	$effect(() => {
		if (!wants('{cpu}', '{memory}', '{temp}', '{uptime}')) return;
		const load = async () => {
			if (document.hidden) return;
			const res = await fetch('/api/system').catch(() => null);
			if (res?.ok) Object.assign(known, machineWords(await res.json()));
		};
		load();
		const t = setInterval(load, 5000);
		return () => clearInterval(t);
	});
	return known;
}
