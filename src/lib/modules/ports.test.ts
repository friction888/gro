import { describe, expect, it } from 'vitest';
import { clashes, guess, portAnswer } from './ports';

describe('Ports', () => {
	it('says whether a port is free and who uses or wants it', () => {
		const used = [{ port: 80, by: 'nextcloud' }, { port: 8081, by: 'scrutiny' }, { port: 8081, by: 'old-app', stopped: true }, { port: 9000, by: 'paused', stopped: true }];
		expect(portAnswer(80, used)).toEqual({ free: false, running: ['nextcloud'], waiting: [] });
		expect(portAnswer(9000, used)).toEqual({ free: true, running: [], waiting: ['paused'] });
		expect(portAnswer(1234, used).free).toBe(true);
		expect(clashes(used)).toEqual([8081]);
		expect([guess(11434), guess(4242)]).toEqual(['Ollama', '']);
	});
});
