import { describe, expect, it } from 'vitest';
import { cpuPercent, cpuTemp, cpuTimes, diskMounts, memory, netBytes, realInterface } from './system';

describe('reading the machine', () => {
	it('processor: busy share between two readings', () => {
		const a = cpuTimes('cpu  100 0 100 700 100 0 0 0 0 0\ncpu0 1 2 3');
		const b = cpuTimes('cpu  150 0 150 750 100 0 0 0 0 0');
		expect(a).toEqual({ total: 1000, idle: 800 });
		expect(cpuPercent(a, b)).toBeCloseTo(66.7, 1);
		expect(cpuPercent(b, b)).toBe(0);
	});
	it('memory in use is total less available', () => {
		expect(memory('MemTotal:       16000 kB\nMemFree: 1 kB\nMemAvailable:    6000 kB\nSwapTotal: 2000 kB\nSwapFree: 1500 kB')).toEqual({
			total: 16000 * 1024,
			used: 10000 * 1024,
			swapTotal: 2000 * 1024,
			swapUsed: 500 * 1024
		});
	});
	it('disks: one place per drive (btrfs parts once, at the shortest path), no /boot, no pretend file systems', () => {
		const m = [
			'/dev/nvme0n1p2 /home btrfs rw 0 0',
			'/dev/nvme0n1p2 / btrfs rw 0 0',
			'/dev/nvme0n1p1 /boot/efi vfat rw 0 0',
			'/dev/sda1 /mnt/My\\040Media ext4 rw 0 0',
			'tmpfs /tmp tmpfs rw 0 0',
			'overlay /var/lib/docker/x overlay rw 0 0'
		].join('\n');
		expect(diskMounts(m)).toEqual([
			{ device: '/dev/nvme0n1p2', mount: '/' },
			{ device: '/dev/sda1', mount: '/mnt/My Media' }
		]);
	});
	it('network: bytes in and out per interface; virtual ones are not the machine', () => {
		const dev = `Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo:  500 5 0 0 0 0 0 0  500 5 0 0 0 0 0 0
 wlan0: 123456 100 0 0 0 0 0 0 654321 90 0 0 0 0 0 0`;
		expect(netBytes(dev)).toEqual([
			{ name: 'lo', rx: 500, tx: 500 },
			{ name: 'wlan0', rx: 123456, tx: 654321 }
		]);
		expect(['lo', 'wlan0', 'enp56s0f3u1u4', 'docker0', 'br-2fb3', 'veth571b', 'tailscale0', 'eth0'].filter(realInterface)).toEqual(['wlan0', 'enp56s0f3u1u4', 'eth0']);
	});
	it('temperature: the processor sensor by its name, in °C', () => {
		const s = [
			{ name: 'nvme', temps: [{ label: 'Composite', value: 31850 }] },
			{ name: 'acpitz', temps: [{ label: '', value: 34000 }] },
			{ name: 'k10temp', temps: [{ label: 'Tctl', value: 35500 }] }
		];
		expect(cpuTemp(s)).toBe(35.5);
		expect(cpuTemp(s.slice(0, 2))).toBe(34);
		expect(cpuTemp([])).toBeNull();
	});
});
