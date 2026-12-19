// Weather, from Open-Meteo: free, no sign-up, no key. Pure TypeScript; the fetching happens through gro's
// server (/api/data), so the module itself never talks to the internet.

/** Where to ask for the place's position, and for its weather. */
export const placeUrl = (place: string) =>
	`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place.trim())}&count=1&language=en&format=json`;

export type Wind = 'ms' | 'kmh' | 'mph';
/** Today and the next 7 days, the next hours, and the details a Weather module can show (owner's calls, 2026-10-01). */
export const weatherUrl = (lat: number, lon: number, unit: 'c' | 'f', wind: Wind = 'ms') =>
	`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
	`&current=temperature_2m,weather_code,apparent_temperature,relative_humidity_2m,wind_speed_10m` +
	`&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
	`&hourly=temperature_2m,weather_code&forecast_days=8&timezone=auto&wind_speed_unit=${wind}` +
	(unit === 'f' ? '&temperature_unit=fahrenheit' : '');

/** What the weather codes mean (WMO), in English and Swedish, and which drawing to use. */
const CODES: [codes: number[], en: string, sv: string, icon: Icon][] = [
	[[0], 'Clear', 'Klart', 'sun'],
	[[1, 2], 'Partly cloudy', 'Halvklart', 'partly'],
	[[3], 'Cloudy', 'Molnigt', 'cloud'],
	[[45, 48], 'Fog', 'Dimma', 'fog'],
	[[51, 53, 55, 56, 57], 'Drizzle', 'Duggregn', 'rain'],
	[[61, 63, 65, 66, 67, 80, 81, 82], 'Rain', 'Regn', 'rain'],
	[[71, 73, 75, 77, 85, 86], 'Snow', 'Snö', 'snow'],
	[[95, 96, 99], 'Thunderstorm', 'Åska', 'storm']
];
export type Icon = 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

export function describe(code: number, locale = 'en-GB'): { text: string; icon: Icon } {
	const hit = CODES.find(([codes]) => codes.includes(code));
	const sv = locale.startsWith('sv');
	return hit ? { text: sv ? hit[2] : hit[1], icon: hit[3] } : { text: sv ? 'Okänt' : 'Unknown', icon: 'cloud' };
}

export type Weather = {
	place: string;
	now: { temp: number; text: string; icon: Icon; feels?: number; humidity?: number; wind?: number; rain?: number; sunrise?: string; sunset?: string };
	days: { day: string; high: number; low: number; icon: Icon; text: string }[];
	hours: { hour: string; temp: number; icon: Icon; text: string }[];
};

const round = (n: number | undefined) => (typeof n === 'number' ? Math.round(n) : undefined);
/** "2026-10-01T07:12" as "07:12". */
const clock = (iso: string | undefined) => iso?.slice(11, 16);

/** The answers from Open-Meteo turned into what the module shows. Throws a readable error on bad data. */
export function readWeather(place: string, forecast: unknown, locale = 'en-GB'): Weather {
	const f = forecast as {
		current?: { time?: string; temperature_2m?: number; weather_code?: number; apparent_temperature?: number; relative_humidity_2m?: number; wind_speed_10m?: number };
		daily?: { time?: string[]; weather_code?: number[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; precipitation_probability_max?: number[]; sunrise?: string[]; sunset?: string[] };
		hourly?: { time?: string[]; temperature_2m?: number[]; weather_code?: number[] };
	};
	if (typeof f?.current?.temperature_2m !== 'number') throw new Error(locale.startsWith('sv') ? 'Inget väder för platsen.' : 'No weather for this place.');
	const d = f.daily ?? {};
	const days = (d.time ?? []).map((iso, i) => ({
		day: new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: 'short' }),
		high: Math.round(d.temperature_2m_max?.[i] ?? 0),
		low: Math.round(d.temperature_2m_min?.[i] ?? 0),
		...describe(d.weather_code?.[i] ?? -1, locale)
	}));
	// The hours from the current one on (the place's own time, as Open-Meteo gives it).
	const h = f.hourly ?? {};
	const from = (h.time ?? []).findIndex((t) => t.slice(0, 13) >= (f.current?.time ?? '').slice(0, 13));
	const hours = (h.time ?? []).slice(Math.max(0, from)).map((t, i) => ({
		hour: t.slice(11, 13),
		temp: Math.round(h.temperature_2m?.[Math.max(0, from) + i] ?? 0),
		...describe(h.weather_code?.[Math.max(0, from) + i] ?? -1, locale)
	}));
	const c = f.current;
	return {
		place,
		now: {
			temp: Math.round(c.temperature_2m!),
			...describe(c.weather_code ?? -1, locale),
			feels: round(c.apparent_temperature),
			humidity: round(c.relative_humidity_2m),
			wind: round(c.wind_speed_10m),
			rain: round(d.precipitation_probability_max?.[0]),
			sunrise: clock(d.sunrise?.[0]),
			sunset: clock(d.sunset?.[0])
		},
		days,
		hours
	};
}

/** The first place the search found: its name and position. Throws when nothing matches. */
export function readPlace(found: unknown): { name: string; lat: number; lon: number } {
	const r = (found as { results?: { name?: string; country_code?: string; latitude?: number; longitude?: number }[] })?.results?.[0];
	if (!r || typeof r.latitude !== 'number' || typeof r.longitude !== 'number') throw new Error('Place not found.');
	return { name: r.name ?? '', lat: r.latitude, lon: r.longitude };
}

/** The details line: the ones switched on, in the module's language. */
export function details(now: Weather['now'], o: { feels?: boolean; wind?: boolean; rain?: boolean; humidity?: boolean; sun?: boolean; windUnit: Wind; locale: string }): string[] {
	const sv = o.locale.startsWith('sv');
	const unit = { ms: 'm/s', kmh: 'km/h', mph: 'mph' }[o.windUnit];
	const out: string[] = [];
	if (o.feels && now.feels !== undefined) out.push(`${sv ? 'Känns som' : 'Feels'} ${now.feels}°`);
	if (o.wind && now.wind !== undefined) out.push(`${sv ? 'Vind' : 'Wind'} ${now.wind} ${unit}`);
	if (o.rain && now.rain !== undefined) out.push(`${sv ? 'Regn' : 'Rain'} ${now.rain}%`);
	if (o.humidity && now.humidity !== undefined) out.push(`${sv ? 'Fukt' : 'Humidity'} ${now.humidity}%`);
	if (o.sun && now.sunrise && now.sunset) out.push(`↑ ${now.sunrise} ↓ ${now.sunset}`);
	return out;
}
