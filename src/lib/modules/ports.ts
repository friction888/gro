// Ports (owner's calls, 2026-10-12; Ports.svelte): is a port free, and which ports are wanted twice. Pure.

type Used = { port: number; by: string; stopped?: boolean };
/** Who uses port `n`: running users first; free when nobody runs on it (a stopped container still wants it). */
export function portAnswer(n: number, used: Used[]): { free: boolean; running: string[]; waiting: string[] } {
	const on = used.filter((u) => u.port === n);
	return { free: !on.some((u) => !u.stopped), running: on.filter((u) => !u.stopped).map((u) => u.by), waiting: on.filter((u) => u.stopped).map((u) => u.by) };
}
/** Ports more than one container wants: they clash when both run. */
export function clashes(used: { port: number; by: string }[]): number[] {
	const by = new Map<number, Set<string>>();
	for (const u of used) by.set(u.port, (by.get(u.port) ?? new Set()).add(u.by));
	return [...by].filter(([, s]) => s.size > 1).map(([p]) => p);
}

/** What usually listens on a well-known port: a guess, shown when gro may not see the program itself. */
const KNOWN: Record<number, string> = { 22: 'SSH', 53: 'DNS', 80: 'a web server', 443: 'a web server (https)', 631: 'printing (CUPS)', 1716: 'KDE Connect', 3000: 'a web app', 4760: 'gro', 3306: 'MySQL or MariaDB', 5353: 'local names (mDNS)', 5355: 'name lookup (LLMNR)', 5432: 'PostgreSQL', 6379: 'Redis', 8080: 'a web server', 8443: 'a web server (https)', 9090: 'Prometheus or Cockpit', 11434: 'Ollama', 19999: 'Netdata', 32400: 'Plex' };
export const guess = (port: number) => KNOWN[port] ?? '';
