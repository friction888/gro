// Live text (owner's call, 2026-09-29): words in braces in a Text module fill themselves in. Pure TypeScript.

/** The words there are, for the hint under the Name. */
export const LIVE_WORDS = ['{greeting}', '{date}', '{time}', '{day}', '{week}', '{year}', '{name}'];

/** Good morning (5–12), afternoon (12–18), evening (18–23), night. */
export function greeting(d: Date): string {
	const h = d.getHours();
	return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : h >= 18 && h < 23 ? 'Good evening' : 'Good night';
}

/** The ISO week number: weeks start on Monday; week 1 holds the year's first Thursday. */
export function isoWeek(d: Date): number {
	const day = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
	day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7)); // the Thursday of this week
	return Math.ceil(((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

/**
 * `text` with its live words filled in for `d`: {greeting}, {date} (Monday 29 September), {time} (14:05), and
 * (owner's call, 2026-10-01) {day} (Monday), {week} (40), {year} (2026), {name} (Settings → Your name).
 */
export function fillLive(text: string, d: Date, locale = 'en-GB', name = ''): string {
	return text
		.replaceAll('{greeting}', greeting(d))
		.replaceAll('{day}', d.toLocaleDateString(locale, { weekday: 'long' }))
		.replaceAll('{week}', String(isoWeek(d)))
		.replaceAll('{year}', String(d.getFullYear()))
		.replaceAll('{name}', name)
		.replaceAll('{date}', d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''))
		.replaceAll('{time}', d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }));
}

/** Whether `text` has live words (so it needs redrawing as time goes by). */
export const isLive = (text: string) => LIVE_WORDS.some((w) => text.includes(w));
