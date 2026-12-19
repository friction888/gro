import { json } from '@sveltejs/kit';
import { checkinKey, jobLogs } from '#lib/server/backups.js';

// Backups (owner, 2026-11-02): every job's check-ins and gro's check-in key, for the tile and its Edit. GET /api/backups
// (Only gro's own page can read this answer: another site's page gets nothing back.)
export const GET = () => json({ key: checkinKey(), jobs: jobLogs() });
