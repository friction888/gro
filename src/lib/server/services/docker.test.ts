import { describe, expect, it } from 'vitest';
import { readContainers, since } from './docker';

describe('docker', () => {
	it('makes Docker status lines short', () => {
		expect(since('Up 3 days (healthy)')).toBe('3d');
		expect(since('Exited (0) 2 hours ago')).toBe('2h');
		expect(since('Up About an hour')).toBe('1h');
		expect(since('Up Less than a second')).toBe('now');
		expect(since('Up 45 seconds')).toBe('now');
		expect(since('Up 2 weeks')).toBe('2w');
		expect(since('Created')).toBe('');
	});

	it('reads the container list, with health and app icons, by name', () => {
		const got = readContainers([
			{ Names: ['/pihole'], Image: 'pihole/pihole:latest', State: 'running', Status: 'Up 3 days (healthy)' },
			{ Names: ['/media'], Image: 'lscr.io/linuxserver/jellyfin:10.9', State: 'exited', Status: 'Exited (137) 2 hours ago' },
			{ Names: ['/ha'], Image: 'ghcr.io/home-assistant/home-assistant:stable', State: 'running', Status: 'Up 14 hours (unhealthy)', Labels: {} },
			{ Names: ['/mystery'], Image: 'sha256:abc', State: 'running', Status: 'Up 2 minutes', Labels: { 'com.docker.compose.service': 'server' } }
		]);
		expect(got).toEqual([
			{ name: 'ha', image: 'ghcr.io/home-assistant/home-assistant:stable', imageId: '', state: 'running', since: '14h', health: 'unhealthy', icon: 'home-assistant' },
			{ name: 'media', image: 'lscr.io/linuxserver/jellyfin:10.9', imageId: '', state: 'exited', since: '2h', health: '', icon: 'jellyfin' },
			{ name: 'mystery', image: 'sha256:abc', imageId: '', state: 'running', since: '2m', health: '', icon: null },
			{ name: 'pihole', image: 'pihole/pihole:latest', imageId: '', state: 'running', since: '3d', health: 'healthy', icon: 'pi-hole' }
		]);
		expect(() => readContainers({ message: 'nope' })).toThrow(/no container list/);
	});
});

describe('Docker ports', () => {
	it('reads published ports once each, marks the proxy and local-only ones', async () => {
		const { readPorts, readBindings } = await import('./docker');
		const ports = readPorts([
			{ Id: 'aaaaaaaaaaaa', Names: ['/nextcloud'], Image: 'lscr.io/linuxserver/nextcloud:35', State: 'running', Ports: [{ IP: '0.0.0.0', PrivatePort: 443, PublicPort: 443, Type: 'tcp' }, { IP: '::', PrivatePort: 443, PublicPort: 443, Type: 'tcp' }, { PrivatePort: 9000, Type: 'tcp' }] },
			{ Id: 'bbbbbbbbbbbb', Names: ['/docker-proxy'], Image: 'tecnativa/docker-socket-proxy', State: 'running', Ports: [{ IP: '127.0.0.1', PrivatePort: 2375, PublicPort: 2375, Type: 'tcp' }] }
		]);
		expect(ports.map((p) => [p.container, p.port, p.local, p.guard, p.icon])).toEqual([
			['nextcloud', 443, false, false, 'nextcloud'],
			['docker-proxy', 2375, true, true, null]
		]);
		expect(readBindings({ HostConfig: { PortBindings: { '8080/tcp': [{ HostIp: '', HostPort: '8081' }, { HostIp: '::', HostPort: '8081' }] } } })).toEqual([{ port: 8081, proto: 'tcp', target: 8080, local: false }]);
	});
});
