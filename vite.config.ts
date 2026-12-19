import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit({ preprocess: vitePreprocess(), compilerOptions: { runes: true }, adapter: adapter() })],
	// `pnpm dev` answers the home network and Tailscale too, not only this computer (owner, 2026-10-12), so a phone
	// can open LAN drop's page; on the server, the production build does the same.
	server: { host: true },
	test: { include: ['src/**/*.test.ts'], passWithNoTests: true }
});
