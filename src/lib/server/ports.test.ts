import { describe, expect, it } from 'vitest';
import { address, hostPorts, listening } from './ports';

const TCP = `  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 0100007F:0CEA 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 41001 1 0000000000000000 100 0 0 10 0
   1: 00000000:0016 00000000:0000 0A 00000000:00000000 00:00000000 00000000     0        0 41002 1 0000000000000000 100 0 0 10 0
   2: 4142A8C0:B5A2 0D42A8C0:01BB 01 00000000:00000000 02:000A7E3B 00000000  1000        0 41003 2 0000000000000000 20 4 30 10 -1`;
const TCP6 = `  sl  local_address                         remote_address                        st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 00000000000000000000000000000000:1F90 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 42001 1 0000000000000000 100 0 0 10 0
   1: 00000000000000000000000001000000:0277 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000     0        0 42002 1 0000000000000000 100 0 0 10 0`;

describe('ports on this machine', () => {
	it('reads addresses as Linux writes them', () => {
		expect(address('0100007F')).toBe('127.0.0.1');
		expect(address('4142A8C0')).toBe('192.168.66.65');
		expect(address('00000000000000000000000000000000')).toBe('::');
		expect(address('00000000000000000000000001000000')).toBe('::1');
	});

	it('keeps only listening sockets', () => {
		expect(listening(TCP)).toEqual([
			{ port: 3306, ip: '127.0.0.1', inode: '41001' },
			{ port: 22, ip: '0.0.0.0', inode: '41002' }
		]);
		expect(listening(TCP6).map((s) => [s.port, s.ip])).toEqual([[8080, '::'], [631, '::1']]);
	});

	it('lists this machine’s real ports without throwing', () => {
		const list = hostPorts();
		expect(Array.isArray(list)).toBe(true);
		for (const p of list) expect(p.port).toBeGreaterThan(0);
	});
});
