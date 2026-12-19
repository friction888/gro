import { describe, expect, it } from 'vitest';
import { left, readQbit, readSab, readTransmission, sabSeconds, unfinished } from './downloads';

describe('Downloads', () => {
	it('reads qBittorrent: states, speeds, never as no time left, busy ones first', () => {
		const d = readQbit(
			[
				{ hash: 'a', name: 'Done thing', progress: 1, dlspeed: 0, upspeed: 500, eta: 8640000, state: 'stalledUP', size: 10 },
				{ hash: 'b', name: 'Big film', progress: 0.42, dlspeed: 2_000_000, upspeed: 0, eta: 754, state: 'downloading', size: 4e9 },
				{ hash: 'c', name: 'Later', progress: 0.1, dlspeed: 0, upspeed: 0, eta: 8640000, state: 'stoppedDL', size: 1 }
			],
			{ dl_info_speed: 2_000_000, up_info_speed: 500 }
		);
		expect(d.items.map((x) => [x.id, x.state, x.eta])).toEqual([['b', 'downloading', 754], ['c', 'paused', null], ['a', 'seeding', null]]);
		expect([d.down, d.up, d.paused]).toEqual([2_000_000, 500, false]);
		expect(d.items.filter(unfinished).map((x) => x.id)).toEqual(['b', 'c']);
		expect(readQbit([{ hash: 'c', progress: 0.1, state: 'pausedDL' }, { hash: 'a', progress: 1, state: 'pausedUP' }], {}).paused).toBe(true); // everything unfinished is paused
	});
	it('reads Transmission: stopped and finished is done, downloading from nobody is stalled', () => {
		const d = readTransmission({ arguments: { torrents: [
			{ hashString: 'x', name: 'One', percentDone: 0.5, rateDownload: 1000, status: 4, eta: 60, peersSendingToUs: 2 },
			{ hashString: 'y', name: 'Two', percentDone: 0.2, rateDownload: 0, status: 4, eta: -1, peersSendingToUs: 0 },
			{ hashString: 'z', name: 'Three', percentDone: 1, status: 0, eta: -1 },
			{ hashString: 'w', name: 'Four', percentDone: 0.3, status: 0, error: 3 }
		] } });
		expect(d.items.map((x) => [x.id, x.state, x.eta])).toEqual([['x', 'downloading', 60], ['y', 'stalled', null], ['w', 'error', null], ['z', 'done', null]]);
		expect(d.down).toBe(1000);
	});
	it('reads SABnzbd: the queue speed goes to the one downloading, its times in seconds', () => {
		const d = readSab({ queue: { status: 'Downloading', paused: false, kbpersec: '1000', slots: [
			{ nzo_id: 'n1', filename: 'Show S01', percentage: '45', status: 'Downloading', timeleft: '0:12:30', mb: '1000' },
			{ nzo_id: 'n2', filename: 'Show S02', percentage: '0', status: 'Queued', timeleft: '1:00:00:00', mb: '2000' }
		] } });
		expect(d.items.map((x) => [x.id, x.state, x.down, x.eta])).toEqual([['n1', 'downloading', 1_024_000, 750], ['n2', 'queued', 0, 86400]]);
		expect(readSab({ queue: { paused: true, slots: [{ nzo_id: 'n1', status: 'Downloading' }] } }).items[0]!.state).toBe('paused');
		expect(sabSeconds('0:00:00')).toBe(null);
		expect(sabSeconds('nope')).toBe(null);
	});
	it('says time left short', () => {
		expect([left(45), left(720), left(3 * 3600 + 300), left(2 * 86400 + 4 * 3600), left(3600), left(null)]).toEqual(['45 s', '12 min', '3 h 5 min', '2 d 4 h', '1 h', '']);
	});
});
