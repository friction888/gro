// The machine gro runs on (owner's call, 2026-10-04): processor, memory, temperature, disks and network, for
// the System, Disk and Network Monitor modules. Read from Linux's own files (/proc, /sys), nothing to install.
// In Docker, mount the host at /host (read only) and set HOST_ROOT=/host, so these are the server's numbers,
// not the container's (see docker-compose.yml).
import { readFileSync, readdirSync, statfsSync } from 'node:fs';
import { hostname } from 'node:os';

const ROOT = process.env.HOST_ROOT ?? '';
const read = (path: string) => {
	try {
		return readFileSync(ROOT + path, 'utf8');
	} catch {
		return '';
	}
};

// ---- Rules, pure (tested) ----

/** The processor's total and idle time so far, from /proc/stat's first line. */
export function cpuTimes(stat: string): { total: number; idle: number } {
	const n = (stat.split('\n').find((l) => l.startsWith('cpu ')) ?? '').trim().split(/\s+/).slice(1).map(Number);
	const idle = (n[3] ?? 0) + (n[4] ?? 0); // idle and waiting for disks
	return { total: n.reduce((a, b) => a + b, 0), idle };
}

/** How busy the processor was between two readings, 0 to 100. */
export const cpuPercent = (a: { total: number; idle: number }, b: { total: number; idle: number }) =>
	b.total > a.total ? Math.min(100, Math.max(0, (1 - (b.idle - a.idle) / (b.total - a.total)) * 100)) : 0;

