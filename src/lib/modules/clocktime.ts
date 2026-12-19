// What a Clock shows (owner's calls, 2026-10-01): the time in a time zone, the date in one of three formats. Pure, tested.

/** Hours, minutes and seconds of `now` in time zone `tz` ('' for this computer's own). */
export function partsIn(now: Date, tz: string): { h: number; m: number; s: number } {
	const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now);
	const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
	return { h: n('hour'), m: n('minute'), s: n('second') };
}

/** The time as text: 24-hour or not, with seconds or not. */
export const timeText = (now: Date, o: { locale: string; tz: string; h24: boolean; seconds: boolean }) =>
	now.toLocaleTimeString(o.locale, { timeZone: o.tz || undefined, hour: '2-digit', minute: '2-digit', second: o.seconds ? '2-digit' : undefined, hour12: !o.h24 });

/** The date: Long (Thursday 1 October), Short (Thu 1 Oct) or Numeric (2026-10-01). */
export function dateText(now: Date, o: { locale: string; tz: string; format: string }): string {
	const timeZone = o.tz || undefined;
	if (o.format === 'numeric') return now.toLocaleDateString('sv-SE', { timeZone }); // the YYYY-MM-DD form
	if (o.format === 'short') return now.toLocaleDateString(o.locale, { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
	return now.toLocaleDateString(o.locale, { timeZone, weekday: 'long', day: 'numeric', month: 'long' });
}

/** A time zone's place name for under the time: "America/New_York" is "New York". */
export const placeOf = (tz: string) => tz.split('/').pop()!.replace(/_/g, ' ');

/** Every time zone this browser knows, for the setting (the computer's own first, as ''). */
export const ZONES: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
