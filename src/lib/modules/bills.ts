// Subscriptions and bills (owner's calls, 2026-10-07): entered by hand in Modules (no service, nothing leaves
// gro), each with a price, how often it is charged and a charge date; the tile shows what they cost a month and
// the next charges. One currency per module, no converting. Pure TypeScript.

export type Every = 'week' | 'month' | 'quarter' | 'year';
export type Bill = { name: string; price: number; every: Every; date: string };

export const EVERY: [Every, string][] = [['week', 'Every week'], ['month', 'Every month'], ['quarter', 'Every 3 months'], ['year', 'Every year']];
export const CURRENCIES = ['SEK', 'EUR', 'USD', 'GBP', 'NOK', 'DKK'];
/** What one charge comes to a month. */
const PER_MONTH: Record<Every, number> = { week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 };

/** "2026-10-07" as a local date, or null. */
function parse(iso: string): Date | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	return m ? new Date(+m[1]!, +m[2]! - 1, +m[3]!) : null;
}
/** `n` periods after `from`, a month's day kept where it can be (31 January + 1 month is 28 or 29 February). */
function after(from: Date, every: Every, n: number): Date {
	if (every === 'week') return new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7 * n);
	const months = n * (every === 'month' ? 1 : every === 'quarter' ? 3 : 12);
	const last = new Date(from.getFullYear(), from.getMonth() + months + 1, 0).getDate();
	return new Date(from.getFullYear(), from.getMonth() + months, Math.min(from.getDate(), last));
}

/** The next charge on or after `today`, counted from any charge date (past ones roll on). */
export function nextCharge(b: Bill, today: Date): Date | null {
	const start = parse(b.date);
	if (!start) return null;
	const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	let n = 0;
	// A rough first jump, then step: never more than a few loops, even for an old date.
	if (start < day) n = Math.max(0, Math.floor((day.getTime() - start.getTime()) / (PER_MONTH[b.every] ** -1 * 30.4 * 86_400_000)) - 1);
	while (after(start, b.every, n) < day) n++;
	return after(start, b.every, n);
}

/** What they all cost a month, and a year. */
export function totals(bills: Bill[]): { month: number; year: number } {
	const month = bills.reduce((s, b) => s + b.price * PER_MONTH[b.every], 0);
	return { month, year: month * 12 };
}

/** The charges coming up, soonest first: each bill once, with its date and days from today. */
export function upcoming(bills: Bill[], today: Date): (Bill & { on: Date; days: number })[] {
	const day = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
	return bills
		.flatMap((b) => {
			const on = nextCharge(b, today);
			return on ? [{ ...b, on, days: Math.round((on.getTime() - day) / 86_400_000) }] : [];
		})
		.sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
}

/** "today", "tomorrow", "in 5 days", then the date. */
export function when(days: number, on: Date, locale = 'en-GB'): string {
	if (days === 0) return 'today';
	if (days === 1) return 'tomorrow';
	if (days < 14) return `in ${days} days`;
	return on.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

/** Money as people write it: "119 kr", "€9.99", "$12". Swedish style for the Nordic crowns. */
export function money(n: number, currency: string, round = false): string {
	const locale = ['SEK', 'NOK', 'DKK'].includes(currency) ? 'sv-SE' : 'en-GB';
	const digits = round || Number.isInteger(n) ? 0 : 2;
	return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** The stored list, never throwing; bad rows left out. */
export function readBills(raw: unknown): Bill[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v)
			? v.filter((b) => typeof b?.name === 'string' && Number.isFinite(b.price) && EVERY.some(([e]) => e === b.every) && typeof b.date === 'string')
			: [];
	} catch {
		return [];
	}
}
