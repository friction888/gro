// Ports (owner's calls, 2026-10-12): the ports open on the machine gro runs on (the desktop now, the server once gro
// moves there), read from Linux's own files: /proc/net/tcp and tcp6 for what listens, /proc/<pid>/fd for which
// program holds each one (only programs gro may look at; the rest are "unknown"). In Docker, HOST_ROOT=/host
// makes these the host's, as for the System Monitor. Close (owner, 2026-10-12) ends the program holding a port, only
// one of the owner's own (one gro can see) and never gro itself; not when gro runs in Docker (HOST_ROOT).
import { readFileSync, readdirSync, readlinkSync } from 'node:fs';

const ROOT = process.env.HOST_ROOT ?? '';
const read = (path: string) => {
	try {
		return readFileSync(ROOT + path, 'utf8');
	} catch {
		return '';
	}
};

/** `local`: only this machine can reach it (127.0.0.1 or ::1), not the network. `pid`: the program, when gro may
 * end it (one of the owner's own, not gro itself); null for system programs. */
export type HostPort = { port: number; local: boolean; program: string; pid: number | null };

/** An address from /proc/net/tcp(6) ("0100007F", little-endian groups) as text. */
export function address(hex: string): string {
	if (hex.length === 8) return hex.match(/../g)!.reverse().map((b) => parseInt(b, 16)).join('.');
	const words = hex.match(/.{8}/g)!.map((w) => w.match(/../g)!.reverse().join(''));
	const groups = words.join('').match(/.{4}/g)!.map((g) => parseInt(g, 16).toString(16));
	const ip = groups.join(':').replace(/(^|:)0(:0)+(:|$)/, '::');
	return ip === '0:0:0:0:0:0:0:0' ? '::' : ip;
}

/** The listening sockets in a /proc/net/tcp or tcp6 file: port, address and the socket's inode. */
export function listening(text: string): { port: number; ip: string; inode: string }[] {
	return text
		.split('\n')
		.slice(1)
		.map((l) => l.trim().split(/\s+/))
		.filter((f) => f[3] === '0A' && f[1]?.includes(':'))
		.map((f) => {
			const [ip, port] = f[1]!.split(':');
			return { port: parseInt(port!, 16), ip: address(ip!), inode: f[9] ?? '' };
		});
}

const isLocal = (ip: string) => ip.startsWith('127.') || ip === '::1' || ip === '::ffff:127.0.0.1';

/** Which program holds each socket inode, for the programs gro may look at. */
function programs(): Map<string, { name: string; pid: number; mine: boolean }> {
	const out = new Map<string, { name: string; pid: number; mine: boolean }>();
	const uid = process.getuid?.();
	let pids: string[] = [];
	try {
		pids = readdirSync(`${ROOT}/proc`).filter((p) => /^\d+$/.test(p));
	} catch {
		return out;
	}
	for (const pid of pids) {
		let fds: string[];
		try {
			fds = readdirSync(`${ROOT}/proc/${pid}/fd`);
		} catch {
			continue; // someone else's program
		}
		const name = read(`/proc/${pid}/comm`).trim();
		// The same user as gro: even if gro runs as root, system programs are never offered for closing.
		const mine = uid !== undefined && uid !== 0 && read(`/proc/${pid}/status`).match(/^Uid:\s+(\d+)/m)?.[1] === String(uid);
		for (const fd of fds) {
			try {
				const m = readlinkSync(`${ROOT}/proc/${pid}/fd/${fd}`).match(/^socket:\[(\d+)\]$/);
				if (m) out.set(m[1]!, { name, pid: Number(pid), mine });
			} catch {
				// gone, or not ours
			}
		}
	}
	return out;
}

/** The ports this machine listens on (TCP), each once, lowest first. */
export function hostPorts(): HostPort[] {
	const net = (f: string) => read(ROOT ? `/proc/1/net/${f}` : `/proc/net/${f}`);
	const socks = [...listening(net('tcp')), ...listening(net('tcp6'))];
	const owners = programs();
	const byPort = new Map<number, HostPort>();
	for (const s of socks) {
		const was = byPort.get(s.port);
		const owner = owners.get(s.inode);
		const pid = owner && owner.mine && !ROOT && owner.pid !== process.pid && owner.pid > 1 ? owner.pid : (was?.pid ?? null);
		// Open to the network if any of its sockets is.
		byPort.set(s.port, { port: s.port, local: (was?.local ?? true) && isLocal(s.ip), program: owner?.name || was?.program || '', pid });
	}
	return [...byPort.values()].sort((a, b) => a.port - b.port);
}

/** End the program holding `port`, if it is still `pid` and gro may end it (see hostPorts). */
export function endProgram(port: number, pid: number) {
	const now = hostPorts().find((p) => p.port === port);
	if (!now || now.pid !== pid) throw new Error('That program no longer holds the port.');
	process.kill(pid, 'SIGTERM');
}
