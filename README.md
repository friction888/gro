<p align="center"><img src="docs/logo.svg" width="420" alt="gro"></p>

<h3 align="center">Dashboard and bookmark manager in one, with a creative studio inside</h3>

<p align="center">
<a href="https://github.com/friction888/gro/releases"><img src="https://img.shields.io/github/v/release/friction888/gro?label=release" alt="Release"></a>
<a href="https://github.com/friction888/gro/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/friction888/gro/check.yml?label=tests" alt="Tests"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licence-AGPL--3.0-ff33bb" alt="Licence: AGPL 3.0"></a>
<a href="https://github.com/friction888/gro/pkgs/container/gro"><img src="https://img.shields.io/badge/docker-ghcr.io%2Ffriction888%2Fgro-ffbe00" alt="Docker image"></a>
</p>

<p align="center"><b><a href="#-installation">Install</a></b> · <b><a href="#-features">Features</a></b> · <b><a href="#-everything-gro-does">Everything gro does</a></b></p>

![A gro dashboard: bookmarks, weather, calendar, a to-do list, YouTube and News](docs/screenshots/home.webp)

**gro** (Swedish for "grow") is your browser's start page, your bookmarks, your home lab and a little creative studio, all on one grid you arrange yourself.

- **A dashboard and a bookmark manager in one.** Your bookmarks live right on the grid among clocks, calendars, notes and news, with real icons, in folders that open as dashboards of their own. Save any page from the browser with one right-click.
- **A creative studio built in.** Sketch, pixel art and posters in **draw**, animation in **motion**, storyboards and comics in **story**, colour palettes in **palette**, a pinboard for ideas in **board**. No other app to open, and what you make can become a bookmark icon or a tile.
- **Everything is a module**, and it looks the way you want: about 50 kinds, set up with a form, on tiles of any size and shape, in your own colours, fonts and themes. An LED sign, a split-flap board or a neon sign for a greeting, if you like.
- **And so much more:** your home server at a glance, YouTube, Spotify, an AI to ask, a QR code to your phone, files sent over your own network, and modules you write yourself.

It runs on your own computer or home server, in one Docker container, with everything in one file. No account, no cloud, no tracking.

## ✨ Features

- 🔖 **Bookmarks on the dashboard:** real icons, folders that open as dashboards, a browser extension to save any page, and search across everything.
- ✏️ **A creative studio:** draw, motion (animation), story, palette, board and style.
- 🧩 **Everything is a module:** about 50 kinds, each set up with a form, no YAML and no code.
- 🖱️ **Drag, resize and group** on a grid of square tiles; drop a module onto another to make a group or a folder.
- 🗂️ **Several dashboards,** each with its own look, switched in an instant (Alt+1 … Alt+9).
- 🎨 **Themes and palettes:** colours, fonts, corners, a background picture; text always stays readable.
- 🏠 **Your home lab at a glance:** Docker, Pi-hole, Home Assistant, Uptime Kuma, backups and more.
- 💻 **Your own modules** in HTML, CSS and JavaScript or TypeScript, shared as a file.
- 📱 **Desktop, tablet and phone,** touch and keyboard.
- 🔒 **Local-first:** one SQLite file on your own machine, no account, no tracking; snapshots and a backup file.
- 🐳 **One Docker container,** for Intel, AMD and ARM (a Raspberry Pi too).

| | |
|---|---|
| ![A dashboard for work, in the Papaya theme](docs/screenshots/work.webp) | ![The starting dashboard](docs/screenshots/welcome.webp) |
| ![A home lab dashboard, in the Cream theme](docs/screenshots/lab-light.webp) | ![The same home lab dashboard, dark](docs/screenshots/lab-dark.webp) |

