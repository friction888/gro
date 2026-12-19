// A .zip file from a few small files, stored as they are (no compression): enough for the browser extension
// download, without a zip library. Pure TypeScript on Node's own crc32.
import { crc32 } from 'node:zlib';

/** `files`: name inside the zip → contents. */
export function zip(files: Record<string, string | Buffer>): Buffer {
	const local: Buffer[] = [];
	const central: Buffer[] = [];
	let offset = 0;
	for (const [name, contents] of Object.entries(files)) {
		const data = Buffer.isBuffer(contents) ? contents : Buffer.from(contents);
		const fileName = Buffer.from(name);
		const crc = crc32(data);
		// Local header: signature, version 2.0, flags 0 (UTF-8 names set below), method 0 (stored), time/date 0.
		const head = Buffer.alloc(30);
		head.writeUInt32LE(0x04034b50, 0);
		head.writeUInt16LE(20, 4);
		head.writeUInt16LE(0x0800, 6);
		head.writeUInt32LE(crc, 14);
		head.writeUInt32LE(data.length, 18);
		head.writeUInt32LE(data.length, 22);
		head.writeUInt16LE(fileName.length, 26);
		local.push(head, fileName, data);
		const dir = Buffer.alloc(46);
		dir.writeUInt32LE(0x02014b50, 0);
		dir.writeUInt16LE(20, 4);
		dir.writeUInt16LE(20, 6);
		dir.writeUInt16LE(0x0800, 8);
		dir.writeUInt32LE(crc, 16);
		dir.writeUInt32LE(data.length, 20);
		dir.writeUInt32LE(data.length, 24);
		dir.writeUInt16LE(fileName.length, 28);
		dir.writeUInt32LE(offset, 42);
		central.push(dir, fileName);
		offset += head.length + fileName.length + data.length;
	}
	const size = central.reduce((n, b) => n + b.length, 0);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	const count = Object.keys(files).length;
	end.writeUInt16LE(count, 8);
	end.writeUInt16LE(count, 10);
	end.writeUInt32LE(size, 12);
	end.writeUInt32LE(offset, 16);
	return Buffer.concat([...local, ...central, end]);
}