/** Memory and swap in use, in bytes: what programs hold (MemTotal less MemAvailable). */
export function memory(meminfo: string) {
	const kb = (key: string) => Number(meminfo.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'))?.[1] ?? 0) * 1024;
	return { total: kb('MemTotal'), used: kb('MemTotal') - kb('MemAvailable'), swapTotal: kb('SwapTotal'), swapUsed: kb('SwapTotal') - kb('SwapFree') };
}

const DISK_FS = /^(ext[234]|btrfs|xfs|zfs|vfat|exfat|ntfs3?|fuseblk|f2fs|bcachefs)$/;
/** Real disks from /proc/mounts: one place each (a drive mounted in several places, like btrfs parts, once,
 *  at its shortest path), system partitions (/boot) left out. */
export function diskMounts(mounts: string): { device: string; mount: string }[] {
	const out = new Map<string, string>();
	for (const line of mounts.split('\n')) {
		const [device, raw, fs] = line.split(' ');
		if (!device || !raw || !fs || !DISK_FS.test(fs)) continue;
		const mount = raw.replace(/\\040/g, ' ');
		if (/^\/boot(\/|$)/.test(mount)) continue;
		const was = out.get(device);
		if (!was || mount.length < was.length) out.set(device, mount);
	}
	return [...out].map(([device, mount]) => ({ device, mount })).sort((a, b) => a.mount.localeCompare(b.mount));
}

/** Network interfaces with bytes received and sent so far, from /proc/net/dev. */
export function netBytes(dev: string): { name: string; rx: number; tx: number }[] {
	return dev
		.split('\n')
		.slice(2)
		.map((l) => l.trim().match(/^([^:\s]+):\s*(\d+)(?:\s+\d+){7}\s+(\d+)/))
		.filter((m): m is RegExpMatchArray => !!m)
		.map((m) => ({ name: m[1]!, rx: Number(m[2]), tx: Number(m[3]) }));
}

/** Connections of the machine itself, not the virtual ones (Docker, bridges, VPNs, this machine to itself),
 *  which would count the same traffic twice. */
export const realInterface = (name: string) => !/^(lo|docker\d*|br-|veth|virbr|vnet|tailscale|tun|tap|wg|zt|cni|flannel|cali|kube)/.test(name);

/** The processor's temperature (°C) from /sys/class/hwmon, by the sensors' own names. */
export function cpuTemp(sensors: { name: string; temps: { label: string; value: number }[] }[]): number | null {
	const find = (name: string, label?: RegExp) => sensors.find((s) => s.name === name)?.temps.find((t) => !label || label.test(t.label));
	const hit =
		find('k10temp', /Tctl|Tdie/) ?? find('k10temp') ?? find('zenpower') ?? find('coretemp', /Package/) ?? find('coretemp') ?? find('cpu_thermal') ?? find('soc_thermal') ?? find('acpitz');
	return hit ? Math.round(hit.value / 100) / 10 : null;
}

// ---- Reading the machine ----

function sensors() {
	const dir = '/sys/class/hwmon';
	let names: string[] = [];
	try {
		names = readdirSync(ROOT + dir);
	} catch {
		return [];
	}
	return names.map((h) => {
		const base = `${dir}/${h}`;
		let files: string[] = [];
		try {
			files = readdirSync(ROOT + base);
		} catch {
			/* gone */
		}
		const temps = files
			.filter((f) => /^temp\d+_input$/.test(f))
			.map((f) => ({ label: read(`${base}/${f.replace('_input', '_label')}`).trim(), value: Number(read(`${base}/${f}`)) }));
		return { name: read(`${base}/name`).trim(), temps };
	});
}

export type SystemStats = {
	host: string;
	uptime: number;
	cpu: { percent: number; cores: number; temp: number | null; load: number[] };
	memory: { total: number; used: number; swapTotal: number; swapUsed: number };
	disks: { mount: string; total: number; used: number }[];
	network: { name: string; rx: number; tx: number; rxTotal: number; txTotal: number }[];
};

let last: { at: number; cpu: ReturnType<typeof cpuTimes>; net: ReturnType<typeof netBytes> } | undefined;
let kept: { at: number; stats: SystemStats } | undefined;

/** The machine now. Rates (processor, network) are over the time since the last reading; kept 1.5 seconds, so
 *  several modules and tabs share one reading. */
export async function systemStats(): Promise<SystemStats> {
	if (kept && Date.now() - kept.at < 1500) return kept.stats;
	if (!last) {
		// The first time: two readings a moment apart, so there is something to compare.
		last = { at: Date.now(), cpu: cpuTimes(read('/proc/stat')), net: netBytes(read(ROOT ? '/proc/1/net/dev' : '/proc/net/dev')) };
		await new Promise((r) => setTimeout(r, 250));
	}
	const now = { at: Date.now(), cpu: cpuTimes(read('/proc/stat')), net: netBytes(read(ROOT ? '/proc/1/net/dev' : '/proc/net/dev')) };
	const secs = Math.max(0.001, (now.at - last.at) / 1000);
	const before = new Map(last.net.map((n) => [n.name, n]));
	const stats: SystemStats = {
		host: read('/etc/hostname').trim() || hostname(),
		uptime: Math.round(Number(read('/proc/uptime').split(' ')[0] ?? 0)),
		cpu: {
			percent: cpuPercent(last.cpu, now.cpu),
			cores: read('/proc/stat').split('\n').filter((l) => /^cpu\d/.test(l)).length,
			temp: cpuTemp(sensors()),
			load: read('/proc/loadavg').split(' ').slice(0, 3).map(Number)
		},
		memory: memory(read('/proc/meminfo')),
		disks: diskMounts(read(ROOT ? '/proc/1/mounts' : '/proc/mounts')).flatMap(({ mount }) => {
			try {
				// In Docker the main disk is read through a file on it (only parts of the server are mounted, docker-compose.yml).
				const s = statfsSync(ROOT + (ROOT && mount === '/' ? '/etc/hostname' : mount));
				return [{ mount, total: s.blocks * s.bsize, used: (s.blocks - s.bfree) * s.bsize }];
			} catch {
				return [];
			}
		}),
		network: now.net
			.filter((n) => realInterface(n.name) && n.rx + n.tx > 0) // a connection never used (Wi-Fi off) is left out
			.map((n) => {
				const b = before.get(n.name) ?? n;
				return { name: n.name, rx: Math.max(0, (n.rx - b.rx) / secs), tx: Math.max(0, (n.tx - b.tx) / secs), rxTotal: n.rx, txTotal: n.tx };
			})
	};
	last = now;
	kept = { at: Date.now(), stats };
	return stats;
}
