# Backing up and restoring gro

Everything gro knows lives in one SQLite file: `data/gro.db`, in the gro folder next to `docker-compose.yml`. Two
ways to keep it safe, and four ways back, from the smallest mistake to a dead computer.

## Keep a copy: the export file (do this)

1. Right-click an empty area → **Settings** → **Snapshots** card → **Backup file** → **Export**.
2. The browser downloads `gro-YYYY-MM-DD.json`. It holds every dashboard, every snapshot, the background pictures, your
   other pictures (board, Picture modules, bookmark icons, Lottie files opened in motion), your saved themes (with their pictures) and which built-in palettes you deleted, **board's boards** (one set for every board tile), **My modules** (your own modules and any taken in from a file), and your Connections **with their keys** (Pi-hole password and the like), so keep it somewhere private: never in a public repository or a shared folder.
3. Move it off this computer: an external drive or your own cloud.

Do it after a big change, and about once a week. Snapshots alone are not a backup: they live inside `gro.db`,
so a broken disk takes them with it.

Not in the file either: LAN drop's drops (they are
for passing things over and go after a day anyway), News's weekly list of biggest stories (it builds up again), and
YouTube's remembered channel list (each YouTube tile keeps its own channels, and those are in the file), and the
Spotify login (the Client ID is in the file, with the connections: press Log in to Spotify on the tile again), and
the Google Calendar sign-in (the Client ID and secret are in the file: press Sign in with Google in the Calendar's Edit again).

Not in the file, and not needed: bookmark icons fetched from websites (gro fetches them again).

## 1. Undo a change you just made

- **Ctrl+Z** undoes the last change to the board (move, delete, group, an edit saved in Modules). **Ctrl+Shift+Z**
  redoes it. Works for the last 50 steps, until the page is reloaded.
- Settings (colours, fonts) are not part of undo: set them back by hand, or restore a snapshot.

## 2. Go back to an earlier state: a snapshot

1. **Settings** → **Snapshots**. Automatic ones are named "Automatic, 1 October 2026"; the newest 7 are kept.
2. Click the one you want and confirm.
3. gro first saves what you have now as a snapshot called "Before restoring …", so this can be undone the
   same way.

## 3. Restore from an export file (same computer, a new one, or the server)

1. Start gro (`docker compose up -d` in the gro folder). An empty or new gro is fine.
2. **Settings** → **Snapshots** → **Backup file** → **Import**, pick the `gro-….json` file, confirm. If the file has
   modules with code of their own (Advanced, My modules), gro asks **Is this your own file?**: for your own export
   choose **Yes, my own**, so they run as before. **Cancel** runs that code sealed off (meant for a file from
   someone else).
3. The dashboard, snapshots, background picture, the other pictures, board's boards and connections come back (a file from before 2026-10-23 has board's boards inside its board tiles: they stay as gro has them now). What was there before is saved
   first as a snapshot called "Before importing a file". Snapshots already there are kept.
4. If gro now has a different address (for example it moved to another computer): **Settings** → **Browser** →
   **Download extension**, and load it again (`brave://extensions` or `chrome://extensions`), because the
   extension holds gro's address. Change the browser's home page too, for the new-tab page.
5. A Backups tile: its check-in key is not in the file, so a new gro has a new one. Open the tile's **Edit**,
   copy the lines again and put them in your backup scripts (old check-ins are not in the file either).

A file that is not a gro export is refused and nothing changes.

## 4. Copy or restore the whole database file

For moving everything at once, including fetched icons. **Stop gro first**: while it runs, recent changes sit
in two side files (`gro.db-wal`, `gro.db-shm`) and a copy of `gro.db` alone can miss them.

**Make a copy** (in a terminal, in the gro folder):

1. Stop gro: `docker compose stop` (without Docker: Ctrl+C in the terminal running it).
2. Copy all three files:

   ```bash
   mkdir -p ~/gro-backup && cp data/gro.db* ~/gro-backup/ && ls ~/gro-backup
   ```

3. Start gro again.

**Put a copy back.** ⚠ This **replaces** the dashboard gro has now (export a file first if it matters):

1. Stop gro, as above.
2. Copy the three files back over the ones in `data/`:

   ```bash
   cp ~/gro-backup/gro.db* data/
   ```

3. Start gro again.

On Linux with Docker, `data/` must belong to user 1000 (gro runs as that user in Docker). If gro cannot save after a
copy (`docker compose logs gro` says "gro cannot write"): `sudo chown -R 1000:1000 data` in the gro folder.

## When something looks wrong

- **A red "Not saved" notice:** gro's server could not take the change; your last change is only on the page. Start gro
  again and the page saves.
- **The page freezes after editing a module's code (Advanced):** open gro with `?safe` at the end of the
  address (`http://localhost:4760/?safe`). Advanced modules are switched off, so you can fix or delete it.
- **"Could not load the dashboard":** gro never overwrites stored data it cannot read. Restore a snapshot (2)
  or an export file (3).
