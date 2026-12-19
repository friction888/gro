// Docker (owner's calls, 2026-10-05): the containers on the owner's server and whether each is running. Read
// through a connection, normally a read-only docker-socket-proxy on the server (CONTAINERS=1), so gro can list
// containers and nothing else. Look only: gro never starts or stops one.
import { serviceFetch, type Connection } from '#lib/server/connections.js';
import { appIconFor } from '#lib/server/iconsets.js';

/** `since`: how long it has been up, or since it stopped ("3d", "2h"); `health`: from its health check, if any;
 * `imageId`: the exact image it runs (a new one means it was updated);
 * `icon`: its app's icon (Dashboard Icons), when one matches. */
export type Container = { name: string; image: string; imageId: string; state: string; since: string; health: '' | 'healthy' | 'unhealthy' | 'starting'; icon: string | null };
export type DockerInfo = { version: string; containers: Container[] };

const UNITS: Record<string, string> = { minute: 'm', hour: 'h', day: 'd', week: 'w', month: 'mo', year: 'y' };

/** Docker's status line made short: "Up 3 days (healthy)" → "3d", "Exited (0) 2 hours ago" → "2h",
 * "Up About an hour" → "1h", "Up Less than a second" → "now". */
export function since(status: string): string {
	const m = status.match(/(\d+|an?|about an?|less than an?)\s+(second|minute|hour|day|week|month|year)s?/i);
	if (!m) return '';
	if (/^less/i.test(m[1]!) || m[2]!.toLowerCase() === 'second') return 'now';
	const n = /^\d+$/.test(m[1]!) ? m[1] : '1';
	return `${n}${UNITS[m[2]!.toLowerCase()]}`;
}

