// The kinds of service a connection can be (Settings → Connections), shared by the page and gro's server:
// each kind's name, and what its key is called in that service's own settings.
// `address`: an example address for the form. `fixed`: an internet service with one address, filled in for the owner.
export const KINDS = {
	pihole: { name: 'Pi-hole', secret: 'App password or API token (blank if none)', address: 'http://192.168.1.2/admin' },
	docker: { name: 'Docker', secret: 'Not needed for a read-only proxy: leave blank', address: 'http://192.168.1.2:2375' },
	homeassistant: { name: 'Home Assistant', secret: 'Long-lived access token (your profile → Security)', address: 'http://192.168.1.2:8123' },
	nextcloud: { name: 'Nextcloud', secret: 'Your username, a colon, then an app password (Personal settings → Security)', address: 'https://cloud.example.com' },
	sonarr: { name: 'Sonarr', secret: 'API key (Sonarr → Settings → General → API Key)', address: 'http://192.168.1.2:8989' },
	radarr: { name: 'Radarr', secret: 'API key (Radarr → Settings → General → API Key)', address: 'http://192.168.1.2:7878' },
	immich: { name: 'Immich', secret: 'API key (Immich → Account Settings → API Keys → New API Key)', address: 'http://192.168.1.2:2283' },
	speedtest: { name: 'Speedtest Tracker', secret: 'API token (Speedtest Tracker → /admin/api-tokens, with Read Results)', address: 'http://192.168.1.2:8080' },
	jellyfin: { name: 'Jellyfin', secret: 'API key (Jellyfin → Dashboard → API Keys → +)', address: 'http://192.168.1.2:8096' },
	qbittorrent: { name: 'qBittorrent', secret: 'Web UI username, a colon, then password (blank if it lets this address in without)', address: 'http://192.168.1.2:8080' },
	transmission: { name: 'Transmission', secret: 'Username, a colon, then password (blank if none)', address: 'http://192.168.1.2:9091' },
	sabnzbd: { name: 'SABnzbd', secret: 'API key (SABnzbd → Config → General → API Key)', address: 'http://192.168.1.2:8080' },
	uptimekuma: { name: 'Uptime Kuma', secret: 'Not needed for a status page: leave blank', address: 'http://192.168.1.2:3001/status/home' },
	omdb: { name: 'OMDb', secret: 'Your free API key (omdbapi.com → API Key)', address: 'https://www.omdbapi.com', fixed: true },
	tmdb: { name: 'TMDB', secret: 'API key or API Read Access Token (themoviedb.org → Settings → API)', address: 'https://api.themoviedb.org', fixed: true },
	google: { name: 'Google Calendar', secret: 'Client ID, a space, then Client secret (console.cloud.google.com → Clients → your Desktop app)', address: 'https://www.googleapis.com', fixed: true },
	github: { name: 'GitHub', secret: 'A personal access token (GitHub → Settings → Developer settings → Tokens (classic), with repo and notifications)', address: 'https://api.github.com', fixed: true },
	spotify: { name: 'Spotify', secret: 'Client ID of your app (developer.spotify.com → Dashboard → your app)', address: 'https://api.spotify.com', fixed: true },
	// Ask's AIs (owner, 2026-10-18): Ollama at the owner's own address; the others' keys are paid per question
	// (Gemini has a free tier), not a normal subscription.
	ollama: { name: 'Ollama', secret: 'Not needed: leave blank', address: 'http://localhost:11434' },
	gemini: { name: 'Gemini', secret: 'API key (aistudio.google.com → Get API key)', address: 'https://generativelanguage.googleapis.com', fixed: true },
	anthropic: { name: 'Claude', secret: 'API key (console.anthropic.com → API Keys)', address: 'https://api.anthropic.com', fixed: true },
	openai: { name: 'ChatGPT', secret: 'API key (platform.openai.com → API keys)', address: 'https://api.openai.com', fixed: true }
} as const;
/** An internet service's own address, or '' for the owner's services (any address). */
export const fixedAddress = (k: Kind): string => ('fixed' in KINDS[k] ? KINDS[k].address : '');
export type Kind = keyof typeof KINDS;
/** A connection as the page sees it: never its key, only whether one is set. */
export type ConnectionInfo = { id: string; kind: Kind; name: string; url: string; hasSecret: boolean };
