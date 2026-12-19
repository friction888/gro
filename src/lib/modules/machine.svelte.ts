// The machine gro runs on, for the monitor modules: /api/system, read again every `every` ms while a module
// that wants it is on the page and the tab is shown (src/lib/server/system.ts keeps one reading for 1.5 s, so they share it).
export type Machine = {
	host: string;
	uptime: number;
	cpu: { percent: number; cores: number; temp: number | null; load: number[] };
	memory: { total: number; used: number; swapTotal: number; swapUsed: number };
	disks: { mount: string; total: number; used: number }[];
	network: { name: string; rx: number; tx: number; rxTotal: number; txTotal: number }[];
};

/** Follow the machine: call inside a component; `onread` gets each reading. */
export function follow(every: number, onread: (m: Machine) => void, onfail: (why: string) => void) {
	$effect(() => {
		let gone = false;
		const read = async () => {
			// Not while the tab is hidden: gro is the new-tab page, so many tabs can be open at once (speed check,
			// 2026-10-05). A shown tab reads again within `every`.
			if (document.hidden) return;
			const res = await fetch('/api/system').catch(() => null);
			if (gone) return;
			if (res?.ok) onread(await res.json());
			else onfail('gro could not read this machine.');
		};
		read();
		const t = setInterval(read, every);
		return () => ((gone = true), clearInterval(t));
	});
}

/** Disk Monitor's own names for disks ({ mount: name }) and the disks it leaves out (mounts), never throwing. */
export function readDiskNames(raw: unknown): Record<string, string> {
	try {
		const v = JSON.parse(String(raw || '{}'));
		return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === 'string' && n)) as Record<string, string> : {};
	} catch {
		return {};
	}
}
export function readHidden(raw: unknown): string[] {
	try {
		const v = JSON.parse(String(raw || '[]'));
		return Array.isArray(v) ? v.filter((m) => typeof m === 'string') : [];
	} catch {
		return [];
	}
}

/** A disk's automatic name: System for the main one, else the last part of where it is mounted. */
export const diskName = (mount: string) => (mount === '/' ? 'System' : (mount.split('/').filter(Boolean).at(-1) ?? mount));
