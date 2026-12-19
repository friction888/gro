import { json } from '@sveltejs/kit';
import { systemStats } from '#lib/server/system.js';

// The machine gro runs on, for the System, Disk and Network Monitor modules (src/lib/server/system.ts).
// Only this machine is read, nothing outside it, so the browser tests may use it too (they stub it for
// numbers that do not change).
export const GET = async () => json(await systemStats());
