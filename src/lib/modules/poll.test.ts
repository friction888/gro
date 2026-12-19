import { afterEach, describe, expect, it, vi } from 'vitest';
import { poll } from './poll';

describe('poll', () => {
	afterEach(() => vi.useRealTimers());
	it('reads now and on the timer while shown, not while hidden, and at once when shown again after a while', () => {
		vi.useFakeTimers();
		const doc = Object.assign(new EventTarget(), { hidden: false });
		vi.stubGlobal('document', doc);
		const load = vi.fn();
		const stop = poll(load, 1000);
		expect(load).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(1000);
		expect(load).toHaveBeenCalledTimes(2);
		doc.hidden = true;
		vi.advanceTimersByTime(3000);
		expect(load).toHaveBeenCalledTimes(2); // hidden: nothing read
		doc.hidden = false;
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(load).toHaveBeenCalledTimes(3); // shown again, last read long ago
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(load).toHaveBeenCalledTimes(3); // just read: not again
		stop();
		vi.advanceTimersByTime(5000);
		expect(load).toHaveBeenCalledTimes(3);
		vi.unstubAllGlobals();
	});
});
