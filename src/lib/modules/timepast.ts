// Time past (owner's call, 2026-10-03): how much of the day, the week (from Monday), the month and the year
// has gone, each 0 to 1. Worked out on the local calendar, so a day with a clock change is still one day.

export type Span = 'day' | 'week' | 'month' | 'year';
export const SPANS: Span[] = ['day', 'week', 'month', 'year'];

export function timePast(now: Date): Record<Span, number> {
	const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
	const part = (from: Date, to: Date) => (now.getTime() - from.getTime()) / (to.getTime() - from.getTime());
	const monday = d - ((now.getDay() + 6) % 7);
	return {
		day: part(new Date(y, m, d), new Date(y, m, d + 1)),
		week: part(new Date(y, m, monday), new Date(y, m, monday + 7)),
		month: part(new Date(y, m, 1), new Date(y, m + 1, 1)),
		year: part(new Date(y, 0, 1), new Date(y + 1, 0, 1))
	};
}

/** Whole percent, rounded down: 100% only once it is over. */
export const percent = (f: number) => Math.min(100, Math.max(0, Math.floor(f * 100)));
