import { describe, expect, it } from 'vitest';
import { crc32 } from 'node:zlib';
import { zip } from './zip';

// Read back what `zip` wrote: its central directory lists every file with its size and where it starts.
function unzip(z: Buffer): Record<string, string> {
	const end = z.length - 22;
	expect(z.readUInt32LE(end)).toBe(0x06054b50);
	const out: Record<string, string> = {};
	let at = z.readUInt32LE(end + 16);
	for (let i = 0; i < z.readUInt16LE(end + 10); i++) {
		expect(z.readUInt32LE(at)).toBe(0x02014b50);
		const [size, nameLen, offset] = [z.readUInt32LE(at + 20), z.readUInt16LE(at + 28), z.readUInt32LE(at + 42)];
		const name = z.subarray(at + 46, at + 46 + nameLen).toString();
		const start = offset + 30 + z.readUInt16LE(offset + 26);
		const data = z.subarray(start, start + size);
		expect(crc32(data)).toBe(z.readUInt32LE(at + 16));
		out[name] = data.toString();
		at += 46 + nameLen;
	}
	return out;
}

describe('zip', () => {
	it('holds each file whole, under its name, with a matching checksum', () => {
		const files = { 'gro-extension/manifest.json': '{"name":"gro"}', 'gro-extension/popup.js': 'é ✓ 1' };
		expect(unzip(zip(files))).toEqual(files);
	});
});