/** Docker's container list (GET /containers/json?all=1) read into what the module shows, by name. */
export function readContainers(list: unknown): Container[] {
	if (!Array.isArray(list)) throw new Error('Docker gave no container list.');
	return list
		.map((c): Container => {
			const name = String(c?.Names?.[0] ?? c?.Id ?? '').replace(/^\//, '');
			const image = String(c?.Image ?? '');
			const status = String(c?.Status ?? '');
			const health = /\(unhealthy\)/.test(status) ? 'unhealthy' : /\(health: starting\)/.test(status) ? 'starting' : /\(healthy\)/.test(status) ? 'healthy' : '';
			const service = String(c?.Labels?.['com.docker.compose.service'] ?? '');
			// "lscr.io/linuxserver/nextcloud:latest" → nextcloud; then the compose service and the name.
			const fromImage = image.split('@')[0]!.split('/').pop()!.split(':')[0]!;
			return { name, image, imageId: String(c?.ImageID ?? ''), state: String(c?.State ?? ''), since: since(status), health, icon: appIconFor([fromImage, service, name]) };
		})
		.sort((a, b) => a.name.localeCompare(b.name));
}

/** The containers through one connection. Throws with what to do when Docker cannot be read. */
export async function dockerInfo(c: Connection): Promise<DockerInfo> {
	const root = c.url.replace(/\/+$/, '');
	const ask = async (path: string) => {
		const res = await serviceFetch(`${root}${path}`).catch(() => {
			throw new Error(`Docker did not answer at ${root}. Is the proxy running, and its port open?`);
		});
		if (res.status === 403) throw new Error('The proxy does not let gro read containers: set CONTAINERS=1 on it.');
		if (!res.ok) throw new Error(`Docker answered ${res.status} at ${root}${path}.`);
		return res.json().catch(() => {
			throw new Error(`That address does not answer like Docker: ${root}.`);
		});
	};
	const [version, list] = await Promise.all([ask('/version').catch(() => ({ Version: '' })), ask('/containers/json?all=1')]);
	return { version: String(version?.Version ?? ''), containers: readContainers(list) };
}

// ---- Ports (owner's calls, 2026-10-12) ----

/** A port a container publishes on the server. `local`: bound to 127.0.0.1 only; `stopped`: the container is not
 * running, so the port is free until it starts again; `guard`: gro will not stop it (the Docker proxy itself: once
 * stopped, gro could not start anything again). */
export type DockerPort = { port: number; proto: string; target: number; local: boolean; container: string; id: string; stopped: boolean; icon: string | null; guard: boolean };

const isProxy = (image: string) => /docker-socket-proxy|socket-proxy/i.test(image);

/** The published ports in Docker's container list (running containers), each port and protocol once. */
export function readPorts(list: unknown): DockerPort[] {
	if (!Array.isArray(list)) throw new Error('Docker gave no container list.');
	const seen = new Set<string>();
	return list.flatMap((c) =>
		(Array.isArray(c?.Ports) ? c.Ports : [])
			.filter((p: { PublicPort?: number }) => p.PublicPort)
			.flatMap((p: { PublicPort: number; PrivatePort: number; Type: string; IP?: string }): DockerPort[] => {
				const key = `${p.PublicPort}/${p.Type}/${c.Id}`;
				if (seen.has(key)) return []; // IPv4 and IPv6 each list it
				seen.add(key);
				const name = String(c.Names?.[0] ?? c.Id).replace(/^\//, '');
				return [{ port: p.PublicPort, proto: p.Type, target: p.PrivatePort, local: p.IP === '127.0.0.1' || p.IP === '::1', container: name, id: String(c.Id), stopped: c.State !== 'running', icon: appIconFor([name, String(c.Image ?? '').split('/').pop()!.split(':')[0]!]), guard: isProxy(String(c.Image ?? '')) }];
			})
	);
}

/** A stopped container's ports, from its settings (GET /containers/<id>/json → HostConfig.PortBindings). */
export function readBindings(inspect: unknown): { port: number; proto: string; target: number; local: boolean }[] {
	const b = (inspect as { HostConfig?: { PortBindings?: Record<string, { HostIp?: string; HostPort?: string }[] | null> } })?.HostConfig?.PortBindings ?? {};
	const seen = new Set<string>();
	return Object.entries(b).flatMap(([spec, binds]) => {
		const [target, proto] = spec.split('/');
		return (binds ?? []).flatMap((x) => {
			const port = Number(x.HostPort);
			if (!port || seen.has(`${port}/${proto}`)) return [];
			seen.add(`${port}/${proto}`);
			return [{ port, proto: proto ?? 'tcp', target: Number(target), local: x.HostIp === '127.0.0.1' }];
		});
	});
}

/** Every published port on the server, running containers and stopped ones, lowest first. */
export async function dockerPorts(c: Connection): Promise<DockerPort[]> {
	const root = c.url.replace(/\/+$/, '');
	const get = async (path: string) => {
		const res = await serviceFetch(`${root}${path}`).catch(() => {
			throw new Error(`Docker did not answer at ${root}.`);
		});
		if (!res.ok) throw new Error(`Docker answered ${res.status} at ${root}${path}.`);
		return res.json();
	};
	const list = await get('/containers/json?all=1');
	const ports = readPorts(list);
	const stopped = (list as { Id: string; State: string; Names?: string[]; Image?: string }[]).filter((x) => x.State !== 'running');
	for (const s of stopped) {
		const name = String(s.Names?.[0] ?? s.Id).replace(/^\//, '');
		const binds = readBindings(await get(`/containers/${s.Id}/json`).catch(() => null));
		ports.push(...binds.map((b) => ({ ...b, container: name, id: s.Id, stopped: true, icon: appIconFor([name]), guard: isProxy(String(s.Image ?? '')) })));
	}
	return ports.sort((a, b) => a.port - b.port || a.container.localeCompare(b.container));
}

/** Stop or start one container. The proxy must allow it (ALLOW_STOP=1, ALLOW_START=1 on docker-socket-proxy). */
export async function dockerAction(c: Connection, id: string, action: 'stop' | 'start') {
	if (!/^[0-9a-f]{12,64}$/.test(id)) throw new Error('That is not a container.');
	const root = c.url.replace(/\/+$/, '');
	const res = await serviceFetch(`${root}/containers/${id}/${action}`, { method: 'POST' }).catch(() => {
		throw new Error(`Docker did not answer at ${root}.`);
	});
	if (res.status === 403) throw new Error('The Docker proxy does not let gro stop or start containers: add ALLOW_STOP=1 and ALLOW_START=1 to it on the server.');
	if (!res.ok && res.status !== 304) throw new Error(`Docker answered ${res.status}.`);
}
