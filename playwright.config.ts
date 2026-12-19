import { defineConfig } from '@playwright/test';

// Port 3000 unless E2E_PORT says otherwise (when something else is using 3000).
const port = Number(process.env.E2E_PORT ?? 3000);

export default defineConfig({
	testDir: 'e2e',
	// One test at a time: they share one server and one database, reset before every test.
	workers: 1,
	// Own database, reset before every test (GRO_TEST enables the reset).
	webServer: { command: 'pnpm build && pnpm start', port, env: { DATABASE_PATH: 'data/e2e.db', GRO_TEST: '1', PORT: String(port) } },
	// Reduced motion: the folder zoom takes no time, so tests measure the folder where it ends up.
	// The offline helper (service worker) would answer requests before the tests' stubs see them.
	use: { baseURL: `http://localhost:${port}`, reducedMotion: 'reduce', serviceWorkers: 'block' }
});
