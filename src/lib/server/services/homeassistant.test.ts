import { describe, expect, it } from 'vitest';
import { canSwitch, readStates } from './homeassistant';

describe('Home Assistant', () => {
	it('reads things by name, with units, and knows which can be switched', () => {
		const list = readStates([
			{ entity_id: 'sensor.office_temp', state: '21.4', attributes: { friendly_name: 'Office temperature', unit_of_measurement: '°C' } },
			{ entity_id: 'light.desk', state: 'on', attributes: { friendly_name: 'Desk lamp' } },
			{ entity_id: 'switch.coffee_plug', state: 'off', attributes: {} },
			{ nope: true }
		]);
		expect(list.map((e) => [e.name, e.state, e.unit, e.switchable])).toEqual([
			['Desk lamp', 'on', '', true],
			['Office temperature', '21.4', '°C', false],
			['switch.coffee_plug', 'off', '', true]
		]);
		expect(() => readStates({ message: 'x' })).toThrow();
	});

	it('switches only lights and switches', () => {
		expect(canSwitch('light.desk')).toBe(true);
		expect(canSwitch('switch.coffee_plug')).toBe(true);
		expect(canSwitch('lock.front_door')).toBe(false);
		expect(canSwitch('script.alarm_off')).toBe(false);
		expect(canSwitch('light.desk/../x')).toBe(false);
	});
});