> [!WARNING]
> **Run gro on your own computer, your home network or [Tailscale](https://tailscale.com) only. Never open it to the internet.**
>
> gro has no login. Anyone who can reach it can see and change your dashboards, read the addresses and keys in Settings → Connections, send files to your computer with LAN drop, and use gro's server to fetch pages. Don't forward its port on your router, and don't put it behind a public address or proxy.

## 📥 Installation

### What you need

- A computer that is on whenever you want your dashboard: your own, or a small home server (Linux, macOS or Windows).
- [Git](https://git-scm.com/downloads), to get gro and update it.
- [Docker](https://docs.docker.com/get-docker/) (on macOS and Windows: Docker Desktop, set to start when you log in).

### Install, with Docker (recommended)

gro then runs in the background and starts by itself whenever the computer starts. Its port is 4760 (G-R-O on a phone keypad), away from the ports other programs usually take.

1. Get gro and start it, once, in a terminal:

   ```bash
   git clone https://github.com/friction888/gro.git
   cd gro
   mkdir -p data
   docker compose pull
   docker compose up -d
   ```

   `docker compose pull` fetches gro's ready-made image (for Intel/AMD and ARM computers, a Raspberry Pi too). To build it from the code yourself instead: `docker compose up -d --build` (a few minutes). `mkdir -p data` makes the folder your dashboard is kept in before Docker does, so it belongs to you.

2. **Linux only:** gro runs inside the container as an ordinary user with id 1000, the usual id of the first user on a Linux machine. Check yours with `id -u`. If it is not 1000, let gro write its folder, once: `sudo chown 1000:1000 data`.

3. Open **http://localhost:4760**. You see a starting dashboard: right-click anywhere to begin.

Docker restarts gro after every reboot (`restart: unless-stopped` in `docker-compose.yml`).

### First things to do

1. **Make gro your start page and new tab page:** Settings → Browser shows how, for Brave and Chrome.
2. **The browser extension** (right-click any page → gro bookmark, into any folder or board): Settings → Browser → Download extension, unzip it, open `brave://extensions` (or `chrome://extensions`), switch on Developer mode, choose Load unpacked and pick the unzipped folder. It already knows gro's address. Firefox: not yet.
3. **Your own services** (optional): Pi-hole, Docker, Uptime Kuma, Home Assistant, Nextcloud, Ollama and the like go in Settings → Connections; their modules then find them.
   A few modules need a free key or app of your own from another website first (each module's Edit has the steps):
   - **Movies:** an OMDb key ([omdbapi.com](https://www.omdbapi.com/apikey.aspx)) and a TMDB key ([themoviedb.org](https://www.themoviedb.org/settings/api)).
   - **Spotify:** a Client ID from [Spotify for Developers](https://developer.spotify.com/dashboard).
   - **Google Calendar:** a Client ID and secret from [Google Cloud](https://console.cloud.google.com/apis/credentials).
   - **Ask:** an Ollama on your network, or a Gemini, Anthropic or OpenAI key.
   - **GitHub:** a token, for private repositories and a higher limit.

   Spotify and Google send you back to gro after signing in, and only accept an `https://` address or `http://localhost`: on a plain `http://192.168…` address that step is refused. Sign in from the computer gro runs on, or reach gro over https (Tailscale, below).
4. **Keep a backup:** Settings → Snapshots takes automatic snapshots (weekly to start), and Backup file → Export downloads everything as one file. Keep that file on another disk. Step by step: `docs/RESTORE.md`.

### Updating, stopping, moving

- **Update** to a newer gro: Settings → About → **Check for update** says when one is out. First **export a backup file** (Settings → Snapshots → Export), then, in the gro folder, `docker compose pull` and `docker compose up -d` (built from the code yourself: `git pull` and `docker compose up -d --build`). Your dashboard stays: a newer gro brings older saved dashboards up to date by itself.
- **Going back** to an older gro is not supported once a newer one has saved: its data may be in a shape the older one does not know. Install the older version fresh and import the backup file you exported before updating.
- **Stop** it for good: `docker compose down` (start again with `docker compose up -d`).
- **Another port:** change the first number in `docker-compose.yml`'s `"4760:4760"`, then `docker compose up -d`.
- **Only one network:** Docker opens the port on every network the computer is on, past its firewall. To keep gro to one, write that network's address of this computer in front: `"192.168.1.20:4760:4760"` (your own address), or your Tailscale address.
- **Move** gro to another computer: install it there as above, then copy the old `data` folder over before starting it (or import a backup file in Settings → Snapshots).

Your dashboard lives in `data/gro.db` (SQLite) in the gro folder, with LAN drop's files in `data/drops/`. Back that folder up and you have everything.

### Without Docker

Needs [Node](https://nodejs.org) 24 or newer and pnpm: `corepack enable` turns it on (Node from some package managers leaves corepack out: install it with `npm install -g corepack`), and it picks the pnpm version gro names in `package.json`. In the gro folder:

```bash
pnpm install
pnpm build
pnpm start
```

gro is then at http://localhost:4760 until you close the terminal (`pnpm start` lets uploads be up to 210 MB, for LAN drop's files and backup files); to keep it running, start it the way your system runs services (systemd on Linux, for example).

### If something is wrong

- **The page does not load:** `docker compose ps` says whether gro is running; `docker compose logs gro` shows why it stopped.
- **Changes are not kept after a reload (Linux):** gro cannot write its `data` folder; `docker compose logs gro` then says "gro cannot write". See step 2 above.
- **Port 4760 is taken:** use another port (above).

### Notes

- Other computers and phones on your home network reach gro at `http://<this computer's address>:4760`. Your phone needs that for LAN drop.
- The compose file mounts parts of the computer read-only under `/host` (`/proc`, `/sys` and `/etc/hostname`, not the whole disk), so the System, Disk and Network monitors show the computer's numbers, not the container's. The Disk Monitor shows the main disk; for another one, add a line like `- /mnt/data:/host/mnt/data:ro` (the commented example in `docker-compose.yml`). If Docker refuses these mounts (macOS, Windows), remove the `/host` lines and `HOST_ROOT`; the monitors then show the container's own numbers.
- gro answers only to home-network names: addresses, `localhost`, one-word names like `server`, and names ending `.local`, `.lan`, `.home.arpa` or `.ts.net` (Tailscale). That stops a web page from reaching gro through a name of its own. Reaching gro by a name of yours (say behind a proxy), add it to the compose file's `environment`: `- GRO_HOSTS=gro.example.com` (several separated by commas).
- To install gro as an app and use it offline, it has to be reached over https (for example through Tailscale's https); over plain http it works as a normal page.
- **Away from home:** don't open a port. Install [Tailscale](https://tailscale.com) on the computer gro runs on and on your phone, and open `http://<the computer's Tailscale name>:4760`. With Tailscale's https switched on (`tailscale serve --bg 4760`, then `https://<name>.<tailnet>.ts.net`), gro also installs as an app and Spotify's and Google's sign-ins work.
- **What gro sends out:** nothing on its own. A module you put on your board reads its own source, through gro's server: Weather from Open-Meteo, News from Google News and the sites you pick, YouTube's pages, Wikipedia and Wiktionary, Inspiration from Wikimedia Commons, the public IP from ipwho.is, Packages' links to the carriers and 17TRACK, Converter's rates from Frankfurter, Words from Datamuse and MyMemory, Text's jokes and quotes from their free services, Google fonts, and the sites of your bookmarks for their icons. The services you add in Connections are asked only by their modules. Check for update (Settings → About) asks GitHub for gro's latest release, only when you press it.
- **Known limits:** one person, no login (above); no live sync between devices (each open page saves to the server, the last save wins); everything in one SQLite file (`data/gro.db`), which is also what a backup copies.

### For development

Needs Node (see `.nvmrc`) and pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:5173, stops when you close the terminal
```

Other commands: `pnpm test` (unit), `pnpm test:e2e` (browser), `pnpm check` (types), `pnpm build` then `pnpm start` (production, http://localhost:4760). `pnpm dev` and Docker use the same `data/gro.db`: run one at a time. `pnpm dev` is for this computer only: it turns off SvelteKit's check against other sites' requests. `DATABASE_PATH` moves the database. Never set `GRO_TEST`: it is for the tests and lets a request wipe the dashboard.

## 📋 Everything gro does

**The grid**

- **Grid:** 24 columns on desktop (12 tablet, 6 phone), square cells, half-cell snapping, free placement, unlimited rows.
- **Groups and folders:** merge, nest (two levels), drag out, rearrange inside. A group has its own name, background and corners (*Edit group*).
- **Several dashboards:** each with its own look, background picture and snapshots. Switch with a Dashboards tile, the empty-area menu or Alt+1 … Alt+9, instantly, with a switch animation of your choice (Grow, Slide, Fade, Tiles pop in, None).
- **Undo:** Ctrl+Z undoes a change to the board (move, delete, group, edit), Ctrl+Shift+Z or Ctrl+Y redoes it.
- **Touch and keyboard:** hold to pick a module up, hold an empty spot and draw to make a new one, Resize in a finger's module menu; on phones the layout follows the desktop's. Arrows move, Shift + arrows resize, the menu key opens the menu, and an Icon / Logo / Pic can have its own Alt + letter shortcut.
- **Screen sizes:** phone, tablet, desktop and ultrawide (32 columns from 2400 px), each with its own layout once you change it there.

**Modules** (in New module: a search, and six categories; each set up with a form, no code needed, and each starts at a size that suits it)

- **Basics:** Text (plain, or as an LED sign, split-flap board, neon sign or typewriter; still or scrolling; time, weather, jokes and quotes fill in by themselves), Bookmark, Folder, Note (or a checklist), Icon / Logo / Pic (a photo, an icon, gro's logo or your own; a link, or a window on a click), Search, Dashboards, Settings, Theme switch.
- **Today:** Clock, Calendar (the month with week numbers, your own events and calendar links), Timer (typed on the tile, one soft chime at the end; or the days to a date), Time past, Weather, Subscriptions (monthly total, next charges), Packages (tracking links for carriers worldwide).
- **Creative:** draw (one tool for Sketch by hand with brushes and pen pressure, Pixel art, Shapes from dot to dot, Print (a photo as halftone, dither, duotone or riso, cropped and turned) and Poster (text, shapes and pictures as PNG or PDF); any drawing saved as a bookmark icon with Icon; PICO-8's 16 colours), motion (animation: text, shapes, photos and what draw made, moved with keyframes; video, GIF, animated SVG or Lottie), story (plan a story as a Movie storyboard: frames sketched or from photos, with shots, moves and notes; a Comic: pages of panels with speech, thought and caption bubbles; or a Plot: acts or chapters of scene cards; each a PDF), palette (generate with locks and filters, colours from a photo, WCAG contrast, export, Set in gro), style (ratios, type scale, font pairing, CSS for shadows, easing and animation), board (a large board for links, text, post-its, pictures, strings, arrows and a pen; several boards as tabs).
- **Home Lab:** Backups (each backup job checks in when done, Borg, restic or anything: OK, failed or late), Speed test (from Speedtest Tracker: now, and the last day, week or month as a chart), GitHub (your repos' pull requests, issues and builds, your notifications and the activity on them), System, Disk and Network Monitor (the machine gro runs on, as Circles, Bars or Rings; Network can show your public IP between download and upload), Docker, Pi-hole, Uptime Kuma, Home Assistant (readings, lights and switches), Nextcloud, Jellyfin (what plays now, the latest added), Immich (your photos), Downloads (qBittorrent, Transmission or SABnzbd: speed, time left, pause and resume), Ports (container ports with Close and Start, this machine's ports).
- **Tools & fun:** Ask, Converter (currencies at the ECB's daily rates, units, %), Words (translate, dictionary, synonyms, rhymes, word facts, encyclopedia: the ones you pick), Special Characters, QR handoff, LAN drop (text and files to and from a phone, by QR code), Passwords (a passphrase of random words or a password, made on your machine), Dice.
- **Media:** News, YouTube, Spotify, Movies, Wikipedia.

A few in more detail:

- **News:** kinds of news to tick (News, Good news, Sports, Tech, Business, Science…), each from the countries you pick, mixed with your own topics. A topic counts only when its whole phrase is in the headline, or one of its other names; words to leave out skip a headline. Everything new, or today's or the week's biggest. Articles open in a clean reader window inside gro.
- **YouTube:** your channels (by name, @handle or link), their newest long videos as cards with their lengths (no Shorts); play in a gro window (Space pauses) or small in the corner while you keep using the dashboard.
- **One cell:** Weather, System and Disk Monitor, Time past and Calendar show one number at 1 × 1 and grow out to the whole module when clicked; Spotify shows the cover with play/pause; Theme switch and Dice are one tap each.
- **Spotify:** what plays on any of your devices, with play/pause, skip and volume (Spotify Premium), and your last 10 playlists to play again. Needs a free app of your own at Spotify for Developers (the steps are in its Edit).
- **Movies:** search, ratings (IMDb, Rotten Tomatoes, Metacritic), cast and where to watch in your country; random new movies and series on every load. Needs free OMDb and TMDB keys (the steps are in its Edit).
- **Wikipedia:** search, the opening section on the tile, random articles as cards.
- **Ask:** quick questions to an AI, the answer streamed onto the tile, follow-ups until New. Answers from Ollama (on your own computer, free and private), Gemini (free tier), Claude or ChatGPT (your own API key, paid per question; a normal subscription does not cover it). Picked in Edit, with the model; keys stay on gro's server.
- **Your own modules:** New module → My modules → Make module opens Advanced (HTML, CSS and JavaScript or TypeScript). Saved ones are placed from My modules as often as you like; share one as a `.gro-module` file (Import module), and one from someone else runs sealed off. Your code runs behind a style wall, with its errors shown in the module. `?safe` at the end of the address switches Advanced modules off if one misbehaves. How to write one: `docs/MAKING-A-MODULE.md`.
- **Words:** pick any of Translate, Dictionary, Synonyms, Rhymes, Word facts and Encyclopedia, in 20 languages (rhymes in English); as tabs or all at once.

**Look and setup**

- **Settings:** eight palettes or your own colours, ten bundled fonts, text size, accent, blur, Gooey, grid dots, a background picture; for tiles: corners, depth, gap, inner space, border, see-through, and what happens on hover. Every other colour is worked out so text stays readable. Settings take effect at once.
- **Themes:** save the whole look (colours, font, tiles, spacing, background picture) under a name and use it on any dashboard.
- **Per module (Modules):** its type, Name and Show, its own settings, background colour, tile shape (square or circle) and corners, its own inner space, lock, hide on phone. Changes wait for Save. In New module, a click opens a kind's settings and a double click places it at once.
- **Colour picker:** gro's own everywhere: square, hue slider, hex, palette and recent colours.
- **Bookmark icons:** the site's own (brand logos from Simple Icons, else the site's icon), an icon from Lucide, Phosphor, brand logos or app icons, or your own picture. Status dots on hover if you want them.
- **Search:** your bookmarks first, then your modules, then the web (Brave, DuckDuckGo, Google or Startpage).
- **Browser extension:** right-click any page → *gro bookmark* → a dashboard and folder. Download it from Settings.
- **Start page and app:** Settings → Browser shows how to make gro Brave's new-tab page; gro can also be installed as an app (own window, works offline) over https or on localhost.

**Data and safety**

- **Outside data:** modules ask gro's server to fetch for them (https only, no local addresses, cached).
- **Connections (Settings):** your own services (Pi-hole, Docker, Home Assistant, Nextcloud, Uptime Kuma, Jellyfin, Immich, Sonarr, Radarr, qBittorrent, Transmission, SABnzbd) and internet keys (OMDb, TMDB, AI services). Keys stay on gro's server; your services may be on the home network or Tailscale.
- **Snapshots:** save a dashboard, restore, rename, delete; automatic ones (off, daily, weekly or monthly, the last 7 kept); the newest five shown, Load more for the rest.
- **Backup file:** export everything (every dashboard, snapshots, pictures, themes, connections) as one file to keep elsewhere, and import it into any gro.
- **Pictures** are kept apart from the dashboard, so a board full of them does not slow gro down.

## Using it

- **Right-click an empty area** (also inside a folder): *New module* (any type, or a folder), *Settings*, or another dashboard.
- **Right-click a module:** *Edit* opens it in **Modules**, where everything about it is set; *Edit group* and *Ungroup* for a module in a group; *Duplicate*; *Move to…* and *Duplicate to…* another dashboard (in a group also *Move group to…* and *Duplicate group to…*, the whole group in its shape); *Delete*. A folder's Edit sets its name and what its closed tile shows.
- **Paint a rectangle** on an empty area and choose *New module* to pick the size yourself.
- **Click a folder** to open it. Folders, Modules and Settings all open in the same kind of window, grown out of where you clicked; Esc or a click outside closes it.

## Stack

TypeScript, Svelte 5 (runes), SvelteKit with adapter-node (SSR off), SQLite via better-sqlite3, Zod, Vitest, Playwright.

## Docs

- `docs/SPEC.md`: the foundation, kept in sync with what is built.
- `docs/DESIGN.md`: the visual language.
- `docs/DECISIONS.md`: what was decided and why.
- `ROADMAP.md`: what may come next.
- `CONTRIBUTING.md`: issues, pull requests and sharing your own modules.
- `SECURITY.md`: reporting a security problem privately.
- `docs/RESTORE.md`: backing up and restoring, step by step.
- `docs/MAKING-A-MODULE.md`: writing your own module (HTML, CSS, JavaScript or TypeScript), keeping it in My modules, sharing it as a file.

## Licence

gro is free and open source under the [GNU AGPL 3.0](LICENSE): use it, change it and share it, at home or at work. If you build on it, even as a service people use over a network, you share your whole code under the same licence.

Want to use gro in a product without sharing your code? A **commercial licence** is available: get in touch through [github.com/friction888](https://github.com/friction888).

The name gro and its logo are not covered by the licence: please do not use them for your own version.

## Credits

gro stands on free work by others. Thank you.

**Icons**

- [Lucide](https://lucide.dev): line icons, ISC licence. Also gro's own button icons.
- [Phosphor](https://phosphoricons.com): icons in six styles, MIT licence.
- [Simple Icons](https://simpleicons.org): brand logos, CC0. Each logo remains the trademark of its owner; gro shows it only to mark a link to that owner's site.
- [Dashboard Icons](https://dashboardicons.com) by homarr-labs: app icons, Apache 2.0. Not shipped with gro: only their names are, and a picture is fetched when it is picked. The logos remain the trademarks of their owners.

**Fonts** (all SIL Open Font Licence, bundled through [Fontsource](https://fontsource.org))

[JetBrains Mono](https://www.jetbrains.com/lp/mono/), [Inter](https://rsms.me/inter/), [Geist and Geist Mono](https://vercel.com/font), [DM Sans](https://fonts.google.com/specimen/DM+Sans), [Manrope](https://fonts.google.com/specimen/Manrope), [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), [IBM Plex Mono](https://www.ibm.com/plex/), [Fira Code](https://github.com/tonsky/FiraCode), [Space Mono](https://fonts.google.com/specimen/Space+Mono).

**Weather**: [Open-Meteo](https://open-meteo.com) (CC BY 4.0).

**Inspiration**: [Are.na](https://www.are.na) channels (the pictures belong to those who made them), and Wikimedia Commons' Picture of the Day.



**Packages**: each carrier's own tracking page, and [17TRACK](https://www.17track.net) for the rest.

**Network Monitor's Public IP**: [ipwho.is](https://ipwho.is), free, no key.

**News**: topics are searched on [Google News](https://news.google.com)'s RSS feeds; the headlines link to their own sites. Articles are read with Mozilla's [Readability](https://github.com/mozilla/readability) (Apache 2.0) on [linkedom](https://github.com/WebReflection/linkedom) (ISC).

**YouTube**: channels and videos are read from YouTube's own public pages and feeds (no API key), and play in YouTube's privacy-enhanced player (youtube-nocookie.com). YouTube is a trademark of Google LLC; gro is not endorsed by it.

**Google Calendar**: [Google's Calendar API](https://developers.google.com/calendar), with your own Google app and sign-in. Google Calendar is a trademark of Google LLC.

**Movies**: [TMDB](https://www.themoviedb.org) (where to watch from [JustWatch](https://www.justwatch.com)) and [OMDb](https://www.omdbapi.com), with your own free keys. This product uses the TMDB API but is not endorsed or certified by TMDB.

**Spotify**: [Spotify's Web API](https://developer.spotify.com/documentation/web-api), with your own app and login; covers and names are Spotify's. Spotify is a trademark of Spotify AB.

**Wikipedia**: [Wikipedia](https://www.wikipedia.org)'s own API; articles CC BY-SA 4.0.

**Words**: [Wiktionary](https://en.wiktionary.org) (CC BY-SA 4.0) for definitions and word facts, [Datamuse](https://www.datamuse.com/api/) for English synonyms and rhymes, [MyMemory](https://mymemory.translated.net) for translation (free, about 5000 characters a day), and Wikipedia for the encyclopedia part.

**Releases**: the newest version of each app you use, from GitHub's API.

**Ask**: [Ollama](https://ollama.com), and with your own keys the APIs of [Gemini](https://ai.google.dev) (Google), [Claude](https://docs.anthropic.com) (Anthropic) and [ChatGPT](https://platform.openai.com) (OpenAI). Their names are their owners' trademarks; gro is not endorsed by them.


**Converter**: exchange rates from the European Central Bank through [Frankfurter](https://frankfurter.dev).

**Text's jokes and quotes**: [icanhazdadjoke](https://icanhazdadjoke.com), [ZenQuotes](https://zenquotes.io), [Useless Facts](https://uselessfacts.jsph.pl) and [Advice Slip](https://api.adviceslip.com).

**QR codes**: [uqr](https://github.com/unjs/uqr) (MIT).

**Fonts in style and Text**: [Google Fonts](https://fonts.google.com), fetched through gro when picked (a Text's Neon sign is Tilt Neon, its Typewriter Special Elite).

**Calendars**: [ical.js](https://github.com/kewisch/ical.js) by Mozilla (MPL 2.0), reads calendar links on gro's server.

The full licence texts come with each package, in `node_modules`.
