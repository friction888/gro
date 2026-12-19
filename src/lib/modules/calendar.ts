// The Calendar module's rules (owner's call, 2026-10-03): the month as weeks from Monday, ISO week numbers,
// which days have events, and events added in gro (kept in the module, one per line: "2026-10-06 14:00 Dentist"
// or "2026-10-09 Kalle 40" for all day). Pure; dates are local days.

/** `own`: an event added in gro (its line in the module's list), not from the calendar link. */
export type CalEvent = { title: string; start: string; end: string; allDay: boolean; own?: number; place?: string; notes?: string; link?: string; colour?: string };

/** A local day as 2026-10-03. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The weeks shown for a month: Monday to Sunday, from the week the 1st is in to the week the last day is in. */
export function monthGrid(year: number, month: number): Date[][] {
	const first = new Date(year, month, 1);
	const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
	const last = new Date(year, month + 1, 0);
	const weeks: Date[][] = [];
	for (let d = start; d <= last; ) {
		const week = Array.from({ length: 7 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i));
		weeks.push(week);
		d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
	}
	return weeks;
}

/** ISO week number (weeks from Monday; week 1 holds the year's first Thursday). */
export function isoWeek(d: Date): number {
	const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
	t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
	const jan4 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
	return 1 + Math.round((t.getTime() - jan4.getTime()) / 86_400_000 / 7 - 0.5 + ((jan4.getUTCDay() + 6) % 7) / 7);
}

/** The local days an event is on: all-day events up to (not including) their end date, others up to their end. */
export function daysOf(e: CalEvent): string[] {
	const [a, b] = e.allDay ? [new Date(e.start + 'T00:00'), new Date(e.end + 'T00:00')] : [new Date(e.start), new Date(e.end)];
	const out: string[] = [];
	for (let d = new Date(a.getFullYear(), a.getMonth(), a.getDate()); d < b || out.length === 0; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
		out.push(dayKey(d));
		if (out.length > 62) break;
	}
	return out;
}

/** Events added in gro, from their lines; a timed one lasts an hour. Lines that are not an event are skipped. */
export function ownEvents(text: string): CalEvent[] {
	const out: CalEvent[] = [];
	text.split('\n').forEach((line, i) => {
		const m = line.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2}))?\s+(.+)$/);
		if (!m) return;
		const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
		if (m[4] === undefined) {
			out.push({ title: m[6]!, start: dayKey(new Date(y, mo, d)), end: dayKey(new Date(y, mo, d + 1)), allDay: true, own: i });
		} else {
			const at = new Date(y, mo, d, Number(m[4]), Number(m[5]));
			out.push({ title: m[6]!, start: at.toISOString(), end: new Date(at.getTime() + 3_600_000).toISOString(), allDay: false, own: i });
		}
	});
	return out;
}

/** The list with an event added (time "" for all day), in date order. */
export function addOwn(text: string, day: string, time: string, title: string): string {
	const line = [day, time, title.trim().replace(/\s+/g, ' ')].filter(Boolean).join(' ');
	return [...text.split('\n').filter((l) => l.trim()), line].sort().join('\n');
}

/** The list without line `i`. */
export const removeOwn = (text: string, i: number) => text.split('\n').filter((_, n) => n !== i).join('\n');

/** Plain text from an event's description (Google writes some HTML in it), at most 1500 characters. */
export function plainNotes(s: string): string {
	return s
		.replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, '\n')
		.replace(/<[^>]*>/g, '')
		.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
		.replace(/[ \t]+\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim()
		.slice(0, 1500);
}

/** Each event once when two sources bring it (the calendar link and Google Calendar, the same calendar): by title and
 * start, the one with a colour kept. */
export function onceEach(events: CalEvent[]): CalEvent[] {
	const kept = new Map<string, CalEvent>();
	for (const e of events) {
		const key = `${e.title.trim().toLowerCase()}|${e.allDay ? e.start : new Date(e.start).getTime()}`;
		const had = kept.get(key);
		if (!had || (!had.colour && e.colour)) kept.set(key, e);
	}
	return [...kept.values()];
}

/** The colours of a day's events, each once and at most three, for the dots under it ('' for one without a colour). */
export function dayColours(events: CalEvent[]): Map<string, string[]> {
	const out = new Map<string, string[]>();
	for (const e of events)
		for (const d of daysOf(e)) {
			const list = out.get(d) ?? [];
			if (list.length < 3 && !list.includes(e.colour ?? '')) list.push(e.colour ?? '');
			out.set(d, list);
		}
	return out;
}

