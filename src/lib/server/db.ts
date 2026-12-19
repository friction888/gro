import Database from 'better-sqlite3';
import { accessSync, constants, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const path = process.env.DATABASE_PATH ?? 'data/gro.db';
mkdirSync(dirname(path), { recursive: true });

// A data folder gro cannot write (Linux, a user id other than 1000; release review #18): said loudly at start, in
// `docker compose logs gro`, instead of changes quietly not being kept.
for (const f of path === ':memory:' ? [] : [dirname(path), path].filter(existsSync)) {
	try {
		accessSync(f, constants.W_OK);
	} catch {
		console.error(`gro cannot write ${f}: your dashboard will not be saved. Let gro's user (id 1000 in Docker) own it, e.g. \`sudo chown -R 1000:1000 data\` (README, step 2).`);
	}
}

export const db = new Database(path);
db.pragma('journal_mode = WAL');
