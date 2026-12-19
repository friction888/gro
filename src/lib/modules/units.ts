// Numbers for the monitor modules, readable: bytes as KB, MB, GB (powers of 1000, as disks are sold), a speed
// per second, and how long a machine has been up.

/** 774 GB, 9.1 GB, 512 MB: three figures at most. */
export function bytes(n: number, locale = 'en-GB'): string {
	const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
	let i = 0;
	while (n >= 1000 && i < units.length - 1) (n /= 1000), i++;
	const digits = n >= 100 || i === 0 ? 0 : 1;
	return `${n.toLocaleString(locale, { maximumFractionDigits: digits })} ${units[i]}`; // 8 GB, not 8.0 GB
}

/** A speed: bytes per second as 1.2 MB/s, or in bits as 9.6 Mbit/s. */
export function rate(perSecond: number, bits = false, locale = 'en-GB'): string {
	if (!bits) return `${bytes(perSecond, locale)}/s`;
	return `${bytes(perSecond * 8, locale).replace(/B$/, 'bit')}/s`;
}

/** Up 3 days, 4 h; 4 h 12 min; 12 min. */
export function uptime(seconds: number, sv = false): string {
	const [d, h, m] = [Math.floor(seconds / 86400), Math.floor((seconds % 86400) / 3600), Math.floor((seconds % 3600) / 60)];
	if (d) return `${d} ${sv ? (d === 1 ? 'dag' : 'dagar') : d === 1 ? 'day' : 'days'}, ${h} h`;
	return h ? `${h} h ${m} min` : `${m} min`;
}
