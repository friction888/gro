// Timer and Countdown (owner's calls, 2026-10-03), the rules: the days to a date, a length typed on the tile,
// and how long is left.
// "12-24 Christmas" comes back every year; "2027-06-28 Vacation" is once, and gone once it has passed.

export type Upcoming = { name: string; days: number };

/** Each date's next day from `now` (today counts), nearest first. Lines that are not a date are skipped. */
export function upcoming(text: string, now: Date): Upcoming[] {
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const out: Upcoming[] = [];
	for (const line of text.split('\n')) {
		const m = line.trim().match(/^(?:(\d{4})-)?(\d{1,2})-(\d{1,2})\s*(.*)$/);
		if (!m) continue;
		const [year, month, day] = [m[1] ? Number(m[1]) : undefined, Number(m[2]) - 1, Number(m[3])];
		if (month > 11 || day < 1 || day > 31) continue;
		let at = new Date(year ?? today.getFullYear(), month, day);
		if (!year && at < today) at = new Date(today.getFullYear() + 1, month, day);
		if (at < today) continue;
		out.push({ name: m[4]!.trim(), days: Math.round((at.getTime() - today.getTime()) / 86_400_000) });
	}
	return out.sort((a, b) => a.days - b.days);
}

/** Time left as m:ss, or h:mm:ss from an hour; rounded up, so it shows 0:00 only when time is up. */
export function clockText(ms: number): string {
	const all = Math.max(0, Math.ceil(ms / 1000));
	const [h, m, s] = [Math.floor(all / 3600), Math.floor((all % 3600) / 60), all % 60];
	const two = (n: number) => String(n).padStart(2, '0');
	return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** A length typed on the timer, in seconds: "10" is 10 minutes, "1:30" a minute and a half, "1:00:00" an hour.
 * Null when it is not a length (or is zero). */
export function parseLength(text: string): number | null {
	const parts = text.trim().split(':');
	if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
	const n = parts.map(Number);
	const secs = n.length === 1 ? n[0]! * 60 : n.length === 2 ? n[0]! * 60 + n[1]! : n[0]! * 3600 + n[1]! * 60 + n[2]!;
	return secs > 0 && secs <= 24 * 3600 ? secs : null;
}
