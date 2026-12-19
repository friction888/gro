import { describe, expect, it } from 'vitest';
import { describe as describeCode, details, placeUrl, readPlace, readWeather, weatherUrl } from './weather';

describe('weather', () => {
	it('asks Open-Meteo for the place and the forecast, over https', () => {
		expect(placeUrl(' New York ')).toBe('https://geocoding-api.open-meteo.com/v1/search?name=New%20York&count=1&language=en&format=json');
		expect(weatherUrl(59.3293, 18.0686, 'c')).toContain('https://api.open-meteo.com/v1/forecast?latitude=59.329&longitude=18.069');
		expect(weatherUrl(59.3293, 18.0686, 'c')).not.toContain('fahrenheit');
		expect(weatherUrl(59.3293, 18.0686, 'f')).toContain('temperature_unit=fahrenheit');
	});

	it('turns weather codes into words and a drawing', () => {
		expect(describeCode(0)).toEqual({ text: 'Clear', icon: 'sun' });
		expect(describeCode(63)).toEqual({ text: 'Rain', icon: 'rain' });
		expect(describeCode(95)).toEqual({ text: 'Thunderstorm', icon: 'storm' });
		expect(describeCode(999)).toEqual({ text: 'Unknown', icon: 'cloud' });
	});

	it('reads the answers into what the module shows', () => {
		const w = readWeather('Stockholm', {
			current: { temperature_2m: 8.4, weather_code: 3 },
			daily: { time: ['2026-09-23', '2026-09-24'], weather_code: [3, 61], temperature_2m_max: [9.6, 11.2], temperature_2m_min: [4.1, 6.9] }
		});
		expect(w.now).toEqual({ temp: 8, text: 'Cloudy', icon: 'cloud' });
		expect(w.days).toHaveLength(2);
		expect(w.days[1]).toMatchObject({ high: 11, low: 7, text: 'Rain' });
	});

	it('says so when the place is unknown or the answer is wrong', () => {
		expect(() => readPlace({ results: [] })).toThrow(/not found/i);
		expect(() => readPlace({})).toThrow(/not found/i);
		expect(() => readWeather('x', { current: {} })).toThrow(/No weather/);
		expect(readPlace({ results: [{ name: 'Stockholm', latitude: 59.33, longitude: 18.07 }] })).toEqual({ name: 'Stockholm', lat: 59.33, lon: 18.07 });
	});

	it('reads the details, the next hours and the days, in Swedish too', () => {
		const answer = {
			current: { time: '2026-10-01T14:15', temperature_2m: 15.4, weather_code: 3, apparent_temperature: 13.2, relative_humidity_2m: 71, wind_speed_10m: 4.4 },
			daily: { time: ['2026-10-01', '2026-10-02'], weather_code: [3, 61], temperature_2m_max: [17, 16], temperature_2m_min: [11, 10], precipitation_probability_max: [20, 80], sunrise: ['2026-10-01T07:12'], sunset: ['2026-10-01T18:45'] },
			hourly: { time: ['2026-10-01T13:00', '2026-10-01T14:00', '2026-10-01T15:00'], temperature_2m: [14.6, 15.2, 15.9], weather_code: [3, 3, 61] }
		};
		const w = readWeather('Göteborg', answer, 'sv-SE');
		expect(w.now).toMatchObject({ text: 'Molnigt', feels: 13, humidity: 71, wind: 4, rain: 20, sunrise: '07:12', sunset: '18:45' });
		expect(w.hours.map((h) => h.hour)).toEqual(['14', '15']); // from the current hour on
		expect(w.days[1]).toMatchObject({ day: 'fre', text: 'Regn' });
		expect(details(w.now, { feels: true, wind: true, rain: true, humidity: true, sun: true, windUnit: 'kmh', locale: 'en-GB' })).toEqual(['Feels 13°', 'Wind 4 km/h', 'Rain 20%', 'Humidity 71%', '↑ 07:12 ↓ 18:45']);
		expect(details(w.now, { wind: true, windUnit: 'ms', locale: 'sv-SE' })).toEqual(['Vind 4 m/s']);
		expect(weatherUrl(1, 2, 'c', 'mph')).toContain('wind_speed_unit=mph');
	});
});
