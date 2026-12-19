import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** The Modules window, titled with the kind of module in it. */
const MODULES = /^(Text|story|motion|Inspiration|Packages|Checklist|Bookmark|Note|Icon \/ Logo \/ Pic|Clock|Timer|Calendar|Time past|Weather|System Monitor|Disk Monitor|Network Monitor|Pi-hole|Docker|Uptime Kuma|Home Assistant|Nextcloud|Jellyfin|Immich|Downloads|Backups|Speed test|GitHub|Ports|LAN drop|Dashboards|Public IP|News|palette|draw|board|LED Sign|Subscriptions|YouTube|Spotify|Movies|Wikipedia|Ask|Theme switch|Passwords|Dice|QR handoff|Converter|style|Special Characters|Words|Search|Settings|Module|New module)$/;

/** New module's Type list shows one category at a time (2026-10-29): a kind is found by its name in the search. */
async function pickType(scope: Locator, name: string, how: 'click' | 'dblclick' = 'click') {
	await scope.getByLabel('Search kinds').fill(name);
	await scope.getByRole('group', { name: 'Type' }).getByRole('button', { name, exact: true })[how]();
}

test.beforeEach(async ({ request, page }) => {
	// A JSON type: SvelteKit 3 refuses a body-less DELETE from outside gro's page (see src/lib/send.ts).
	await request.delete('/api/dashboard', { headers: { 'content-type': 'application/json' } });
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	await page.locator('.module').first().waitFor();
});

async function unitGrid(page: Page) {
	const grid = (await page.locator('.grid').boundingBox())!;
	return { grid, unit: grid.width / 48 };
}

async function openMenu(page: Page) {
	const { grid, unit } = await unitGrid(page);
	await page.mouse.click(grid.x + 30 * unit, grid.y + 20 * unit, { button: 'right' });
	const menu = page.getByRole('region', { name: 'Dashboard menu' });
	await expect(menu).toBeVisible();
	return menu;
}

/** Right-click an empty area, choose Settings, and return the open Settings window. */
async function openSettings(page: Page) {
	await (await openMenu(page)).getByRole('button', { name: 'Settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Settings' });
	await expect(dialog).toBeVisible();
	return dialog;
}

/** Right-click a module, choose Edit, and return the open Modules dialog. */
/** gro's own "Are you sure?" window (src/lib/Confirm.svelte): choose its action, or Cancel. */
async function answer(page: Page, action: string) {
	await page.locator('dialog[aria-labelledby="confirm-title"]').getByRole('button', { name: action, exact: true }).click();
}

async function editModule(page: Page, selector: string) {
	await page.locator(selector).click({ button: 'right' });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await expect(dialog).toBeVisible();
	return dialog;
}

test('right-click on an empty area opens the menu; Esc closes it; right-click on a module does not', async ({ page }) => {
	const menu = await openMenu(page);
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await page.locator('[data-module="c"]').click({ button: 'right' });
	await expect(menu).toBeHidden();
});

test('Duplicate, just above Delete, puts a copy beside the module', async ({ page, request }) => {
	await page.locator('[data-module="c"]').click({ button: 'right' });
	const menu = page.getByRole('region', { name: 'Module menu' });
	await expect(menu.getByRole('button')).toHaveText(['Edit', 'Duplicate', 'Delete']);
	await menu.getByRole('button', { name: 'Duplicate' }).click();
	await page.waitForTimeout(600); // saved 300 ms after the change
	const d = await (await request.get('/api/dashboard')).json();
	const c = d.modules.find((m: { id: string }) => m.id === 'c');
	const copies = d.modules.filter((m: { id: string; config: unknown }) => m.id !== 'c' && JSON.stringify(m.config) === JSON.stringify(c.config));
	expect(copies).toHaveLength(1);
	await expect(page.locator(`[data-module="${copies[0].id}"]`)).toBeVisible();
});

test('Ctrl+Z brings a deleted module back, saved; Ctrl+Shift+Z deletes it again', async ({ page, request }) => {
	const ids = async () => (await (await request.get('/api/dashboard')).json()).modules.map((m: { id: string }) => m.id);
	await page.locator('[data-module="c"]').click({ button: 'right' });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Delete' }).click();
	const asked = page.locator('dialog[aria-labelledby="confirm-title"]');
	await expect(asked.locator('h2')).toHaveText('Delete this module?');
	await expect(asked.getByRole('button', { name: 'Cancel' })).toBeFocused(); // Enter never deletes by accident
	await answer(page, 'Cancel');
	await expect(asked).toBeHidden();
	await expect(page.locator('[data-module="c"]')).toHaveCount(1);
	await page.locator('[data-module="c"]').click({ button: 'right' });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Delete' }).click();
	await answer(page, 'Delete');
	await expect(page.locator('[data-module="c"]')).toHaveCount(0);
	await page.keyboard.press('Control+z');
	await expect(page.locator('[data-module="c"]')).toBeVisible();
	await page.waitForTimeout(600); // saved 300 ms after the change
	expect(await ids()).toContain('c');
	await page.keyboard.press('Control+Shift+z');
	await expect(page.locator('[data-module="c"]')).toHaveCount(0);
	await page.waitForTimeout(600);
	expect(await ids()).not.toContain('c');
});

test('the menu on an empty area is three choices: New module, Fast Note and Settings', async ({ page }) => {
	const menu = await openMenu(page);
	await expect(menu.getByRole('button')).toHaveText(['New module', 'Fast Note', 'Settings']);
});

test('Gap sets the space between tiles, in folders too', async ({ page }) => {
	const shape = (scope: import('@playwright/test').Locator, id: string) => scope.locator(`[data-shape="${id}"]`).evaluate((p) => p.getBoundingClientRect().width);
	const before = await shape(page.locator('body'), 'a');
	const settings = await openSettings(page);
	await settings.getByLabel('Gap', { exact: true }).fill('15');
	await page.keyboard.press('Escape');
	expect(before - (await shape(page.locator('body'), 'a'))).toBeCloseTo(10, 0); // 5 px more on each side
	await page.locator('[data-module="b"]').click(); // the Work folder
	const folder = page.getByRole('dialog', { name: 'Work' });
	const inside = await folder.locator('[data-shape="w1"]').evaluate((p) => p.getBoundingClientRect());
	const box = await folder.locator('[data-module="w1"]').evaluate((m) => m.getBoundingClientRect());
	expect(box.width - inside.width).toBeCloseTo(15, 0);
});

test('Own palette: one pair or three pairs; Pairs greyed out with one (2026-11-18)', async ({ page, request }) => {
	const settings = await openSettings(page);
	const pairs = settings.getByRole('group', { name: 'Pairs' });
	await expect(pairs.getByRole('button', { name: 'By kind' })).toBeEnabled(); // gro's own palette has three
	await settings.getByRole('button', { name: 'One pair' }).click();
	await expect(pairs.getByRole('button', { name: 'By kind' })).toBeDisabled();
	await expect(settings.locator('.own input[type=color]')).toHaveCount(5);
	await settings.getByRole('button', { name: 'Three pairs' }).click();
	await expect(settings.locator('.own input[type=color]')).toHaveCount(8);
	await pairs.getByRole('button', { name: 'In turns' }).click();
	await page.waitForTimeout(600); // saved 300 ms after the change
	const look = (await (await request.get('/api/dashboard')).json()).settings.look;
	expect(look.custom.slice(0, 4)).toEqual(['#0f1729', '#1a1e40', '#ffe431', '#ffbe00']); // the first pair kept
	expect(look.custom).toHaveLength(8);
	expect(look.pairs).toBe('turns');
	await expect(settings.getByLabel('Saved palettes')).toHaveCount(0); // Themes keeps looks now
});

test('a built-in palette is deleted and brought back; gro\'s own cannot be (2026-11-18)', async ({ page }) => {
	const settings = await openSettings(page);
	const list = settings.getByRole('list', { name: 'Palettes' });
	await expect(list.getByRole('button', { name: 'Delete the palette gro' })).toHaveCount(0);
	await list.getByRole('button', { name: 'Delete the palette Matador' }).click();
	await answer(page, 'Delete');
	await expect(list.getByRole('button', { name: /^Matador/ })).toHaveCount(0);
	await page.reload();
	const again = await openSettings(page);
	await expect(again.getByRole('list', { name: 'Palettes' }).getByRole('button', { name: /^Matador/ })).toHaveCount(0); // kept on gro's server
	await again.getByRole('button', { name: 'Bring back deleted palettes (1)' }).click();
	await expect(again.getByRole('list', { name: 'Palettes' }).getByRole('button', { name: /^Matador/ })).toBeVisible();
});

test('New module can make a folder', async ({ page, request }) => {
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await pickType(dialog, 'Folder');
	await expect(page.getByRole('dialog', { name: 'Folder' })).toBeVisible(); // titled with the kind
	await page.getByRole('dialog', { name: 'Folder' }).getByLabel('Name', { exact: true }).fill('Reading');
	await page.getByRole('dialog', { name: 'Folder' }).getByRole('button', { name: 'Save' }).click();
	await page.waitForTimeout(600);
	const d = await (await request.get('/api/dashboard')).json();
	const made = d.modules.find((m: { type: string; config: { title?: string } }) => m.type === 'folder' && m.config.title === 'Reading');
	expect(made.config.modules).toEqual([]);
	await page.locator(`[data-module="${made.id}"]`).click();
	await expect(page.getByRole('dialog', { name: 'Reading' })).toBeVisible(); // it opens like any folder
});

test('Corners, Grid dots and a background picture in Settings; the folder window has room on every side', async ({ page, request }) => {
	const settings = await openSettings(page);
	await settings.getByLabel('Corners', { exact: true }).fill('30');
	await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--radius'))).toBe('30px');
	await settings.getByLabel('Grid dots').uncheck();
	await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grid-mark'))).toBe('transparent');
	// A picture from a file: shrunk by the page, kept by gro's server, shown behind everything.
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR4nGP438AARwgWXg4AfqIX8ZN1QJ4AAAAASUVORK5CYII=', 'base64');
	await settings.getByLabel('Background picture file').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png });
	await expect(settings.getByRole('button', { name: 'Delete background picture' })).toBeVisible();
	await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain('/api/background?v=');
	expect((await request.get('/api/background')).headers()['content-type']).toBe('image/jpeg');
	await settings.getByRole('button', { name: 'Delete background picture' }).click();
	await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toBe('none');
	expect((await request.get('/api/background')).status()).toBe(404);
	await page.keyboard.press('Escape');
	// The folder window: the board sits 12 px in from the left, right and bottom.
	await page.locator('[data-module="b"]').click();
	const folder = page.getByRole('dialog', { name: 'Work' });
	const pad = await folder.locator('.folder-board').evaluate((b) => getComputedStyle(b).padding);
	expect(pad).toBe('0px 12px 12px');
});

test('automatic snapshots: Off, Daily, Weekly or Monthly, saved', async ({ page, request }) => {
	const settings = await openSettings(page);
	const picker = settings.getByRole('group', { name: 'Automatic snapshots' });
	await expect(picker.getByRole('button', { name: 'Weekly' })).toHaveAttribute('aria-pressed', 'true');
	await picker.getByRole('button', { name: 'Monthly' }).click();
	await page.waitForTimeout(600); // saved 300 ms after the change
	expect((await (await request.get('/api/dashboard')).json()).settings.autoSnapshots).toBe('monthly');
});

test('Export downloads one file; Import brings it back, keeping what was there as a snapshot', async ({ page, request }) => {
	let settings = await openSettings(page);
	const [download] = await Promise.all([page.waitForEvent('download'), settings.getByRole('link', { name: 'Export' }).click()]);
	expect(download.suggestedFilename()).toMatch(/^gro-\d{4}-\d{2}-\d{2}\.json$/);
	const file = await download.path();
	// Change something: the palette.
	await settings.getByRole('button', { name: /^Matador/ }).click();
	await page.waitForTimeout(600);
	expect((await (await request.get('/api/dashboard')).json()).settings.look.palette).toBe('Matador');
	// Import the file: the palette is back, and the changed dashboard is a snapshot.
	await settings.getByLabel('Backup file to import').setInputFiles(file);
	await answer(page, 'Import');
	await expect(settings).toBeHidden(); // like restoring a snapshot, the window closes
	expect((await (await request.get('/api/dashboard')).json()).settings.look.palette).toBe('gro');
	settings = await openSettings(page);
	await expect(settings.getByRole('button', { name: /^Before importing a file/ })).toBeVisible();
	// A file with code in it (security review #3, 2026-11-23): asked whether it is the owner's own; Cancel runs it sealed off.
	const shared = JSON.parse(readFileSync(file!, 'utf8'));
	shared.dashboard.modules.push({ id: 'adv', type: 'module', look: {}, config: { name: 'Shared', edited: true, code: { html: '<p class="shared">hi</p>', css: '', js: '' } } });
	shared.dashboard.layouts.lg.push({ moduleId: 'adv', x: 20, y: 10, w: 4, h: 4 });
	const withCode = { name: 'shared.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(shared)) };
	await settings.getByLabel('Backup file to import').setInputFiles(withCode);
	await answer(page, 'Import');
	await expect(page.getByText('Is this your own file?')).toBeVisible();
	await answer(page, 'Cancel');
	await expect(page.locator('[data-module="adv"] iframe[title="A module from a file, sealed off"]')).toBeVisible();
	// The same file said to be the owner's own: its code runs on the page as before.
	settings = await openSettings(page);
	await settings.getByLabel('Backup file to import').setInputFiles(withCode);
	await answer(page, 'Import');
	await answer(page, 'Yes, my own');
	await expect(page.locator('[data-module="adv"] iframe')).toHaveCount(0);
	settings = await openSettings(page);
	// Something that is not an export is refused, with a note.
	await settings.getByLabel('Backup file to import').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
	await answer(page, 'Import');
	await expect(settings.getByText('That file is not a gro export.')).toBeVisible();
});

test('the Gooey setting is in Settings and is saved', async ({ page }) => {
	const settings = await openSettings(page);
	const gooey = settings.getByLabel('Gooey', { exact: true });
	await expect(gooey).toHaveValue('20');
	await gooey.fill('0');
	await page.waitForTimeout(600); // saved 300 ms after the change
	await page.reload();
	await page.locator('.module').first().waitFor();
	await expect((await openSettings(page)).getByLabel('Gooey', { exact: true })).toHaveValue('0');
});

test('Settings → About: Check for update says when a newer gro is out, and when this is the newest', async ({ page }) => {
	let latest = '99.0.0';
	await page.route('**/api/update', (r) => r.fulfill({ json: { release: { version: latest, notes: 'Faster tiles.', url: 'https://github.com/friction888/gro/releases/tag/v99.0.0' } } }));
	const settings = await openSettings(page);
	await settings.getByRole('button', { name: 'About' }).click();
	await settings.getByRole('button', { name: 'Check for update' }).click();
	await expect(settings.getByText('Version 99.0.0 is out.')).toBeVisible();
	await expect(settings.getByText('Faster tiles.')).toBeVisible();
	await expect(settings.getByText(/docker compose pull/)).toBeVisible();
	latest = '0.0.1';
	await settings.getByRole('button', { name: 'Check for update' }).click();
	await expect(settings.getByText('This is the newest gro.')).toBeVisible();
	await expect(settings.getByText(/is out\./)).toHaveCount(0);
});

test('New module opens Modules, and the module lands where the menu was opened', async ({ page }) => {
	const { grid, unit } = await unitGrid(page);
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await expect(dialog).toBeVisible();
	// Nothing is chosen at first (owner, 2026-10-08): only Type shows, and Save waits for a kind.
	await expect(dialog.getByRole('heading', { name: 'New module' })).toBeVisible();
	await expect(dialog.getByRole('group', { name: 'Type' }).locator('[aria-pressed="true"]')).toHaveCount(0);
	await expect(dialog.getByRole('button', { name: 'Save' })).toHaveCount(0); // nothing to save on the Type list
	await expect(dialog.getByRole('heading', { name: 'Tile' })).toHaveCount(0);
	await pickType(dialog, 'Note');
	await dialog.getByLabel('Text', { exact: true }).fill('Put me here');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	// The menu was opened at 30, 20 half-cells, and the spot was free.
	const made = page.locator('[data-module]').filter({ has: page.locator('textarea.note') });
	const box = (await made.boundingBox())!;
	expect(box.x - grid.x).toBeCloseTo(30 * unit, 0);
	expect(box.y - grid.y).toBeCloseTo(20 * unit, 0);
	expect(box.width).toBeCloseTo(6 * unit, 0); // a Note's starting size, 3 x 4 cells (owner, 2026-10-08)
	expect(box.height).toBeCloseTo(8 * unit, 0);
});

test('New module inside an open folder puts it in the folder, not on the dashboard', async ({ page }) => {
	await page.locator('[data-module="b"]').click(); // the Work folder
	const folder = page.getByRole('dialog', { name: 'Work' });
	const grid = (await folder.locator('.grid').boundingBox())!;
	await page.mouse.click(grid.x + grid.width / 2, grid.y + grid.height / 2, { button: 'right' });
	await page.getByRole('region', { name: 'Dashboard menu' }).getByRole('button', { name: 'New module' }).click();

	const dialog = page.getByRole('dialog', { name: MODULES });
	await expect(dialog).toBeVisible();
	await pickType(dialog, 'Note');
	await dialog.getByLabel('Text', { exact: true }).fill('Folder note');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	await expect(folder.locator('textarea.note')).toHaveValue('Folder note');
	await expect(folder).toBeVisible(); // the folder stayed open the whole time
	await page.keyboard.press('Escape');
	await expect(page.locator('.grid').first().locator('textarea.note')).toHaveCount(0);
});

test('a module is never added on top of another: a spot without room moves it down', async ({ page }) => {
	const { grid, unit } = await unitGrid(page);
	// Empty at 8, 2.4 — but a whole module there would run into 'c' (x 10-16, y 3-5).
	await page.mouse.click(grid.x + 8 * unit, grid.y + 2.4 * unit, { button: 'right' });
	await page.getByRole('region', { name: 'Dashboard menu' }).getByRole('button', { name: 'New module' }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await expect(dialog).toBeVisible();
	await pickType(dialog, 'Note');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	const made = page.locator('[data-module]').filter({ has: page.locator('textarea.note') });
	const box = (await made.boundingBox())!;
	const c = (await page.locator('[data-module="c"]').boundingBox())!;
	expect(box.y - grid.y).toBeCloseTo(5 * unit, 0); // straight down, to the first row that clears 'c'
	const overlaps = box.x < c.x + c.width && c.x < box.x + box.width && box.y < c.y + c.height && c.y < box.y + box.height;
	expect(overlaps).toBe(false);
});

test('snapshot, change something, restore: it is back, and the change is kept as a snapshot', async ({ page }) => {
	let settings = await openSettings(page);
	await settings.getByLabel('Snapshot name').fill('Tidy');
	await settings.getByRole('button', { name: 'Snapshot this dashboard' }).click();
	await expect(settings.getByText('Snapshot saved.')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(settings).toBeHidden();

	// Move 'a' away.
	const { grid, unit } = await unitGrid(page);
	const a = (await page.locator('[data-module="a"]').boundingBox())!;
	await page.mouse.move(a.x + a.width / 2, a.y + a.height / 3);
	await page.mouse.down();
	await page.mouse.move(a.x + a.width / 2 + 20 * unit, a.y + a.height / 3 + 10 * unit, { steps: 8 });
	await page.mouse.up();
	await expect(page.locator('.module.moving')).toHaveCount(0);

	// Restore 'Tidy' (accept the confirmation).
	settings = await openSettings(page);
	await settings.getByRole('button', { name: /^Tidy/ }).click();
	await answer(page, 'Restore');
	await expect(settings).toBeHidden(); // restoring closes the window
	const back = (await page.locator('[data-module="a"]').boundingBox())!;
	expect(back.x - grid.x).toBeCloseTo(0, 0);
	expect(back.y - grid.y).toBeCloseTo(2 * unit, 0);

	// Survives a reload, and the moved state was kept as a snapshot.
	await page.reload();
	await page.locator('.module').first().waitFor();
	expect((await page.locator('[data-module="a"]').boundingBox())!.x - grid.x).toBeCloseTo(0, 0);
	settings = await openSettings(page);
	await expect(settings.getByRole('button', { name: /^Before restoring/ })).toBeVisible();
});

test('rename a snapshot in place, then delete it', async ({ page }) => {
	let settings = await openSettings(page);
	await settings.getByLabel('Snapshot name').fill('First try');
	await settings.getByRole('button', { name: 'Snapshot this dashboard' }).click();
	await settings.getByRole('button', { name: 'Rename First try' }).click();
	const input = settings.getByLabel('New name for First try');
	await input.fill('Keeper');
	await input.press('Enter');
	await expect(settings.getByRole('button', { name: /^Keeper/ })).toBeVisible();
	// Kept after closing and reopening (it is stored).
	await page.keyboard.press('Escape');
	await expect(settings).toBeHidden();
	settings = await openSettings(page);
	await expect(settings.getByRole('button', { name: /^Keeper/ })).toBeVisible();
	await settings.getByRole('button', { name: 'Delete Keeper' }).click();
	await answer(page, 'Delete');
	await expect(settings.getByText('No snapshots yet.')).toBeVisible();
});

test('a long press on an empty area, let go without moving, opens the menu (touch)', async ({ page }) => {
	const { grid, unit } = await unitGrid(page);
	const x = grid.x + 30 * unit, y = grid.y + 20 * unit;
	await page.locator('.grid').dispatchEvent('pointerdown', { pointerType: 'touch', clientX: x, clientY: y, button: 0, isPrimary: true });
	await expect(page.locator('.ghost.paint')).toHaveCount(1); // held: a rectangle starts under the finger
	await page.evaluate(([x, y]) => window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true })), [x, y]);
	await expect(page.getByRole('region', { name: 'Dashboard menu' })).toBeVisible();
	await expect(page.locator('.ghost.paint')).toHaveCount(0);
});

test.describe('module menu (right-click on a module)', () => {
	const moduleMenu = (page: Page) => page.getByRole('region', { name: 'Module menu' });

	test('edit a bookmark: its Name is its title; a bad address blocks Save', async ({ page }) => {
		const dialog = await editModule(page, '[data-module="c"]');
		await dialog.getByLabel('Name', { exact: true }).fill('My site');
		await dialog.getByLabel('Web address').fill('not an address');
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog.getByText(/enter a full web address/i)).toBeVisible();
		await expect(dialog).toBeVisible(); // not saved, still open
		await dialog.getByLabel('Web address').fill('https://example.com');
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog).toBeHidden();
		await expect(page.locator('[data-module="c"]')).toContainText('My site');
		await page.waitForTimeout(600);
		await page.reload();
		await page.locator('.module').first().waitFor();
		await expect(page.locator('[data-module="c"]')).toContainText('My site');
		await expect(page.locator('[data-module="c"] a')).toHaveAttribute('href', 'https://example.com');
	});

	test('Edit a folder: its name, and what its tile shows', async ({ page, request }) => {
		await page.locator('[data-module="b"]').click({ button: 'right' });
		await moduleMenu(page).getByRole('button', { name: 'Edit' }).click();
		const dialog = page.getByRole('dialog', { name: 'Folder' });
		await expect(dialog.getByRole('group', { name: 'Type' })).toHaveCount(0); // a folder stays a folder
		await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('Work');
		await expect(dialog.getByRole('group', { name: 'Tile shows' }).getByRole('button', { name: 'Icons', exact: true })).toHaveAttribute('aria-pressed', 'true');
		await dialog.getByLabel('Name', { exact: true }).fill('Projects');
		await dialog.getByLabel('Show', { exact: true }).check(); // its name was hidden (no header strip)
		await dialog.getByRole('group', { name: 'Name place' }).getByRole('button', { name: 'Below' }).click();
		await dialog.getByRole('group', { name: 'Align' }).getByRole('button', { name: 'Centre' }).click();
		await dialog.getByLabel('Name size').fill('16');
		await dialog.getByRole('group', { name: 'Icon shape' }).getByRole('button', { name: 'Round' }).click();
		await dialog.getByRole('group', { name: 'Tile shows' }).getByRole('button', { name: 'Icons + count' }).click();
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog).toBeHidden();
		const tile = page.locator('[data-module="b"]');
		await expect(tile).toContainText('Projects · 1');
		await expect(tile.locator('.peek.round .count')).toHaveText('1');
		await expect(tile.locator('.header')).toHaveCount(0); // a folder draws its own name, not a header strip
		await expect(tile.locator('.folder.below .name')).toHaveCSS('text-align', 'center');
		await expect(tile.locator('.name')).toHaveCSS('font-size', '16px');
		await page.waitForTimeout(600);
		const b = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'b');
		expect(b.config).toMatchObject({ title: 'Projects', cover: { show: 'count', iconShape: 'round' } });
		await page.keyboard.press('Control+z'); // undone like any other change
		await expect(tile).toContainText('Work · 1');
		await expect(tile.locator('.count')).toHaveCount(0);
	});

	test('delete a module (after confirming); it stays deleted after a reload', async ({ page }) => {
		await page.locator('[data-module="c"]').click({ button: 'right' });
		await moduleMenu(page).getByRole('button', { name: 'Delete' }).click();
		await answer(page, 'Delete');
		await expect(page.locator('[data-module="c"]')).toHaveCount(0);
		await page.waitForTimeout(600);
		await page.reload();
		await page.locator('.module').first().waitFor();
		await expect(page.locator('[data-module="c"]')).toHaveCount(0);
	});

	test('a module inside an open folder has a menu too', async ({ page }) => {
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog', { name: 'Work' });
		await dialog.locator('[data-module="w1"]').click({ button: 'right' });
		await moduleMenu(page).getByRole('button', { name: 'Delete' }).click();
		await answer(page, 'Delete');
		await expect(dialog.locator('[data-module="w1"]')).toHaveCount(0);
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 0');
	});
});

test('look: palette, corners and own colours change the page and are saved', async ({ page }) => {
	const settings = await openSettings(page);
	const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	expect(await bg()).toBe('rgb(15, 23, 41)'); // gro's own, the default
	await settings.getByRole('button', { name: 'Lily Pad', exact: true }).click();
	await expect.poll(bg).toBe('rgb(23, 61, 45)');
	// The corner size, in half-cells, from the first arc of a tile's outline.
	const corner = async () => Number((await page.locator('path[data-shape="a"]').getAttribute('d'))!.match(/A([\d.]+)/)![1]);
	await settings.getByLabel('Corners', { exact: true }).fill('3');
	await expect.poll(corner).toBeLessThan(0.2);
	await settings.getByLabel('Corners', { exact: true }).fill('24');
	await expect.poll(corner).toBeGreaterThan(0.5);
	// Border: every tile, set here for the whole dashboard.
	await settings.getByLabel('Border', { exact: true }).fill('6');
	await expect(page.locator('path[data-shape="a"]')).toHaveAttribute('stroke-width', '6');
	await settings.locator('.own').getByLabel('Background').fill('#101010');
	await expect.poll(bg).toBe('rgb(16, 16, 16)');
	await page.waitForTimeout(600); // saved 300 ms after the change
	await page.reload();
	await page.locator('.module').first().waitFor();
	expect(await bg()).toBe('rgb(16, 16, 16)'); // own colours kept
	expect(await corner()).toBeGreaterThan(0.5); // round tiles kept
});

test('a module can set its own name, background, corners, lock and hide on phone', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const c = page.locator('[data-module="c"]'); // a bookmark
	const shape = page.locator('path[data-shape="c"]');
	const fillBefore = await shape.getAttribute('fill');

	const dialog = await editModule(page, '[data-module="c"]');

	// The Name, shown (c is a bookmark: under its icon; the note test in maker.test.ts covers the header strip).
	await dialog.getByLabel('Name', { exact: true }).fill('Links');
	await expect(dialog.getByLabel('Show', { exact: true })).toBeChecked();
	// Background: Primary.
	await dialog.getByRole('group', { name: 'Background' }).getByRole('button', { name: 'Yellow', exact: true }).click();
	// Corners.
	await dialog.getByLabel('Corners').fill('0');
	// Locked.
	await dialog.getByLabel('Lock in place').check();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	await expect(c).toContainText('Links');
	await expect.poll(() => shape.getAttribute('fill')).not.toBe(fillBefore);
	await expect.poll(async () => (await shape.getAttribute('d'))!.includes('A')).toBe(false);

	// No tile at all.
	const dialog2 = await editModule(page, '[data-module="c"]');
	await dialog2.getByRole('group', { name: 'Background' }).getByRole('button', { name: 'None' }).click();
	await dialog2.getByRole('button', { name: 'Save' }).click();
	await expect(shape).toHaveCount(0);

	// Locked: dragging does nothing.
	const box = (await c.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await c.boundingBox())!.x).toBe(box.x);

	// Hide on phone: gone from the phone layout, still there on desktop.
	const dialog3 = await editModule(page, '[data-module="c"]');
	await dialog3.getByLabel('Hide on phone').check();
	await dialog3.getByRole('button', { name: 'Save' }).click();
	await page.waitForTimeout(400); // saved
	await page.setViewportSize({ width: 390, height: 800 });
	await expect(page.locator('[data-module="c"]')).toHaveCount(0);
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(page.locator('[data-module="c"]')).toHaveCount(1);
});

test('tile shape: Circle cuts the tile to half its shorter side, and is stored', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const a = page.locator('[data-module="a"]'); // a square bookmark, 2 x 2
	const arc = async () => Number((await page.locator('path[data-shape="a"]').getAttribute('d'))!.match(/A([\d.]+) /)![1]);
	expect(await arc()).toBeLessThan(0.7); // the dashboard's rounded corners

	const dialog = await editModule(page, '[data-module="a"]');
	await dialog.getByRole('group', { name: 'Tile shape' }).getByRole('button', { name: 'Circle', exact: true }).click();
	await expect(dialog.getByLabel('Corners')).toHaveCount(0); // a circle has no radius to set
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	// Half the tile: the gap takes the rest, so the corner is just under half of its 2 half-cells.
	const round = await arc();
	expect(round).toBeGreaterThan(0.8);
	expect(round).toBeLessThanOrEqual(1);
	await expect.poll(async () => (await a.boundingBox())!.width).toBeCloseTo((await a.boundingBox())!.height, 0);

	// It survives the round trip through the schema and the server.
	await page.waitForTimeout(600);
	await page.reload();
	await page.locator('.module').first().waitFor();
	expect(await arc()).toBeCloseTo(round, 2);
});

test("a bookmark's own settings: icon size, name and where it opens", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const c = page.locator('[data-module="c"]');
	await expect(c.getByRole('link')).toHaveAttribute('target', '_blank'); // opens in a new tab by default

	const icon = c.locator('.icon');
	// No icon is fetched in tests, so the letter is drawn; the picture is asked for once per site.
	await expect(icon).toHaveText('E'); // from the name, there is no letter field any more
	const before = (await icon.boundingBox())!.width;

	const dialog = await editModule(page, '[data-module="c"]');
	await dialog.getByLabel('Icon size').fill('60');
	await dialog.getByLabel('Show', { exact: true }).uncheck();
	await dialog.getByRole('group', { name: 'Open in' }).getByRole('button', { name: 'This tab' }).click();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	await expect(icon).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)'); // never a box behind the icon
	await expect.poll(async () => (await icon.boundingBox())!.width).toBeGreaterThan(before);
	await expect(c).not.toContainText('example.com'); // the name is hidden
	await expect(c.getByRole('link')).not.toHaveAttribute('target', '_blank'); // opens in this tab now
});

test('accent: a ring around a clickable tile you point at (not others), and it follows the Accent setting', async ({ page }) => {
	await page.goto('/');
	const shape = page.locator('path[data-shape="a"]');
	const stroke = () => shape.evaluate((el) => getComputedStyle(el).stroke);
	await page.locator('[data-module="a"]').hover();
	await expect(shape).toHaveClass(/ringed/);
	await expect.poll(stroke).toBe('rgb(255, 228, 49)'); // gro's first Primary: Accent on Mixed
	// A tile that does nothing when clicked (the header) gets no ring.
	await page.locator('[data-module="wide"]').hover();
	await expect(page.locator('path[data-shape="wide"]')).not.toHaveClass(/ringed/);
	const settings = await openSettings(page);
	await settings.getByRole('group', { name: 'Accent' }).getByRole('button', { name: 'Secondary', exact: true }).click();
	await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#ffbe00');
});

test("a bookmark's icon: its colour (Auto or own), and a picture of your own from a file or a web address", async ({ page }) => {
	// A 2 x 2 red PNG.
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
	await page.route('**/api/picture?*', (r) => r.fulfill({ body: png, contentType: 'image/png' }));
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const c = page.locator('[data-module="c"]');
	const icon = c.locator('.icon');
	await expect(icon).toHaveCSS('color', 'rgb(255, 255, 255)'); // Auto: white reads on Nocturne's tile

	let dialog = await editModule(page, '[data-module="c"]');
	await expect(dialog.getByRole('heading', { name: 'Bookmark' })).toBeVisible(); // the window is named after the kind
	await expect(dialog.getByRole('group', { name: 'Type' })).toHaveCount(0); // Edit keeps the kind: no Type
	await dialog.getByLabel('Web address').fill('https://example.com');
	await dialog.getByLabel('Own icon colour').fill('#ff0000');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(icon).toHaveCSS('color', 'rgb(255, 0, 0)');

	// A picture from a file.
	dialog = await editModule(page, '[data-module="c"]');
	await expect(dialog.getByLabel('Picture address')).toBeDisabled(); // shown, greyed out, until URL is chosen
	// Choosing File opens the computer's file picker at once.
	let chooser = page.waitForEvent('filechooser');
	await dialog.getByRole('group', { name: 'Icon', exact: true }).getByRole('button', { name: 'File' }).click();
	await chooser; // left without a file, as if cancelled
	await expect(dialog.getByLabel('Picture address')).toBeDisabled(); // File: no address box to use
	await expect(dialog.getByLabel('Own icon colour')).toBeDisabled(); // a picture has its own colours
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog.getByText(/choose a file, or pick another icon/)).toBeVisible(); // no picture yet
	chooser = page.waitForEvent('filechooser');
	await dialog.getByRole('group', { name: 'Icon', exact: true }).getByRole('button', { name: 'File' }).click(); // again: picks one
	await (await chooser).setFiles({ name: 'red.png', mimeType: 'image/png', buffer: png });
	await expect(dialog.getByAltText('Icon in use')).toBeVisible();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await expect(icon.locator('img')).toHaveAttribute('src', /^\/api\/images\//);

	// A picture from a web address (gro's server fetches it; stubbed here).
	dialog = await editModule(page, '[data-module="c"]');
	await dialog.getByRole('group', { name: 'Icon', exact: true }).getByRole('button', { name: 'URL' }).click();
	await dialog.getByLabel('Picture address').fill('https://example.com/logo.png');
	await dialog.getByRole('button', { name: 'Get' }).click();
	await expect(dialog.getByAltText('Icon in use')).toBeVisible();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(icon.locator('img')).toHaveAttribute('src', /^\/api\/images\//);
	await page.waitForTimeout(600); // saved
	await page.reload();
	await expect(page.locator('[data-module="c"] .icon img')).toHaveAttribute('src', /^\/api\/images\//); // kept
});

test('bookmark status dots: off by default; on, pointing at a bookmark shows green or red; the name size', async ({ page }) => {
	await page.route('**/api/status?*', (r) => r.fulfill({ json: { up: r.request().url().includes('svelte.dev') } }));
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const a = page.locator('[data-module="a"]'); // svelte.dev: answers
	const c = page.locator('[data-module="c"]'); // example.com: does not
	await a.hover();
	await expect(a.locator('.status')).toHaveCount(0); // setting off

	const settings = await openSettings(page);
	await settings.getByLabel('Status dots').check();
	await page.keyboard.press('Escape');
	await expect(settings).toBeHidden();
	await a.hover();
	await expect(a.locator('.status.up')).toBeVisible();
	await c.hover();
	await expect(c.locator('.status')).toBeVisible();
	await expect(c.locator('.status')).not.toHaveClass(/up/);
	await expect(c.locator('.status')).toHaveCSS('background-color', 'rgb(255, 59, 48)');

	const dialog = await editModule(page, '[data-module="c"]');
	await dialog.getByLabel('Name size').fill('18');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(c.locator('.label')).toHaveCSS('font-size', '18px');
});

test('browser extension: gro lists its folders, saves a bookmark into one, the open page picks it up, and the download knows gro', async ({ page, request }) => {
	await page.goto('/');
	const places = await (await request.get('/api/places')).json();
	expect(places[0]).toEqual({ path: [], title: 'Home', depth: 0 });
	const work = places.find((p: { title: string }) => p.title === 'Work');
	expect(work.depth).toBe(1);

	// Into the Work folder.
	const saved = await request.post('/api/bookmark', { data: { url: 'https://kit.svelte.dev/docs', title: 'Kit docs', path: work.path } });
	expect(await saved.json()).toEqual({ saved: 'Kit docs' });
	const inWork = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === work.path[0]).config.modules;
	expect(inWork.map((m: { config: { name: string } }) => m.config.name)).toContain('Kit docs');

	// Onto the dashboard: the open page shows it once it is looked at again.
	await request.post('/api/bookmark', { data: { url: 'https://example.org', title: 'Example org', path: [] } });
	await page.evaluate(() => window.dispatchEvent(new Event('focus')));
	await expect(page.locator('[data-module]').filter({ hasText: 'Example org' })).toBeVisible();

	// board's Landing board: offered once there is a board, and a page saved there is a link card on Landing.
	expect(places.some((p: { path: string[] }) => p.path[0] === '#bord')).toBe(false);
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'bd', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'board', values: {} } } });
	d.layouts.lg.push({ moduleId: 'bd', x: 30, y: 30, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	expect((await (await request.get('/api/places')).json()).at(-1)).toEqual({ path: ['#bord'], title: 'board · Landing', depth: 0 });
	expect(await (await request.post('/api/bookmark', { data: { url: 'https://gro.app', title: 'gro', path: ['#bord'] } })).json()).toEqual({ saved: 'gro' });
	const landing = JSON.parse((await (await request.get('/api/boards')).json()).boards)[0];
	expect(landing.name).toBe('Landing');
	expect(landing.pieces).toMatchObject([{ kind: 'link', url: 'https://gro.app/', title: 'gro' }]);

	// Refused: not a web page, or a folder that is gone.
	expect((await request.post('/api/bookmark', { data: { url: 'javascript:alert(1)', path: [] } })).status()).toBe(400);
	expect((await request.post('/api/bookmark', { data: { url: 'https://example.org', path: ['gone'] } })).status()).toBe(404);

	// The download: a zip with gro's own address written into it.
	const href = await (await openSettings(page)).getByRole('link', { name: 'Download extension' }).getAttribute('href');
	const zipped = await (await request.get(href!)).body();
	expect(zipped.subarray(0, 4).toString('hex')).toBe('504b0304');
	expect(zipped.toString()).toContain('gro-extension/manifest.json');
	expect(zipped.toString()).toContain(`"host_permissions": ["${new URL(page.url()).origin}/*"]`);
	expect(zipped.toString()).not.toContain('__GRO__');
});

test("a bookmark's icon from the icon sets: search, pick, and it takes the icon colour", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const c = page.locator('[data-module="c"]');
	const dialog = await editModule(page, '[data-module="c"]');
	await expect(dialog.getByLabel('Search icons')).toBeDisabled(); // greyed out until Icon is chosen
	await dialog.getByRole('group', { name: 'Icon', exact: true }).getByRole('button', { name: 'Icon' }).click();
	await dialog.getByLabel('Icon set').selectOption('lucide');
	await dialog.getByLabel('Search icons').fill('house');
	const grid = dialog.getByRole('group', { name: 'Icons' });
	await grid.getByRole('button', { name: 'house', exact: true }).click();
	await expect(grid.getByRole('button', { name: 'house', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await dialog.getByLabel('Own icon colour').fill('#00ff00'); // a one-colour icon takes the icon colour
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	const mono = c.locator('.icon .mono');
	await expect(mono).toHaveCSS('background-color', 'rgb(0, 255, 0)');
	expect(await mono.evaluate((el) => getComputedStyle(el).maskImage)).toContain('/api/images/'); // kept in the picture store
});

test('fonts are bundled: picking one changes the page, and its file comes from gro itself', async ({ page }) => {
	await page.goto('/');
	const settings = await openSettings(page);
	await settings.getByLabel('Font').selectOption('Inter');
	await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Inter Variable');
	const loaded = await page.evaluate(async () => (await document.fonts.load('16px "Inter Variable"')).length);
	expect(loaded).toBeGreaterThan(0); // the font file was found and loaded (from gro: tests never reach the internet)
});

test('a dashboard over 64 KB still saves (a browser limit for saves made while a page closes)', async ({ page, request }) => {
	// Make the dashboard big: a bookmark with an 80 KB name (pictures no longer count: they are kept apart).
	const d = await (await request.get('/api/dashboard')).json();
	const c = d.modules.find((m: { id: string }) => m.id === 'c');
	Object.assign(c.config.simple.values, { title: 'A'.repeat(80_000) });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);

	await page.goto('/');
	const settings = await openSettings(page);
	await settings.getByRole('button', { name: 'Lily Pad', exact: true }).click(); // any change
	await expect(page.getByText(/Not saved/)).toHaveCount(0);
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).settings.look.palette).toBe('Lily Pad');
});

test('Solid for one tile in Modules', async ({ page }) => {
	const layerOf = (id: string) => page.locator(`[data-shape="${id}"]`).evaluate((p) => getComputedStyle(p.parentElement!).opacity);
	expect(await layerOf('c')).toBe('1');
	const dialog = await editModule(page, '[data-module="c"]');
	await dialog.getByLabel('Solid', { exact: true }).fill('40');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect.poll(() => layerOf('c')).toBe('0.4');
	expect(await layerOf('a')).toBe('1'); // the others still follow Settings
});

test.describe('windows grow out of where they were opened from', () => {
	test.use({ reducedMotion: 'no-preference' });
	test('Settings from the menu, and Modules for a new module', async ({ page }) => {
		// The window's first frame is small and moved toward where it was opened from.
		const firstFrame = (dialog: import('@playwright/test').Locator) =>
			dialog.evaluate((d) => {
				const a = d.getAnimations().find((x) => (x as CSSAnimation).effect && !(x.effect as KeyframeEffect).pseudoElement);
				return String((a?.effect as KeyframeEffect | undefined)?.getKeyframes()[0]?.transform ?? '');
			});
		await (await openMenu(page)).getByRole('button', { name: 'Settings' }).click();
		const settings = page.getByRole('dialog', { name: 'Settings' });
		await expect(settings).toBeVisible();
		expect(await firstFrame(settings)).toContain('scale(');
		await page.keyboard.press('Escape');
		await expect(settings).toBeHidden();
		await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
		const modules = page.getByRole('dialog', { name: MODULES });
		await expect(modules).toBeVisible();
		expect(await firstFrame(modules)).toContain('scale(');
	});
});

test('installable: an icon and an app manifest, served by gro itself', async ({ page, request }) => {
	await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /icon\.svg(\?v=\d+)?$/);
	const manifest = await (await request.get('/manifest.webmanifest')).json();
	expect(manifest).toMatchObject({ name: 'gro', display: 'standalone', start_url: '/' });
	for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
	expect((await request.get('/service-worker.js')).ok()).toBe(true);
});

/** Right-click an empty area, New module, pick a type; returns the Modules window. */
/** draw's mode, picked from the menu by its name (2026-11-16: Sketch, Pixel, Shapes | Print, Poster). */
async function pickMode(page: Page, tool: Locator, name: string) {
	// On the start screen there is no mode menu (UI review #7): its card is the way in.
	const card = tool.locator('button.kind').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}`) }) });
	const menu = tool.getByRole('button', { name: /^(Sketch|Pixel|Shapes|Print|Poster)$/ });
	await card.or(menu).first().waitFor();
	if (await card.count()) return void (await card.first().click());
	await menu.first().click();
	await page.getByRole('menu', { name: 'Mode' }).getByRole('menuitemradio', { name: new RegExp(`^${name}\\b`) }).click();
}

async function addOfType(page: Page, type: string) {
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await pickType(dialog, type);
	return page.getByRole('dialog', { name: type });
}

test('My modules: Make module (TypeScript), placed and kept; a second copy from the Type list; Import module runs sealed off; Export and Delete from a copy', async ({ page, request }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	// Make module: the last tile under My modules; Advanced with an example to change.
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const add = page.getByRole('dialog', { name: MODULES });
	const type = add.getByRole('group', { name: 'Type' });
	await expect(add.getByRole('group', { name: 'Categories' }).getByRole('button').last()).toContainText('My modules');
	await add.getByRole('group', { name: 'Categories' }).getByRole('button', { name: /My modules/ }).click();
	await expect(type.getByRole('button').last()).toHaveText('Make module');
	await type.getByRole('button', { name: 'Make module' }).click();
	const make = page.getByRole('dialog', { name: MODULES });
	await expect(make.getByLabel('HTML')).toHaveValue(/Hello/);
	await make.getByRole('group', { name: 'Script in' }).getByRole('button', { name: 'TypeScript' }).click();
	await make.getByLabel('HTML').fill('<p id="out">…</p>');
	await make.getByLabel('TS').fill("const n: number = 21;\ndocument.querySelector('#out')!.textContent = 'Twice ' + n * 2;");
	const card = make.getByRole('region', { name: 'Make module' });
	await card.getByRole('textbox', { name: 'Name' }).fill('Twice');
	await card.getByRole('button', { name: 'star' }).click();
	await make.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(make).toBeHidden();
	await expect(page.locator('[data-module]').filter({ hasText: 'Twice 42' })).toHaveCount(1);

	// A second copy from the Type list.
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	await pickType(page.getByRole('dialog', { name: MODULES }), 'Twice');
	await page.getByRole('dialog', { name: MODULES }).getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.locator('[data-module]').filter({ hasText: 'Twice 42' })).toHaveCount(2);
	await page.waitForTimeout(800);
	const kept = await (await request.get('/api/mymodules')).json();
	expect(kept.map((m: { name: string; icon: string; code: { lang?: string } }) => [m.name, m.icon, m.code.lang])).toEqual([['Twice', 'star', 'ts']]);
	expect((await (await request.get('/api/dashboard')).json()).modules.filter((m: { config: { own?: string } }) => m.config.own === kept[0].id)).toHaveLength(2);

	// Import module, in New module's footer before a kind is picked: it lands in My modules, picked, and runs sealed off.
	const sealed = JSON.stringify({ gro: 'module', version: 1, name: 'Counter', icon: 'clock', description: 'Counts', code: { html: '<b id="n">0</b><i id="csp"></i>', css: '', js: "addEventListener('securitypolicyviolation', () => (document.getElementById('csp').textContent = 'blocked')); new Image().src = 'http://127.0.0.1:9/leak.png'; let open = false; try { open = !!parent.document.body; } catch { open = false; } const n = (gro.values.count || 0) + 1; gro.set('count', n); document.getElementById('n').textContent = 'Seen ' + n + ' ' + (open ? 'open' : 'sealed');" } });
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const imp = page.getByRole('dialog', { name: MODULES });
	await expect(imp.getByRole('button', { name: 'Import module' })).toBeVisible();
	await imp.getByLabel('Module file to import').setInputFiles({ name: 'counter.gro-module', mimeType: 'application/json', buffer: Buffer.from(sealed) });
	await expect(imp.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
	await imp.getByRole('button', { name: 'Save', exact: true }).click();
	const counter = page.locator('[data-module]').filter({ has: page.locator('iframe') });
	await expect(counter.frameLocator('iframe').locator('#n')).toHaveText('Seen 1 sealed'); // it cannot reach gro's page
	await expect(counter.frameLocator('iframe').locator('#csp')).toHaveText('blocked'); // nor send anything out but through gro.fetch (security review #11)
	await expect(counter).toContainText(/counter/i);

	// A copy's Edit → Advanced: its My module card exports it, and deletes it (asked); its copies say so.
	const twice = page.locator('[data-module]').filter({ hasText: 'Twice 42' }).first();
	await twice.click({ button: 'right', position: { x: 4, y: 4 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const mine = page.getByRole('dialog', { name: MODULES }).getByRole('region', { name: 'My module' });
	const download = page.waitForEvent('download');
	await mine.getByRole('button', { name: 'Export' }).click();
	expect((await download).suggestedFilename()).toBe('twice.gro-module');
	await mine.getByRole('button', { name: 'Delete from My modules' }).click();
	await answer(page, 'Delete');
	await expect(page.getByText('This module is no longer in My modules.')).toHaveCount(2);
	expect((await (await request.get('/api/mymodules')).json()).map((m: { name: string }) => m.name)).toEqual(['Counter']);
});

test('Picture: an icon from the sets, at a size', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Icon / Logo / Pic');
	await dialog.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'Icon' }).click();
	await dialog.getByLabel('Icon set').selectOption('lucide');
	await dialog.getByLabel('Search icons').fill('house');
	await dialog.getByRole('group', { name: 'Icons' }).getByRole('button', { name: 'house', exact: true }).click();
	await dialog.getByLabel('Size', { exact: true }).fill('40');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string; config: { simple?: { template: string } } }) => m.config.simple?.template === 'picture' && m.id !== 'add'); // not the fresh install's "+"
	const tile = page.locator(`[data-module="${made.id}"]`);
	const mono = tile.locator('.mono');
	expect(await mono.evaluate((el) => getComputedStyle(el).maskImage)).toContain('/api/images/'); // kept in the picture store
	const [box, inner] = await Promise.all([tile.locator('.picture').boundingBox(), mono.boundingBox()]);
	expect(inner!.width / box!.width).toBeCloseTo(0.4, 1);
	// A picture (Fill): to the tile's edges, with a Frame if wanted.
	const d = await (await request.get('/api/dashboard')).json();
	const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
	Object.assign(d.modules.find((m: { id: string }) => m.id === made.id).config.simple.values, { face: 'pic', iconSource: 'file', iconPicture: png, iconMono: false, fit: 'fill', frame: 0 });
	await request.put('/api/dashboard', { data: d });
	await page.reload();
	const shape = (await page.locator(`[data-shape="${made.id}"]`).boundingBox())!;
	const edge = async () => (await tile.locator('img').boundingBox())!;
	const none = (await edge()).width;
	expect(none).toBeCloseTo(shape.width, -1); // no frame: the tile's own edge
	const edit = await editModule(page, `[data-module="${made.id}"]`);
	await edit.getByLabel('Frame', { exact: true }).fill('10');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect.poll(async () => Math.round(none - (await edge()).width)).toBe(20); // 10 px each side
	const accent = await tile.evaluate((el) => getComputedStyle(el.querySelector('.frame') as Element).getPropertyValue('--tile-accent').trim());
	expect(await tile.locator('.picture').evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(await page.evaluate((c) => { const d = document.createElement('div'); d.style.color = c; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; }, accent)); // Auto: the Accent
	// Its own colour: the same frame, drawn in that colour.
	const again = await editModule(page, `[data-module="${made.id}"]`);
	await again.getByLabel('Own frame colour').fill('#ff0000');
	await again.getByRole('button', { name: 'Save' }).click();
	await expect(tile.locator('.picture')).toHaveCSS('border-top-color', 'rgb(255, 0, 0)');
	await expect.poll(async () => Math.round(none - (await edge()).width)).toBe(20);
});

test('Time past: Rings with a legend by default; text along the rings; Bars without Year', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Time past');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'timepast');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('circle.arc')).toHaveCount(4);
	await expect(tile.locator('.legend li')).toHaveCount(4);
	let edit = await editModule(page, `[data-module="${made.id}"]`);
	await edit.getByLabel('Text on the rings').check();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(tile.locator('.legend')).toHaveCount(0);
	await expect(tile.locator('textPath').first()).toHaveText(/^DAY \d{1,3}%$/); // drawn twice: plain, and over the filled part
	await expect(tile.locator('textPath')).toHaveCount(8);
	edit = await editModule(page, `[data-module="${made.id}"]`);
	await edit.getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Bars' }).click();
	await edit.getByLabel('Year', { exact: true }).uncheck();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(tile.getByRole('meter')).toHaveCount(3);
	await expect(tile.locator('.pct').first()).toHaveText(/^\d{1,3}%$/);
});

test('Timer: Start counts down in a filling ring, Done when time is up, Stop resets; saved so other tabs see it', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Timer');
	await dialog.getByLabel('Name', { exact: true }).fill('Pasta');
	await dialog.getByLabel('Show', { exact: true }).check(); // its name in the band, as every module's (2026-10-21)
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	// Saved 300 ms after the change; waited for rather than slept on, since a busy machine is slower.
	const findTimer = async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'timer');
	await expect.poll(findTimer).toBeTruthy();
	const made = await findTimer();
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('.band')).toHaveText('Pasta'); // the Name in the band, as every module's
	const length = tile.getByLabel('Timer length');
	await expect(length).toHaveValue('10:00');
	expect(await length.evaluate((el: HTMLInputElement) => el.scrollWidth <= el.clientWidth)).toBe(true); // nothing cut off
	await length.fill('1'); // typed on the tile: one minute
	await length.press('Tab');
	await expect(length).toHaveValue('1:00');
	await page.clock.install(); // from here on, time moves only when the test says so
	await tile.getByRole('button', { name: 'Start' }).click({ force: true }); // the fake clock also stops the frames Playwright waits for
	await page.clock.runFor(20_000);
	await expect(tile.getByRole('timer')).toHaveText('0:40');
	expect(Number(await tile.locator('.arc').getAttribute('stroke-dasharray').then((d) => d!.split(' ')[0]))).toBeCloseTo(33, -1);
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === made.id).config.simple.values.endsAt ?? 0).toBeGreaterThan(0);
	await page.clock.runFor(41_000);
	await expect(tile.getByRole('timer')).toHaveText('Done');
	await expect(tile.locator('.timer.done')).toHaveCount(1);
	await tile.getByRole('button', { name: 'Stop' }).click({ force: true });
	await expect(tile.getByLabel('Timer length')).toHaveValue('1:00'); // the length typed is kept
	// Inside the tile: the ring is no bigger than the inner space.
	const [ring, body] = await Promise.all([tile.locator('.ring').boundingBox(), tile.locator('.timer').boundingBox()]);
	expect(ring!.width).toBeLessThanOrEqual(Math.min(body!.width, body!.height) + 0.5);
	// Shape Square: a frame along the whole inner space, whatever the tile's shape.
	await tile.locator('.band').click({ button: 'right' }); // the band: the time box in the middle takes its own right-click
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const edit = page.getByRole('dialog', { name: MODULES });
	await edit.getByRole('group', { name: 'Shape', exact: true }).getByRole('button', { name: 'Square', exact: true }).click();
	await edit.getByRole('button', { name: 'Save' }).click({ force: true });
	await page.clock.runFor(2000);
	const [box, inner] = await Promise.all([tile.locator('svg.box').boundingBox(), tile.locator('.timer').boundingBox()]);
	expect(box!.width).toBeCloseTo(inner!.width, 0);
	expect(box!.height).toBeCloseTo(inner!.height, 0);
	await expect(tile.locator('circle')).toHaveCount(0);
});

test('Timer, Counts down To a date (was Countdown): one date, its Name in the band; Every year comes round again', async ({ page, request }) => {
	await page.clock.setFixedTime(new Date(2026, 9, 3, 12, 0));
	await page.reload();
	await page.locator('.module').first().waitFor();
	const dialog = await addOfType(page, 'Timer');
	await dialog.getByRole('group', { name: 'Counts down' }).getByRole('button', { name: 'To a date' }).click();
	await dialog.getByLabel('Name', { exact: true }).fill('Christmas');
	await dialog.getByLabel('Show', { exact: true }).check(); // its name in the band, as every module's (2026-10-21)
	await dialog.getByLabel('Date', { exact: true }).fill('2025-12-24');
	await dialog.getByLabel(/^Every year/).check();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'timer');
	expect(made.config.simple.values.counts).toBe('date');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('.big')).toHaveText('82');
	await expect(tile.locator('.unit')).toHaveText('days');
	await expect(tile.locator('.band')).toHaveText('Christmas');
	const box = async (sel: string) => (await tile.locator(sel).boundingBox())!;
	const resize = async (w: number, h: number) => {
		const d = await (await request.get('/api/dashboard')).json();
		Object.assign(d.layouts.lg.find((p: { moduleId: string }) => p.moduleId === made.id), { w, h });
		await request.put('/api/dashboard', { data: d });
		await page.reload();
		await expect(tile.locator('.big')).toHaveText('82');
	};
	await resize(6, 6); // square
	expect((await box('.unit')).y).toBeGreaterThan((await box('.big')).y + (await box('.big')).height - 2); // square: stacked
	// Made wide, the words move beside the number.
	await resize(14, 6);
	expect((await box('.unit')).x).toBeGreaterThan((await box('.big')).x + (await box('.big')).width);
});

test('Calendar: the month from Monday with week numbers, today marked, dots on event days, the next events listed', async ({ page, request }) => {
	await page.clock.setFixedTime(new Date(2026, 9, 3, 12, 0));
	let asked = '';
	await page.route('**/api/calendar?**', (route) => {
		asked = route.request().url();
		route.fulfill({
			json: [
				{ title: 'Dentist', start: new Date(2026, 9, 6, 14).toISOString(), end: new Date(2026, 9, 6, 15).toISOString(), allDay: false, place: 'Folktandvården, Göteborg', notes: 'Bring the card', colour: '#ff0000' },
				{ title: 'Kalle 40', start: '2026-10-09', end: '2026-10-10', allDay: true }
			]
		});
	});
	await page.reload();
	await page.locator('.module').first().waitFor();
	const dialog = await addOfType(page, 'Calendar');
	await dialog.getByLabel(/^Calendar link/).fill('webcal://example.com/basic.ics');
	await dialog.getByLabel(/^Upcoming events/).check(); // off unless chosen
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'calendar');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('.title')).toHaveText('October');
	await expect(tile.locator('.day.today')).toHaveText('3');
	await expect(tile.locator('.wk').nth(1)).toHaveText('40');
	await expect(tile.locator('.day.busy:not(.other)')).toHaveText(['6', '9']);
	await expect(tile.locator('.next')).toHaveCount(0); // a square tile: no room for Upcoming beside the month
	const d = await (await request.get('/api/dashboard')).json();
	Object.assign(d.layouts.lg.find((p: { moduleId: string }) => p.moduleId === made.id), { w: 16, h: 10 });
	await request.put('/api/dashboard', { data: d });
	await page.reload();
	await expect(tile.locator('.next li')).toHaveText([/Dentist/, /Kalle 40/]); // a wide one: beside it
	expect(decodeURIComponent(asked)).toContain('url=webcal://example.com/basic.ics');
	// Click a day: its events as cards in a small gro window (title, time, place, notes, the calendar's colour); add
	// one of your own there, and delete it again.
	await tile.getByRole('button', { name: 'Tuesday 6 October' }).click();
	const day = page.getByRole('dialog', { name: 'Tuesday 6 October' });
	await expect(day.locator('.event')).toHaveText([/Dentist\s*14:00–15:00\s*Folktandvården, Göteborg\s*Bring the card/]);
	await expect(day.locator('.event').first()).toHaveCSS('box-shadow', /rgb\(255, 0, 0\)/);
	expect((await day.boundingBox())!.width).toBeLessThan(500); // a little window
	await day.getByLabel('Time (optional)').fill('18:30');
	await day.getByLabel('New event').fill('Gym');
	await day.getByRole('button', { name: 'Add' }).click();
	await expect(day.locator('.event')).toHaveText([/Dentist/, /Gym\s*18:30/]);
	await page.waitForTimeout(600);
	const own = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === made.id).config.simple.values.own;
	expect(own).toBe('2026-10-06 18:30 Gym');
	await day.getByRole('button', { name: 'Delete Gym' }).click();
	await expect(day.locator('.event')).toHaveText([/Dentist/]);
	await page.keyboard.press('Escape');
	await expect(day).toBeHidden();
	// An event in Upcoming opens its day too.
	await tile.locator('.next').getByRole('button', { name: /Kalle 40/ }).click();
	await expect(page.getByRole('dialog', { name: 'Friday 9 October' }).locator('.event')).toHaveText([/Kalle 40\s*All day/]);
	await page.keyboard.press('Escape');
	await tile.getByRole('button', { name: 'Next month' }).click();
	await expect(tile.locator('.title')).toHaveText('November');
	await tile.locator('.title').click();
	await expect(tile.locator('.title')).toHaveText('October');
});

test('Calendar: Google Calendar signed in, its events in the colours picked in Google', async ({ page, request }) => {
	await page.clock.setFixedTime(new Date(2026, 9, 3, 12, 0));
	let asked = '';
	await page.route('**/api/google?**', (route) => {
		const u = route.request().url();
		if (u.includes('status')) return route.fulfill({ json: { client: true, connected: true, paste: true } });
		asked = u;
		route.fulfill({ json: [{ title: 'Gig', start: new Date(2026, 9, 7, 20).toISOString(), end: new Date(2026, 9, 7, 23).toISOString(), allDay: false, place: 'Debaser', colour: '#d50000' }] });
	});
	await page.reload();
	await page.locator('.module').first().waitFor();
	const dialog = await addOfType(page, 'Calendar');
	await expect(dialog.getByRole('note', { name: 'Setting up Google Calendar (advanced)' })).toBeVisible(); // greyed until switched on
	await expect(dialog.getByRole('note', { name: 'Setting up Google Calendar (advanced)' }).getByRole('link')).toHaveCount(0); // folded until opened
	await dialog.getByLabel('Google Calendar, with its colours').check();
	await expect(dialog.getByRole('status').filter({ hasText: 'Signed in' })).toBeVisible();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'calendar');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('.day.busy:not(.other)')).toHaveText(['7']);
	expect(asked).toMatch(/from=.*&to=/);
	await expect(tile.locator('.day.busy:not(.other) .dots i')).toHaveCSS('background-color', 'rgb(213, 0, 0)'); // the day's dot in the event's colour
	await tile.getByRole('button', { name: 'Wednesday 7 October' }).click();
	const day = page.getByRole('dialog', { name: 'Wednesday 7 October' });
	await expect(day.locator('.event')).toHaveText([/Gig\s*20:00–23:00\s*Debaser/]);
	await expect(day.locator('.event')).toHaveCSS('box-shadow', /rgb\(213, 0, 0\)/);
});

test('Connections: add a Pi-hole in Settings (its key stays on the server), then a Pi-hole module shows its numbers', async ({ page, request }) => {
	await page.route('**/api/pihole?**', (route) => route.fulfill({ json: { total: 12345, blocked: 1481, percent: 12, domains: 98765, enabled: true, version: 6 } }));
	const settings = await openSettings(page);
	const form = settings.getByRole('form', { name: 'Add a connection' });
	await form.getByLabel('Name').fill('Home Pi');
	await form.getByLabel('Address').fill('192.168.1.2/admin/');
	await form.getByLabel(/^Key/).fill('secret-pw');
	await form.getByRole('button', { name: 'Test' }).click();
	await expect(form.getByRole('status')).toHaveText('No services in the browser tests.'); // never a real service here
	await form.getByRole('button', { name: 'Add' }).click();
	const list = settings.getByRole('list', { name: 'Connections' });
	await expect(list.locator('li')).toHaveText([/Home Pi\s*Pi-hole · http:\/\/192\.168\.1\.2\/admin/]);
	const listed = await (await request.get('/api/connections')).json();
	expect(listed).toEqual([{ id: expect.any(String), kind: 'pihole', name: 'Home Pi', url: 'http://192.168.1.2/admin', hasSecret: true }]);
	expect(JSON.stringify(listed)).not.toContain('secret-pw');
	await page.keyboard.press('Escape');

	const dialog = await addOfType(page, 'Pi-hole');
	await dialog.getByLabel('Pi-hole', { exact: true }).selectOption({ label: 'Home Pi' });
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'pihole');
	expect(made.config.simple.values.connection).toBe(listed[0].id);
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('.pct')).toHaveText('12%');
	await expect(tile.locator('dd')).toHaveText(['12,345', '1,481', '98,765', 'On']);
});

test('Network Monitor, Public IP (was its own kind): the address between Down and Up, its place on pointing, copied by a click', async ({ page, request }) => {
	await page.route('**/api/data?url=*', (route) =>
		route.fulfill({ json: { ip: '203.0.113.7', success: true, city: 'Goteborg', country: 'Sweden', connection: { isp: 'Telia' } } })
	);
	const dialog = await addOfType(page, 'Network Monitor');
	await dialog.getByLabel('Public IP (between Down and Up)').check();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'network');
	expect(made.config.simple.values.ip).toBe(true);
	const tile = page.locator(`[data-module="${made.id}"]`);
	const ip = tile.locator('.speeds .ip');
	await expect(ip).toHaveText('203.0.113.7'); // no "IP" written: the address alone, in the words' row
	await expect(ip).toHaveAttribute('title', 'Goteborg, Sweden · Telia');
	// In the middle: after Down, before Up.
	const [down, mid, up] = await Promise.all([tile.locator('.speeds > div').first().boundingBox(), ip.boundingBox(), tile.locator('.speeds > div').last().boundingBox()]);
	expect(mid!.x).toBeGreaterThan(down!.x + down!.width - 1);
	expect(mid!.x + mid!.width).toBeLessThan(up!.x + 1);
	await ip.click();
	await expect(ip).toHaveText('Copied');
	await expect(ip).toHaveText('203.0.113.7');
});


test('Text as an LED sign: a black board, lines with words filled in from services, one after another', async ({ page, request }) => {
	await page.route('**/api/data?url=*', (route) => {
		const url = new URL(route.request().url()).searchParams.get('url') ?? '';
		if (url.includes('icanhazdadjoke')) return route.fulfill({ contentType: 'text/plain', body: 'A test walks into a bar.' });
		if (url.includes('zenquotes')) return route.fulfill({ json: [{ q: 'I am a test', a: 'Tester' }] });
		return route.fulfill({ status: 404, json: { error: 'no' } });
	});
	const dialog = await addOfType(page, 'Text');
	await dialog.getByRole('textbox', { name: 'Name' }).fill('Joke: {dadjoke}\n{quote}\n{fact}');
	// LED sign's own settings are folded away, greyed, until it is picked.
	await expect(dialog.getByRole('group', { name: 'Transparent' })).toHaveCount(0);
	await dialog.getByLabel('Style', { exact: true }).selectOption('led');
	await dialog.getByRole('group', { name: 'Case' }).getByRole('button', { name: 'CAPITALS' }).click();
	// Colours are circles (Tile's kind): the palette's and Own; Transparent: Board takes the tile's background away,
	// Nothing brings the black back.
	await expect(dialog.getByRole('group', { name: 'Text colour', exact: true }).locator('.sw')).toHaveText(['Auto', 'Tile', 'Yellow', 'Amber', 'Pink', 'Purple', 'Turquoise', 'Green', 'Background', 'Text', 'None', 'Own']);
	await dialog.getByRole('group', { name: 'Text colour', exact: true }).getByRole('button', { name: 'Amber', exact: true }).click();
	await dialog.getByRole('group', { name: 'Transparent' }).getByRole('button', { name: 'Board' }).click();
	await expect(dialog.getByRole('group', { name: 'Background' }).getByRole('button', { name: 'None' })).toHaveAttribute('aria-pressed', 'true');
	await dialog.getByRole('group', { name: 'Transparent' }).getByRole('button', { name: 'Nothing' }).click();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string; values: { appearance?: string } } } }) => m.config.simple?.values.appearance === 'led');
	expect(made.look.background).toBe('#0b0b0a'); // a sign's black board, changeable in Tile
	// Tests want less motion: each line stands still, the next after five seconds; {fact} could not be read, so
	// its line is skipped.
	const sign = page.locator(`[data-module="${made.id}"]`).getByRole('img');
	const lines = ['JOKE: A TEST WALKS INTO A BAR.', '“I AM A TEST” – TESTER'];
	await expect(sign).toHaveAttribute('aria-label', new RegExp(`^(${lines.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`));
	const first = (await sign.getAttribute('aria-label'))!;
	await expect(sign).toHaveAttribute('aria-label', lines.find((l) => l !== first)!, { timeout: 7000 });
	await expect(sign).toHaveAttribute('aria-label', first, { timeout: 7000 });
	// Moving the tile does not start it over: it goes on with the line it was on.
	await expect(sign).toHaveAttribute('aria-label', lines.find((l) => l !== first)!, { timeout: 7000 });
	const box = (await page.locator(`[data-module="${made.id}"]`).boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 120, { steps: 8 });
	await page.mouse.up();
	await expect(page.locator('.module.moving')).toHaveCount(0);
	await expect(sign).toHaveAttribute('aria-label', lines.find((l) => l !== first)!);
	// Its dots are drawn, some lit in the palette's Secondary, all inside the tile; bigger when the tile is taller.
	const lit = await sign.locator('canvas').evaluate((c) => {
		const hex = getComputedStyle(document.documentElement).getPropertyValue('--secondary').trim();
		const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
		const d = (c as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, (c as HTMLCanvasElement).width, (c as HTMLCanvasElement).height).data;
		let n = 0;
		for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 200 && want.every((v, k) => Math.abs(d[i + k]! - v) < 40)) n++;
		return n;
	});
	expect(lit).toBeGreaterThan(50);
	const [t, c] = [(await page.locator(`[data-module="${made.id}"]`).boundingBox())!, (await sign.locator('canvas').boundingBox())!];
	expect(c.x >= t.x && c.y >= t.y && c.x + c.width <= t.x + t.width && c.y + c.height <= t.y + t.height).toBe(true);
});

test('Text appearances: a split-flap board a cell per letter, neon and typewriter letter by letter', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Text');
	await dialog.getByRole('textbox', { name: 'Name' }).fill('Gate 4\nBoarding\n\nGate 7');
	await dialog.getByLabel('Style', { exact: true }).selectOption('flap');
	await dialog.getByLabel('Next page after').fill('2');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	const mods = async () => (await (await request.get('/api/dashboard')).json()).modules as { id: string; look: { background: string }; config: { simple?: { template: string; values: Record<string, unknown> } } }[];
	await expect.poll(async () => (await mods()).find((m) => m.config.simple?.values.appearance === 'flap')?.look.background).toBe('#101012');
	const id = (await mods()).find((m) => m.config.simple?.values.appearance === 'flap')!.id;
	const tile = page.locator(`[data-module="${id}"]`);
	await expect(tile.getByRole('img', { name: 'Gate 4 Boarding' })).toBeVisible();
	await expect(tile.locator('.row')).toHaveCount(2);
	await expect(tile.locator('.row').first().locator('.cell')).toHaveCount(8); // as wide as the longest line
	await expect(tile.locator('.row').last().locator('.top span').first()).toHaveText('B'); // less motion: straight there
	// An empty line starts the next page, after Next page after; the board keeps its size.
	await expect(tile.getByRole('img', { name: 'Gate 7' })).toBeVisible({ timeout: 4000 });
	await expect(tile.locator('.row')).toHaveCount(2);
	await expect(tile.getByRole('img', { name: 'Gate 4 Boarding' })).toBeVisible({ timeout: 4000 });
	// Neon sign: one letter flickers; Typewriter: every letter its own.
	const edit = page.getByRole('dialog', { name: MODULES });
	await editModule(page, `[data-module="${id}"]`);
	await edit.getByLabel('Style', { exact: true }).selectOption('neon');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(tile.locator('.neon .flick')).toHaveCount(1);
	await editModule(page, `[data-module="${id}"]`);
	await edit.getByLabel('Style', { exact: true }).selectOption('typewriter');
	await edit.getByLabel('Scrolling').check();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(tile.locator('.typewriter .words .l')).toHaveCount(13); // first page: Gate 4, Boarding
	await expect(tile.locator('.ticker')).toHaveCount(0); // less motion (as tests want): the words stand still
});

test('Subscriptions: entered in Modules; the monthly total and the next charges', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Subscriptions');
	const list = dialog.getByRole('list', { name: 'Subscriptions' });
	await dialog.getByRole('button', { name: 'Add a subscription' }).click();
	await list.getByLabel('Name').first().fill('Spotify');
	await list.getByLabel('Name').first().press('Tab');
	await list.getByLabel('Price for Spotify').fill('119');
	await list.getByLabel('Price for Spotify').press('Tab');
	// A yearly one, charged a while ago: it rolls on to next year's date.
	await dialog.getByRole('button', { name: 'Add a subscription' }).click();
	await list.getByLabel('Name').nth(1).fill('Domain');
	await list.getByLabel('Name').nth(1).press('Tab');
	await list.getByLabel('Price for Domain').fill('1200');
	await list.getByLabel('Price for Domain').press('Tab');
	await list.getByLabel('How often for Domain').selectOption('year');
	const old = new Date(Date.now() - 40 * 86_400_000).toLocaleDateString('sv-SE');
	await list.getByLabel('Charge date for Domain').fill(old);
	await list.getByLabel('Charge date for Domain').press('Tab');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'bills');
	const tile = page.locator(`[data-module="${made.id}"]`);
	// 119 a month and 1200 a year: 219 kr a month.
	await expect(tile.locator('.month')).toHaveText(/^219\s?kr \/ month$/);
	await expect(tile.locator('.year')).toContainText('2 subscriptions');
	const rows = tile.getByRole('list', { name: 'Next charges' }).getByRole('listitem');
	await expect(rows.first()).toContainText('Spotify');
	await expect(rows.first()).toContainText('today');
	await expect(rows.first()).toHaveClass(/soon/);
	await expect(rows.nth(1)).toContainText('Domain');
	await expect(rows.nth(1)).not.toHaveClass(/soon/);
});

test('QR handoff: a link pasted on the tile shows as a QR code, kept; Clear empties it', async ({ page, request }) => {
	const dialog = await addOfType(page, 'QR handoff');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'qr');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.getByText('Paste a link and point your phone’s camera at the code.')).toBeVisible();
	await tile.getByLabel('Link to show as a QR code').fill('https://gro.se/a-long-page?x=1');
	const code = tile.getByRole('img', { name: 'QR code for https://gro.se/a-long-page?x=1' });
	await expect(code).toBeVisible();
	// Square, and dark squares drawn on a light plate.
	const box = (await code.boundingBox())!;
	expect(Math.abs(box.width - box.height)).toBeLessThan(1);
	expect(await code.locator('path').getAttribute('d')).toMatch(/^M\d+ \d+h1v1h-1z/);
	await page.waitForTimeout(600);
	await page.reload();
	await expect(code).toBeVisible();
	await tile.getByRole('button', { name: 'Clear' }).click();
	await expect(code).toHaveCount(0);
});

test('Converter: currencies at the day’s rates, swapped; units, temperature too; all kept', async ({ page, request }) => {
	await page.route('**/api/data?url=*', (route) => route.fulfill({ json: { amount: 1, base: 'EUR', date: '2026-10-06', rates: { SEK: 11, USD: 1.1 } } }));
	const dialog = await addOfType(page, 'Converter');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'converter');
	const tile = page.locator(`[data-module="${made.id}"]`);
	const result = tile.getByLabel('Result');
	// 100 EUR at 11 SEK a euro.
	await expect(result).toHaveText('1,100.00');
	await expect(tile.getByText('1 EUR = 11 SEK · ECB, 6 Oct')).toBeVisible();
	await tile.getByLabel('Amount').fill('22');
	await tile.getByRole('button', { name: 'Swap' }).click();
	await expect(tile.getByLabel('From currency')).toHaveValue('SEK');
	await expect(result).toHaveText('2.00');
	// The last used currencies come first in both lists.
	await tile.getByLabel('To currency').selectOption('USD');
	await expect(tile.getByLabel('From currency').locator('optgroup').first().locator('option')).toHaveText(['USD', 'SEK', 'EUR']);
	await tile.getByLabel('To currency').selectOption('EUR');
	// Units: 100 °F in °C.
	await tile.getByRole('group', { name: 'Convert' }).getByRole('button', { name: 'Units' }).click();
	await tile.getByLabel('Kind of unit').selectOption('temperature');
	await tile.getByLabel('Amount').fill('212');
	await expect(result).toHaveText('100');
	await page.waitForTimeout(600);
	await page.reload();
	await expect(result).toHaveText('100');
	await expect(tile.getByLabel('Kind of unit')).toHaveValue('temperature');
	// Each kind keeps its last pair of units; each mode its own amount.
	await tile.getByLabel('Kind of unit').selectOption('length');
	await tile.getByLabel('To unit').selectOption('m');
	await tile.getByLabel('Kind of unit').selectOption('temperature');
	await tile.getByLabel('Kind of unit').selectOption('length');
	await expect(tile.getByLabel('From unit')).toHaveValue('in');
	await expect(tile.getByLabel('To unit')).toHaveValue('m');
	await expect(tile.getByLabel('Amount')).toHaveValue('212');
	await tile.getByRole('group', { name: 'Convert' }).getByRole('button', { name: 'Currency' }).click();
	await expect(tile.getByLabel('Amount')).toHaveValue('22');
	await tile.getByRole('group', { name: 'Convert' }).getByRole('button', { name: 'Units' }).click();
	// Percent: VAT added and taken out, 30 % off; kept.
	await tile.getByRole('group', { name: 'Convert' }).getByRole('button', { name: '%' }).click();
	await tile.getByLabel('Amount').fill('849');
	await tile.getByLabel('Percent').fill('25');
	await expect(tile.getByRole('button', { name: /^\+ 25 %/ })).toContainText('1,061.25');
	await expect(tile.getByRole('button', { name: /25 % taken out/ })).toContainText('679.20');
	await tile.getByLabel('Percent').fill('30');
	await expect(tile.getByRole('button', { name: /^− 30 %/ })).toContainText('594.30');
	await page.waitForTimeout(600);
	await page.reload();
	await expect(tile.getByLabel('Percent')).toHaveValue('30');
});

test('stil (was QuickKit, Design tools): its cards, two to a row when there is room; ratio, px to rem, a type scale; fonts at weights, kept; CSS for shadow, easing and animation', async ({ page, request, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const dialog = await addOfType(page, 'style');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'designtools');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await tile.getByRole('button', { name: 'style' }).click();
	const tool = page.getByRole('dialog', { name: 'style' });
	const clip = () => page.evaluate(() => navigator.clipboard.readText());
	// Every tool at once, as cards with titles: no tabs.
	const sizes = tool.getByRole('region', { name: 'Sizes and fonts' }), css = tool.getByRole('region', { name: 'CSS', exact: true });
	await expect(sizes.locator('.card > h3')).toHaveText(['Aspect ratio', 'px ↔ rem', 'Type scale', 'Fonts']);
	await expect(css.locator('.card > h3')).toHaveText(['Shadow', 'Gradient', 'Easing', 'Animation']);
	// Ratio & scale.
	await tool.getByLabel('Width', { exact: true }).fill('1080');
	await tool.getByLabel('Height', { exact: true }).fill('1350');
	await expect(tool.getByLabel('Ratio', { exact: true })).toHaveText('4:5');
	await tool.getByRole('group', { name: 'Ready ratios' }).getByRole('button', { name: '16:9' }).click();
	await expect(tool.getByLabel('Height', { exact: true })).toHaveValue('608');
	await tool.getByLabel('Pixels', { exact: true }).fill('20');
	await expect(tool.getByLabel('Rem', { exact: true })).toHaveValue('1.25');
	await tool.locator('.card', { hasText: 'Type scale' }).getByRole('button', { name: 'Copy CSS' }).click();
	expect(await clip()).toContain('--step-0: 1rem; /* 16px */');
	// Fonts: a font and a weight; the font pair is kept for next time.
	await tool.getByLabel('Headline font').selectOption('Lora');
	await tool.getByLabel('Headline weight').selectOption('400');
	await expect(tool.getByLabel('Headline text')).toHaveCSS('font-family', /Lora/);
	await expect(tool.getByLabel('Headline text')).toHaveCSS('font-weight', '400');
	await tool.locator('.card', { hasText: 'Shuffle' }).getByRole('button', { name: 'Copy CSS' }).click();
	expect(await clip()).toContain('family=Lora:wght@400&family=Inter:wght@400');
	// CSS: a shadow; a ready curve, nudged by keyboard; an animation and its AI prompt.
	const shadow = tool.getByRole('region', { name: 'Shadow' });
	await shadow.getByLabel('Across').fill('12');
	await expect(shadow.getByLabel('Shadow CSS')).toContainText('box-shadow: 12px 10px 30px -6px');
	await expect(shadow.locator('.switch .track')).toHaveCSS('width', /^(3\d|4\d)px$/); // a real switch, not a long line
	const easing = tool.getByRole('region', { name: 'Easing' });
	await easing.getByRole('group', { name: 'Ready curves' }).getByRole('button', { name: 'ease-in', exact: true }).click();
	await expect(easing.getByLabel('Easing CSS')).toHaveText('transition: transform 600ms cubic-bezier(0.42, 0, 1, 1);');
	await easing.getByRole('slider', { name: 'Second handle' }).press('ArrowUp');
	await expect(easing.getByLabel('Easing CSS')).toHaveText('transition: transform 600ms cubic-bezier(0.42, 0, 1, 1.02);');
	const animation = tool.getByRole('region', { name: 'Animation' });
	await animation.getByRole('group', { name: 'Animations' }).getByRole('button', { name: 'Pop' }).click();
	await expect(animation.getByLabel('Animation CSS')).toContainText('@keyframes pop {');
	await animation.getByRole('button', { name: 'Copy AI prompt' }).click();
	expect(await clip()).toMatch(/^Add this to my project: a "Pop" animation/);
	await page.keyboard.press('Escape');
	await expect(tool).toBeHidden();
	await page.waitForTimeout(600);
	const values = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === made.id).config.simple.values;
	expect(values.head).toBe('Lora');
});

test('New module: categories down the left, one at a time, each alphabetical; a search over every kind (2026-10-29)', async ({ page }) => {
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const add = page.getByRole('dialog', { name: MODULES });
	const cats = add.getByRole('group', { name: 'Categories' });
	const type = add.getByRole('group', { name: 'Type' });
	await expect(cats.getByRole('button')).toHaveText(['Basics9', 'Today7', 'Creative8', 'Home Lab15', 'Tools & fun8', 'Media5', 'My modules1']);
	await expect(type.getByRole('button')).toHaveText(['Bookmark', 'Dashboards', 'Folder', 'Icon / Logo / Pic', 'Note', 'Search', 'Settings', 'Text', 'Theme switch']); // Basics first
	await cats.getByRole('button', { name: /Home Lab/ }).click();
	await expect(type.getByRole('button')).toHaveText(['Backups', 'Disk Monitor', 'Docker', 'Downloads', 'GitHub', 'Home Assistant', 'Immich', 'Jellyfin', 'Network Monitor', 'Nextcloud', 'Pi-hole', 'Ports', 'Speed test', 'System Monitor', 'Uptime Kuma']);
	// The search looks through every kind: names, what each does, older names.
	await add.getByLabel('Search kinds').fill('colour');
	await expect(type.getByRole('button', { name: 'palette' })).toHaveAttribute('title', /^A palette tool/); // shown when the pointer rests on it
	await add.getByLabel('Search kinds').fill('färg');
	await expect(type.getByRole('button')).toHaveText(['palette']);
	await add.getByLabel('Search kinds').fill('zzz');
	await expect(type).toContainText('No kind of module matches');
	// Four square cards in a row (owner, 2026-10-29): the fifth starts the next row; wider than the settings side; the
	// window one size whatever the category.
	await add.getByLabel('Search kinds').fill('');
	await cats.getByRole('button', { name: /Basics/ }).click();
	const wide = (await add.boundingBox())!.width;
	const boxes = await type.getByRole('button').evaluateAll((bs) => bs.slice(0, 5).map((b) => b.getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.width), Math.round(r.height)]));
	expect(new Set(boxes.slice(0, 4).map((b) => b[0])).size).toBe(1);
	expect(boxes[4]![0]).toBeGreaterThan(boxes[0]![0]!);
	expect(boxes[0]![1]).toBe(boxes[0]![2]); // square
	const size = async () => { const b = (await add.boundingBox())!; return [Math.round(b.width), Math.round(b.height)]; };
	const basics = await size();
	await cats.getByRole('button', { name: /Media/ }).click();
	expect(await size()).toEqual(basics);
	await pickType(add, 'Clock');
	await expect.poll(async () => (await add.boundingBox())!.width).toBeLessThan(wide);
});
test('New module: a click turns to the kind\'s settings and Type turns back; a double click places it as it starts', async ({ page }) => {
	await (await openMenu(page)).getByRole('button', { name: 'New module' }).click();
	const add = page.getByRole('dialog', { name: MODULES });
	const type = add.getByRole('group', { name: 'Type' });
	await pickType(add, 'Clock');
	await expect(type).toBeHidden(); // the other side: only the Clock's settings
	await expect(add.getByLabel('Name', { exact: true })).toBeVisible();
	await add.getByRole('button', { name: 'Type', exact: true }).click();
	await expect(type).toBeVisible();
	await expect(add.getByLabel('Name', { exact: true })).toBeHidden();
	await expect(add.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
	const before = await page.locator('[data-module]').count();
	await pickType(add, 'Dice', 'dblclick');
	await expect(add).toBeHidden();
	await expect(page.locator('[data-module]')).toHaveCount(before + 1);
	await expect.poll(async () => (await (await page.request.get('/api/dashboard')).json()).modules.filter((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'dice').length).toBe(1);
});

test('a new Text is as large as its words at its text size', async ({ page }) => {
	const { unit } = await unitGrid(page);
	const make = async (words: string, size: number) => {
		const dialog = await addOfType(page, 'Text');
		await dialog.getByLabel('Name', { exact: true }).fill(words);
		await dialog.getByRole('group', { name: 'Text size' }).getByRole('button', { name: 'Fixed' }).click();
		await dialog.getByLabel('Size', { exact: true }).fill(String(size));
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog).toBeHidden();
		await expect(page.locator('.module.moving')).toHaveCount(0);
		return (await page.locator('[data-module]').filter({ hasText: words }).boundingBox())!;
	};
	const short = await make('Hi', 32);
	const long = await make('Good morning, Stockholm', 32);
	const big = await make('Big', 96);
	expect(long.width).toBeGreaterThan(short.width * 3); // grows with its words
	expect(big.height).toBeGreaterThan(short.height * 1.8); // and with its size
	expect(Math.round(short.height / unit)).toBeGreaterThanOrEqual(2);
});

test('News (was RSS Feed): topics match whole phrases (words left out, a kind of site), shown as cards in Timeline, Sections and Front page', async ({ page, request }) => {
	const asked: string[] = [];
	// Times that are today and yesterday whenever the test runs: minutes ago, and two hours before midnight.
	const minutes = (m: number) => Date.now() - m * 60_000;
	const yesterday = new Date().setHours(0, 0, 0, 0) - 2 * 3600_000;
	const item = (title: string, source: string, at: number) =>
		`<item><title>${title} - ${source}</title><link>https://news.example/${encodeURIComponent(title)}</link><pubDate>${new Date(at).toUTCString()}</pubDate><source url="https://www.${source.toLowerCase()}.com">${source}</source></item>`;
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		asked.push(url);
		const items = url.includes('Manchester United')
			? [item('Manchester United 2-1 Chelsea', 'BBC', yesterday), item('Visit Manchester this autumn', 'Travel', minutes(1)), item('Manchester United sign a striker', 'Sky', minutes(1)), item('Manchester United women win again', 'Sky', minutes(3))]
			: [item('The National share new song', 'Pitchfork', minutes(2)), item('The National in 2019', 'NME', minutes(60 * 24 * 400))];
		route.fulfill({ contentType: 'application/rss+xml', body: `<rss><channel><title>News</title>${items.join('')}</channel></rss>` });
	});
	const dialog = await addOfType(page, 'News');
	await dialog.getByLabel('New topic').fill('Manchester United');
	await dialog.getByLabel('New topic').press('Enter');
	await dialog.getByLabel('Add to leave out').fill('women');
	await dialog.getByLabel('Add to leave out').press('Enter');
	await dialog.getByLabel('New topic').fill('The National');
	await dialog.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(dialog.getByLabel('Search in').locator('option')).toHaveCount(12); // All news and eleven kinds of site
	await dialog.getByLabel('Search in').selectOption({ label: 'Music' });
	await dialog.getByRole('button', { name: 'Remove Sweden' }).click();
	await dialog.getByRole('button', { name: 'Remove United States' }).click();
	const topics = dialog.getByRole('list', { name: 'Topics' });
	await expect(topics.locator('.head')).toHaveText([/Manchester United\s*not women\s*2 this month/, /The National\s*Music\s*1 this month/]);
	expect(asked.some((u) => u.includes('"The National" (site:pitchfork.com OR '))).toBe(true);
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const dash = await (await request.get('/api/dashboard')).json();
	const made = dash.modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'feed');
	expect(made.config.simple.values.countries).toBe('GB');
	const tile = page.locator(`[data-module="${made.id}"]`);
	// Timeline: Today, then Yesterday; newest first, each a card with its topic.
	await expect(tile.locator('.cap')).toHaveText(['Today', 'Yesterday']);
	await expect(tile.locator('li .title')).toHaveText(['Manchester United sign a striker', 'The National share new song', 'Manchester United 2-1 Chelsea']);
	await expect(tile.locator('li .topic')).toHaveText(['Manchester United', 'The National', 'Manchester United']);
	await expect(tile.locator('li a').first()).toHaveAttribute('target', '_blank');

	// Sections and Front page.
	const set = async (style: string) => {
		const d = await (await request.get('/api/dashboard')).json();
		d.modules.find((m: { id: string }) => m.id === made.id).config.simple.values.style = style;
		await request.put('/api/dashboard', { data: d });
		await page.reload();
	};
	await set('sections');
	await expect(tile.locator('.cap .name')).toHaveText(['Manchester United', 'The National']);
	await expect(tile.locator('.cap .n')).toHaveText(['2', '1']);
	await set('front');
	await expect(tile.locator('li.wide .title')).toHaveText('Manchester United sign a striker');
	await expect(tile.locator('li:not(.wide) .title')).toHaveText(['The National share new song', 'Manchester United 2-1 Chelsea']);
	await expect(tile.locator('li:not(.wide) time').first()).toHaveText('2m');
});

test('Dashboards tile: Button colour colours every button (a palette colour or Own), over their own colours; the one shown is ringed, not filled', async ({ page, request }) => {
	// Home has a colour of its own (its ✎): Button colour still colours it, in this tile.
	expect((await request.patch('/api/dashboards', { data: { id: 'home', colour: 'primary' } })).ok()).toBe(true);
	await page.reload();
	const dialog = await addOfType(page, 'Dashboards');
	await dialog.getByRole('group', { name: 'Button colour' }).getByRole('button', { name: 'Amber', exact: true }).click();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	const home = page.getByRole('navigation', { name: 'Dashboards' }).locator('.pill').first();
	const secondary = await page.evaluate(() => {
		const i = document.createElement('i');
		i.style.color = getComputedStyle(document.documentElement).getPropertyValue('--secondary');
		document.body.append(i);
		const c = getComputedStyle(i).color;
		i.remove();
		return c;
	});
	await expect(home).toHaveCSS('background-color', secondary);
	expect(await home.evaluate((e) => getComputedStyle(e).boxShadow)).toContain('inset'); // the one shown: ringed
});

test('several dashboards: made from the Dashboards tile, each with its own look; the menu and Alt+1 switch; renamed, deleted; the extension sees them', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Dashboards');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	const nav = () => page.getByRole('navigation', { name: 'Dashboards' });
	await expect(nav().getByRole('button', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page');
	const radius = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--radius-lg'));
	const homeRadius = await radius();

	// How many dashboards: set in Edit (no + New). One more: empty, with this look and a Dashboards tile of its own.
	const editTile = async () => {
		await nav().click({ button: 'right', position: { x: 5, y: 5 } });
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
		return page.getByRole('dialog', { name: MODULES });
	};
	await expect(nav().getByRole('button', { name: '+ New' })).toHaveCount(0);
	let edit = await editTile();
	await expect(edit.getByLabel('Dashboards', { exact: true })).toHaveText('1');
	await edit.getByRole('button', { name: 'More' }).click();
	// Each dashboard a card in Edit (owner, 2026-10-19: no pencil on the buttons); the new one named there, then Save.
	await expect(nav().getByRole('button', { name: /^Change / })).toHaveCount(0);
	const card = (name: string) => edit.locator('details.dash', { hasText: name });
	await expect(edit.locator('details.dash')).toHaveCount(2);
	await card('Dashboard 2').locator('summary').click();
	await card('Dashboard 2').getByLabel('Name of Dashboard 2').fill('Work');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(nav().getByRole('button', { name: 'Work', exact: true })).toBeVisible();
	// Shown at its own address.
	await nav().getByRole('button', { name: 'Work', exact: true }).click();
	await expect(page).toHaveURL(/\/\?d=work$/);
	await expect(nav().getByRole('button', { name: 'Work', exact: true })).toHaveAttribute('aria-current', 'page');
	await expect(page.locator('[data-module]')).toHaveCount(1);
	// The buttons fill the tile: two in a row share its width.
	const widths = await nav().locator('.pill').evaluateAll((ps) => ps.map((p) => p.getBoundingClientRect().width));
	const navWidth = await nav().evaluate((n) => n.getBoundingClientRect().width);
	expect(widths[0]! + widths[1]!).toBeGreaterThan(navWidth - 10);

	// Switching set in Edit on this dashboard's tile is one for all: Home's tile gets it too (so it slides back).
	edit = await editTile();
	await edit.getByLabel('Switching', { exact: true }).selectOption('slide');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	const homeTile = async () => ((await (await request.get('/api/dashboard?d=home')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'dashboards').config.simple.values.animation);
	await expect.poll(homeTile).toBe('slide');

	// Quick: a dashboard already seen shows at once (reduced motion: no animation to wait for).
	const t0 = Date.now();
	await nav().getByRole('button', { name: 'Home', exact: true }).click();
	await expect(nav().getByRole('button', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page');
	await nav().getByRole('button', { name: 'Work', exact: true }).click();
	await expect(nav().getByRole('button', { name: 'Work', exact: true })).toHaveAttribute('aria-current', 'page');
	expect(Date.now() - t0).toBeLessThan(1500);
	// The first addresses ("/d/<id>") still lead there.
	await page.goto('/d/work');
	await expect(page).toHaveURL(/\/\?d=work$/);

	// Its own look: rounder corners here, Home keeps its own.
	const settings = await openSettings(page);
	await settings.getByLabel('Corners', { exact: true }).fill('20');
	await page.keyboard.press('Escape');
	await expect.poll(radius).toBe('24px');
	const menu = await openMenu(page);
	await expect(menu.getByRole('button', { name: /^Work/ })).toHaveAttribute('aria-current', 'page');
	await menu.getByRole('button', { name: /^Home/ }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect.poll(radius).toBe(homeRadius);
	await page.keyboard.press('Alt+2');
	await expect(page).toHaveURL(/\/\?d=work$/);
	await expect.poll(radius).toBe('24px');

	// The one shown is filled with the tile's own accent (a palette colour), not a mix.
	const pill = nav().locator('.pill.on');
	const accent = await nav().evaluate((n) => getComputedStyle(n).getPropertyValue('--accent-fill').trim());
	expect(await pill.evaluate((p) => getComputedStyle(p).backgroundColor)).toBe(await page.evaluate((c) => { const d = document.createElement('div'); d.style.color = c; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; }, accent));

	// Each animation switches for real when motion is allowed (the tests otherwise ask for reduced motion).
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const made = (await (await request.get('/api/dashboard?d=work')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'dashboards');
	for (const animation of ['slide', 'fade', 'pop', 'none', 'grow']) {
		for (const [to, url] of [['Home', /\/$/], ['Work', /\/\?d=work$/]] as const) {
			const d = await (await request.get(`/api/dashboard?d=${to === 'Home' ? 'home' : 'work'}`)).json();
			const m = d.modules.find((x: { config: { simple?: { template: string } } }) => x.config.simple?.template === 'dashboards');
			if (m) (m.config.simple.values.animation = animation), await request.put('/api/dashboard', { data: d });
		}
		await page.reload();
		await nav().getByRole('button', { name: 'Home', exact: true }).click();
		await expect(page).toHaveURL(/\/$/);
		await nav().getByRole('button', { name: 'Work', exact: true }).click();
		await expect(page).toHaveURL(/\/\?d=work$/);
		await expect.poll(() => page.evaluate(() => document.documentElement.dataset.switch ?? '')).toBe('');
	}
	expect(made).toBeTruthy();
	await page.emulateMedia({ reducedMotion: 'reduce' });

	// Design options in Edit: Squares, Bold for the one shown, no + New.
	const work = await (await request.get('/api/dashboard?d=work')).json();
	Object.assign(work.modules.find((x: { config: { simple?: { template: string } } }) => x.config.simple?.template === 'dashboards').config.simple.values, { style: 'squares', current: 'bold' });
	await request.put('/api/dashboard', { data: work });
	await page.reload();
	await expect(nav()).toHaveClass(/squares/);
	await expect(nav()).toHaveClass(/bold/);
	// Squares are square, as big as fit.
	const box = (await nav().locator('.pill').first().boundingBox())!;
	expect(Math.abs(box.width - box.height)).toBeLessThan(1.5);

	// The extension can save into it.
	const places = await (await request.get('/api/places')).json();
	expect(places).toContainEqual({ path: ['@work'], title: 'Work', depth: 0 });
	await request.post('/api/bookmark', { data: { url: 'https://example.org', title: 'Saved to Work', path: ['@work'] } });
	expect((await (await request.get('/api/dashboard?d=work')).json()).modules).toHaveLength(2);

	// Renamed, given an icon and a colour (a module colour, its text worked out) in its card; the tile keeps its size.
	const tileBox = (await nav().boundingBox())!;
	edit = await editTile();
	await card('Work').locator('summary').click();
	await card('Work').getByLabel('Name of Work').fill('Job');
	await card('Job').getByRole('group', { name: 'Icon of Job' }).getByRole('button', { name: 'palette' }).click();
	await card('Job').getByRole('group', { name: 'Colour', exact: true }).getByRole('button', { name: 'Amber', exact: true }).click();
	await card('Job').getByRole('group', { name: 'Show for Job' }).getByRole('button', { name: 'Icon', exact: true }).click(); // the icon only
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(nav().getByRole('button', { name: 'Job', exact: true }).locator('svg')).toHaveCount(1);
	await expect(nav().getByRole('button', { name: 'Job', exact: true }).locator('.name')).toHaveCount(0);
	await page.waitForTimeout(800);
	expect(await nav().boundingBox()).toEqual(tileBox);
	expect((await (await request.get('/api/dashboards')).json()).find((d: { id: string }) => d.id === 'work')).toMatchObject({ name: 'Job', icon: 'palette', colour: 'secondary', show: 'icon' });
	// Deleted from its card on Save (asked first): back to Home, gone from the list.
	edit = await editTile();
	await card('Job').locator('summary').click();
	await card('Job').getByRole('button', { name: 'Delete' }).click();
	await expect(card('Job')).toContainText('Deleted on Save');
	await edit.getByRole('button', { name: 'Save' }).click();
	await answer(page, 'Delete');
	await expect(page).toHaveURL(/\/$/);
	await expect(nav().getByRole('button', { name: 'Job', exact: true })).toHaveCount(0);
	expect((await request.get('/api/dashboard?d=work')).status()).toBe(404);

	// Fewer in Edit: the last ones go, after asking.
	edit = await editTile();
	await edit.getByRole('button', { name: 'More' }).click();
	await edit.getByRole('button', { name: 'More' }).click();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(nav().locator('.pill')).toHaveCount(3);
	edit = await editTile();
	await expect(edit.getByLabel('Dashboards', { exact: true })).toHaveText('3');
	await edit.getByRole('button', { name: 'Fewer' }).click();
	await edit.getByRole('button', { name: 'Fewer' }).click();
	await edit.getByRole('button', { name: 'Save' }).click();
	await answer(page, 'Delete');
	await expect(nav().locator('.pill')).toHaveCount(1);
});

test('LAN drop: text and a file from the tile, the phone page sees them and sends back; Phone shows the QR code; × removes', async ({ page, request, context }) => {
	for (const d of (await (await request.get('/api/drops')).json()).drops) await request.delete(`/api/drops/${d.id}`, { headers: { 'content-type': 'application/json' } });
	const dialog = await addOfType(page, 'LAN drop');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'landrop');
	const tile = page.locator(`[data-module="${made.id}"]`);

	await tile.getByLabel('Text to send').fill('The Wi-Fi password is on the fridge');
	await tile.getByRole('button', { name: 'Send', exact: true }).click();
	await tile.getByLabel('Files to send').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello from the desktop') });
	const rows = tile.getByRole('list', { name: 'Drops' }).locator('li');
	await expect(rows).toHaveCount(2);
	await expect(rows.first()).toContainText('note.txt');
	await expect(rows.first()).toContainText('From the desktop · 22 B · gone in 24 h');
	const href = (await rows.first().getByRole('link', { name: 'Save' }).getAttribute('href'))!;
	expect(await (await request.get(href)).text()).toBe('hello from the desktop');

	await tile.getByRole('button', { name: 'Phone' }).click();
	await expect(tile.getByRole('img', { name: /QR code for http.*\/drop$/ })).toBeVisible();
	await tile.getByRole('button', { name: 'Back to drops' }).click();

	// The phone page: what the desktop sent, and text back.
	const phone = await context.newPage();
	await phone.setViewportSize({ width: 390, height: 844 });
	await phone.goto('/drop');
	await expect(phone.getByRole('list', { name: 'Drops' }).locator('li')).toHaveCount(2);
	await phone.getByLabel('Text to send').fill('Bought milk');
	await phone.getByRole('button', { name: 'Send text' }).click();
	await expect(phone.getByRole('status')).toHaveText('Text sent to gro');
	await phone.close();

	await page.reload();
	await expect(rows.first()).toContainText('Bought milk');
	await expect(rows.first()).toContainText('From the phone');
	await rows.first().getByRole('button', { name: /^Delete/ }).click();
	await expect(rows).toHaveCount(2);
});

test('Ports: the server’s container ports with Close (asked first) and Start, this machine’s ports with Close for own programs, and Is port … free?', async ({ page, request }) => {
	const actions: unknown[] = [];
	await page.route('**/api/ports**', (route) => {
		if (route.request().method() === 'POST') return actions.push(route.request().postDataJSON()), route.fulfill({ json: { ok: true } });
		return route.fulfill({
			json: {
				problem: '',
				docker: [
					{ port: 443, proto: 'tcp', target: 443, local: false, container: 'nextcloud', id: 'aaaaaaaaaaaa', stopped: false, icon: null, guard: false },
					{ port: 2375, proto: 'tcp', target: 2375, local: true, container: 'docker-proxy', id: 'bbbbbbbbbbbb', stopped: false, icon: null, guard: true },
					{ port: 8081, proto: 'tcp', target: 8080, local: false, container: 'old-app', id: 'cccccccccccc', stopped: true, icon: null, guard: false }
				],
				host: { name: 'desktop', ports: [{ port: 53, local: true, program: '', pid: null }, { port: 7272, local: false, program: 'python3', pid: 4242 }] }
			}
		});
	});
	const settings = await openSettings(page);
	const form = settings.getByRole('form', { name: 'Add a connection' });
	await form.getByRole('combobox').first().selectOption({ label: 'Docker' });
	await form.getByLabel('Address').fill('192.168.1.2:2375');
	await form.getByRole('button', { name: 'Add' }).click();
	await expect(settings.getByRole('list', { name: 'Connections' }).locator('li')).toHaveCount(1);
	await page.keyboard.press('Escape');

	const dialog = await addOfType(page, 'Ports');
	await dialog.getByLabel('Docker', { exact: true }).selectOption({ index: 1 });
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'ports');
	const tile = page.locator(`[data-module="${made.id}"]`);
	const server = tile.getByRole('list', { name: 'Server ports' }).locator('li');
	await expect(server.locator('.port')).toHaveText(['443', '2375', '8081']);
	await expect(server.nth(1).getByRole('button', { name: 'Close' })).toHaveCount(0); // the proxy cannot be closed
	const mine = tile.getByRole('list', { name: 'This machine\'s ports' }).locator('li');
	await expect(mine.locator('.name')).toHaveText(['probably DNSsystemonly here', 'python3']);
	await expect(mine.first().getByRole('button', { name: 'Close' })).toHaveCount(0); // a system program: no Close

	// Named by the owner: the name replaces the guess, is kept, and answers Is port … free?.
	await mine.first().getByRole('button', { name: 'Rename' }).click();
	await tile.getByLabel('Name for this port').fill('Pi-hole DNS forward');
	await tile.getByLabel('Name for this port').press('Enter');
	await expect(mine.first().locator('.name')).toHaveText('Pi-hole DNS forwardonly here');
	await tile.getByLabel('Is this port free?').fill('53');
	await expect(tile.getByText('Port 53 is used by Pi-hole DNS forward.')).toBeVisible();
	await tile.getByLabel('Is this port free?').fill('');

	await tile.getByLabel('Is this port free?').fill('443');
	await expect(tile.getByText('Port 443 is used by nextcloud.')).toBeVisible();
	await tile.getByLabel('Is this port free?').fill('8081');
	await expect(tile.getByText('Port 8081 is free, but old-app wants it when started.')).toBeVisible();

	await server.first().getByRole('button', { name: 'Close' }).click();
	await answer(page, 'Stop container');
	await server.nth(2).getByRole('button', { name: 'Start' }).click();
	await mine.nth(1).getByRole('button', { name: 'Close' }).click();
	await answer(page, 'End program');
	await expect.poll(() => actions).toEqual([
		{ c: made.config.simple.values.connection, id: 'aaaaaaaaaaaa', action: 'stop' },
		{ c: made.config.simple.values.connection, id: 'cccccccccccc', action: 'start' },
		{ action: 'end', port: 7272, pid: 4242 }
	]);
});

test('Nextcloud: storage, recent files, server health and notifications, each switched in Edit; a part that fails says why', async ({ page, request }) => {
	let asked = '';
	await page.route('**/api/nextcloud?**', (route) => {
		asked = new URL(route.request().url()).searchParams.get('parts') ?? '';
		return route.fulfill({
			json: {
				storage: { used: 412e9, total: 1e12 },
				recent: [{ name: 'cat.jpg', path: '/Photos/cat.jpg', modified: Date.now() - 3600_000, link: 'https://cloud.example/f/99' }],
				notes: [{ id: 1, app: 'files_sharing', subject: 'Anna shared a file', message: '', time: Date.now() - 600_000, link: '' }],
				errors: { health: 'Only a Nextcloud admin can see this.' }
			}
		});
	});
	const settings = await openSettings(page);
	const form = settings.getByRole('form', { name: 'Add a connection' });
	await form.getByRole('combobox').first().selectOption({ label: 'Nextcloud' });
	await form.getByLabel('Address').fill('https://cloud.example');
	await form.getByLabel('Key').fill('alex:app-pass');
	await form.getByRole('button', { name: 'Add' }).click();
	await expect(settings.getByRole('list', { name: 'Connections' }).locator('li')).toHaveCount(1);
	await page.keyboard.press('Escape');

	const dialog = await addOfType(page, 'Nextcloud');
	await dialog.getByLabel('Nextcloud', { exact: true }).selectOption({ label: 'Nextcloud' });
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'nextcloud');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await expect(tile.locator('h4')).toHaveText(['Storage', 'Recent files', 'Server', 'Notifications']);
	expect(asked).toBe('storage,recent,health,notes');
	await expect(tile.locator('.big')).toContainText('412');
	await expect(tile.getByRole('img', { name: '41 % used' })).toBeVisible();
	await expect(tile.getByRole('link', { name: /cat\.jpg/ })).toHaveAttribute('href', 'https://cloud.example/f/99');
	await expect(tile.getByText('Only a Nextcloud admin can see this.')).toBeVisible();
	await expect(tile.getByText('Anna shared a file')).toBeVisible();

	// Switched off in Edit: not shown, not asked for.
	const d = await (await request.get('/api/dashboard')).json();
	Object.assign(d.modules.find((m: { id: string }) => m.id === made.id).config.simple.values, { health: false, notes: false });
	await request.put('/api/dashboard', { data: d });
	await page.reload();
	await expect(tile.locator('h4')).toHaveText(['Storage', 'Recent files']);
	expect(asked).toBe('storage,recent');
});

test('Home Assistant: a connection with a token, things picked in Edit, readings shown, a light switched', async ({ page, request }) => {
	const things = [
		{ id: 'light.desk', name: 'Desk lamp', state: 'on', unit: '', switchable: true },
		{ id: 'sensor.office_temp', name: 'Office temperature', state: '21.43', unit: '°C', switchable: false },
		{ id: 'switch.coffee', name: 'Coffee plug', state: 'off', unit: '', switchable: true }
	];
	const switched: unknown[] = [];
	await page.route('**/api/homeassistant**', async (route) => {
		if (route.request().method() === 'POST') return switched.push(route.request().postDataJSON()), route.fulfill({ json: { ok: true } });
		const e = new URL(route.request().url()).searchParams.get('e');
		return route.fulfill({ json: e ? e.split(',').map((id) => things.find((t) => t.id === id)) : things });
	});
	const settings = await openSettings(page);
	const form = settings.getByRole('form', { name: 'Add a connection' });
	await form.getByRole('combobox').first().selectOption({ label: 'Home Assistant' });
	await expect(form.getByLabel('Address')).toHaveAttribute('placeholder', 'http://192.168.1.2:8123');
	await form.getByLabel('Address').fill('192.168.1.2:8123');
	await form.getByLabel('Key').fill('a-test-token');
	await form.getByRole('button', { name: 'Add' }).click();
	await expect(settings.getByRole('list', { name: 'Connections' }).locator('li')).toHaveCount(1);
	await page.keyboard.press('Escape');

	const dialog = await addOfType(page, 'Home Assistant');
	await dialog.getByLabel('Home Assistant', { exact: true }).selectOption({ label: 'Home Assistant' });
	await dialog.getByLabel('Search things').fill('office');
	await expect(dialog.getByRole('list', { name: 'Things' }).locator('li')).toHaveCount(1);
	await dialog.getByLabel('Show Office temperature').check();
	await dialog.getByLabel('Search things').fill('');
	await dialog.getByLabel('Show Desk lamp').check();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'homeassistant');
	const tile = page.locator(`[data-module="${made.id}"]`);
	// In the order picked: the reading rounded, with its unit; the light as a switch.
	await expect(tile.locator('.row .name')).toHaveText(['Office temperature', 'Desk lamp']);
	await expect(tile.locator('.row .value')).toHaveText(['21.4 °C']);
	await tile.getByLabel('Desk lamp').uncheck();
	await expect.poll(() => switched).toEqual([{ c: made.config.simple.values.connection, id: 'light.desk', on: false }]);
});

test('Uptime Kuma: a status page connection, then the monitors as List (uptime, latest checks), Icons and Summary', async ({ page, request }) => {
	const beats = (n: number, last = 'up') => [...Array(n - 1).fill('up'), last];
	await page.route('**/api/uptimekuma?**', (route) =>
		route.fulfill({
			json: {
				title: 'Home',
				monitors: [
					{ id: 1, name: 'Jellyfin', group: 'Services', state: 'up', beats: beats(30), uptime: 0.9931, ping: 12, message: '', icon: 'jellyfin' },
					{ id: 2, name: 'Nextcloud', group: 'Services', state: 'down', beats: beats(30, 'down'), uptime: 0.962, ping: null, message: 'timeout', icon: 'nextcloud' },
					{ id: 3, name: 'Router', group: 'Network', state: 'up', beats: beats(5), uptime: 1, ping: 3, message: '', icon: null }
				]
			}
		})
	);
	const settings = await openSettings(page);
	const form = settings.getByRole('form', { name: 'Add a connection' });
	await form.getByRole('combobox').first().selectOption({ label: 'Uptime Kuma' });
	await expect(form.getByLabel('Address')).toHaveAttribute('placeholder', 'http://192.168.1.2:3001/status/home');
	await form.getByLabel('Address').fill('192.168.1.2:3001/status/home');
	await form.getByRole('button', { name: 'Add' }).click();
	await expect(settings.getByRole('list', { name: 'Connections' }).locator('li')).toHaveText([/Uptime Kuma\s*Uptime Kuma · http:\/\/192\.168\.1\.2:3001\/status\/home/]);
	await page.keyboard.press('Escape');

	const dialog = await addOfType(page, 'Uptime Kuma');
	await dialog.getByLabel('Uptime Kuma', { exact: true }).selectOption({ label: 'Uptime Kuma' });
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'uptimekuma');
	const tile = page.locator(`[data-module="${made.id}"]`);
	// List: name, a day's uptime (or Down), and the latest checks as bars.
	await expect(tile.locator('.row .name')).toHaveText(['Jellyfin', 'Nextcloud', 'Router']);
	await expect(tile.locator('.row .state')).toHaveText(['99.3 %', 'Down', '100 %']);
	await expect(tile.locator('.row').first().locator('.beats b')).toHaveCount(30);
	await expect(tile.locator('.row').nth(1).locator('.beats b.down')).toHaveCount(1);

	const set = async (style: string) => {
		const d = await (await request.get('/api/dashboard')).json();
		d.modules.find((m: { id: string }) => m.id === made.id).config.simple.values.style = style;
		await request.put('/api/dashboard', { data: d });
		await page.reload();
	};
	await set('icons');
	await expect(tile.locator('.grid .label')).toHaveText(['Jellyfin', 'Nextcloud', 'Router']);
	await expect(tile.locator('.grid i.down')).toHaveCount(1);
	await set('summary');
	await expect(tile.locator('.count')).toHaveText(/2\s*\/ 3/);
	await expect(tile.locator('.summary .row .name')).toHaveText(['Nextcloud']);
});

test('Docker: a Docker connection, then the containers as List, Icons and Summary', async ({ page, request }) => {
	await page.route('**/api/docker?**', (route) =>
		route.fulfill({
			json: {
				version: '27.1.1',
				containers: [
					{ name: 'jellyfin', image: 'jellyfin/jellyfin', state: 'exited', since: '2h', health: '', icon: 'jellyfin' },
					{ name: 'nextcloud', image: 'nextcloud:29', state: 'running', since: '3d', health: 'healthy', icon: 'nextcloud' },
					{ name: 'pihole', image: 'pihole/pihole', state: 'running', since: '3d', health: 'unhealthy', icon: 'pi-hole' },
					{ name: 'proxy', image: 'tecnativa/docker-socket-proxy', state: 'running', since: '5m', health: '', icon: null }
				]
			}
		})
	);
	const settings = await openSettings(page);
	const form = settings.getByRole('form', { name: 'Add a connection' });
	await form.getByRole('combobox').first().selectOption({ label: 'Docker' });
	await expect(form.getByLabel('Address')).toHaveAttribute('placeholder', 'http://192.168.1.2:2375');
	await form.getByLabel('Name').fill('Server');
	await form.getByLabel('Address').fill('192.168.1.2:2375');
	await form.getByRole('button', { name: 'Add' }).click();
	await expect(settings.getByRole('list', { name: 'Connections' }).locator('li')).toHaveText([/Server\s*Docker · http:\/\/192\.168\.1\.2:2375/]);
	await page.keyboard.press('Escape');

	const dialog = await addOfType(page, 'Docker');
	await dialog.getByLabel('Docker', { exact: true }).selectOption({ label: 'Server' });
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'docker');
	const tile = page.locator(`[data-module="${made.id}"]`);
	// List: every container by name, how long it has been up, or what is wrong.
	await expect(tile.locator('.row .name')).toHaveText(['jellyfin', 'nextcloud', 'pihole', 'proxy']);
	await expect(tile.locator('.row .state')).toHaveText(['Stopped 2h', '3d', 'Unhealthy', '5m']);
	await expect(tile.locator('.row .icon').last()).toHaveText('P'); // no app icon: its letter

	const set = async (style: string) => {
		const d = await (await request.get('/api/dashboard')).json();
		d.modules.find((m: { id: string }) => m.id === made.id).config.simple.values.style = style;
		await request.put('/api/dashboard', { data: d });
		await page.reload();
	};
	await set('icons');
	await expect(tile.locator('.grid .label')).toHaveText(['jellyfin', 'nextcloud', 'pihole', 'proxy']);
	await expect(tile.locator('.grid i.down')).toHaveCount(2);
	await set('summary');
	await expect(tile.locator('.count')).toHaveText('2/ 4');
	await expect(tile.locator('.rows .name')).toHaveText(['jellyfin', 'pihole']);
	await expect(tile.locator('.strip li')).toHaveCount(2);
});

test('Palettes: the tile opens the tool; generate with locks and filters, contrast, save, export, set in gro', async ({ page, request }) => {
	const dialog = await addOfType(page, 'palette');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'palettes');
	const tile = page.locator(`[data-module="${made.id}"]`);
	const where = await tile.boundingBox();
	await tile.getByRole('button', { name: 'palette' }).click();
	const tool = page.getByRole('dialog', { name: 'palette' });
	await expect(tool).toBeVisible();
	const hexes = tool.getByRole('textbox', { name: /^Colour \d$/ });
	await expect(hexes).toHaveCount(5);
	await expect(hexes.first()).toHaveValue('BEBBBB');

	// Lock the first colour, pick a filter, generate: the locked one stays, the rest change.
	await tool.getByRole('button', { name: 'Lock #BEBBBB' }).click();
	// Filters are always in the settings column (2026-11-22, draw's layout).
	await tool.getByRole('button', { name: 'Dark mode' }).click();
	await expect(tool.getByRole('button', { name: 'Light mode' })).toHaveClass(/clashes/);
	await tool.getByRole('button', { name: 'Light mode' }).click(); // takes Dark mode's place, and says why
	await expect(tool.getByRole('button', { name: 'Dark mode' })).toHaveAttribute('aria-pressed', 'false');
	await expect(tool.getByText('Light mode replaced Dark mode: a page is either dark or light.')).toBeVisible();
	await tool.getByRole('button', { name: 'Light mode' }).click(); // off again
	await tool.getByRole('button', { name: 'Greyscale' }).click();
	await tool.getByRole('button', { name: /^Generate/ }).click();
	await expect(hexes.first()).toHaveValue('BEBBBB');
	await expect(hexes.nth(1)).not.toHaveValue('444054');
	// Greyscale: red, green and blue the same in every new colour.
	for (const v of (await hexes.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).slice(1)) expect(v.slice(0, 2) === v.slice(2, 4) && v.slice(2, 4) === v.slice(4, 6)).toBe(true);
	// Type a colour; add one; take one out.
	await hexes.nth(1).fill('1a1a2e');
	await hexes.nth(1).press('Enter');
	await expect(hexes.nth(1)).toHaveValue('1A1A2E');
	// gro's own colour picker: drag in its square, the bar follows; a palette colour; Esc closes only the picker.
	await tool.getByLabel('Pick colour 3').click();
	const pick = page.getByRole('dialog', { name: 'Pick a colour' });
	await expect(pick).toBeVisible();
	const sq = (await pick.getByRole('slider', { name: 'Strength and brightness' }).boundingBox())!;
	await page.mouse.move(sq.x + sq.width - 2, sq.y + 2);
	await page.mouse.down();
	await page.mouse.move(sq.x + sq.width - 4, sq.y + 4, { steps: 3 });
	await page.mouse.up();
	await expect(hexes.nth(2)).toHaveValue(await pick.getByLabel('Hex').inputValue());
	await pick.getByLabel('Hex').fill('00ff00');
	await pick.getByLabel('Hex').press('Tab');
	await expect(hexes.nth(2)).toHaveValue('00FF00');
	await page.keyboard.press('Escape');
	await expect(pick).toBeHidden();
	await expect(tool).toBeVisible();
	await tool.getByRole('button', { name: 'Add a colour' }).click();
	await expect(hexes).toHaveCount(6);
	await tool.getByRole('button', { name: /^Remove #/ }).last().click();
	await expect(hexes).toHaveCount(5);

	// Contrast: every pair (5 colours: 10), each with a level.
	await tool.getByRole('button', { name: /^Bars$/ }).click();
	await page.getByRole('menu', { name: 'Mode' }).getByRole('menuitemradio', { name: /^Contrast/ }).click();
	await expect(tool.getByRole('list', { name: 'Contrast' }).locator('li')).toHaveCount(10);
	await tool.getByRole('button', { name: /^Contrast$/ }).click();
	await page.getByRole('menu', { name: 'Mode' }).getByRole('menuitemradio', { name: /^Bars/ }).click();
	await expect(tool.getByRole('button', { name: 'Export' })).toHaveAttribute('aria-expanded', 'false');

	// Save, export, set in gro (and undo it).
	await tool.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(tool.getByRole('button', { name: /^Use #BEBBBB #1A1A2E/ })).toBeVisible();
	await tool.getByRole('button', { name: 'Export' }).click();
	await tool.getByRole('button', { name: 'CSS variables' }).click();
	await expect(tool.getByText('Copied CSS variables')).toBeVisible();
	const was = (await (await request.get('/api/dashboard')).json()).settings.look.custom;
	await tool.getByRole('button', { name: 'Set in gro' }).first().click();
	await tool.locator('.gro').getByRole('button', { name: 'Set in gro' }).click();
	await page.waitForTimeout(600);
	const now = (await (await request.get('/api/dashboard')).json()).settings.look.custom;
	expect(now).toHaveLength(5);
	expect(now).toContain('#1A1A2E');
	await tool.locator('.gro').getByRole('button', { name: 'Undo' }).click();
	await page.waitForTimeout(600);
	expect((await (await request.get('/api/dashboard')).json()).settings.look.custom).toEqual(was);

	// Pressing and dragging inside the window never moves the tile behind it.
	const bar = tool.locator('.colour').first();
	const b = (await bar.boundingBox())!;
	await page.mouse.move(b.x + 20, b.y + 20);
	await page.mouse.down();
	await page.mouse.move(b.x + 120, b.y + 80, { steps: 5 });
	await page.mouse.up();
	await page.keyboard.press('Escape');
	await expect(tool).toBeHidden();
	expect(await tile.boundingBox()).toEqual(where);
	// Its colours were kept with the module.
	const kept = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === made.id).config.simple.values;
	expect(JSON.parse(kept.colours)[1]).toBe('#1A1A2E');
	expect(JSON.parse(kept.saved)).toHaveLength(1);
});

test('Dotshape: Shapes placed by dragging, then moved, resized, turned, sent back and deleted with Move; a line\'s dot moved', async ({ page, request }) => {
	const dialog = await addOfType(page, 'draw');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'sketch');
	await page.locator(`[data-module="${made.id}"]`).getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	await pickMode(page, tool, 'Shapes'); // draw opens in Free the first time
	const paper = tool.getByRole('application');
	const screen = (x: number, y: number) => paper.evaluate((svg, [x, y]) => { const q = new DOMPoint(x, y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!); return [q.x, q.y]; }, [x, y]);
	const dragGrid = async (a: [number, number], b: [number, number]) => {
		const [ax, ay] = await screen(...a), [bx, by] = await screen(...b);
		await page.mouse.move(ax!, ay!);
		await page.mouse.down();
		await page.mouse.move(bx!, by!, { steps: 6 });
		await page.mouse.up();
	};
	const blocks = paper.locator('path[data-block]');

	// Shapes: a circle dragged across 4 × 2 cells, then a square.
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Shapes', exact: true }).click();
	await tool.getByRole('group', { name: 'Shape' }).getByRole('button', { name: 'Circle', exact: true }).click();
	await dragGrid([2.5, 2.5], [5.5, 3.5]);
	await expect(blocks).toHaveCount(1);
	await expect(blocks.first()).toHaveAttribute('d', /^M2 3A2 1 /); // an ellipse in a 4 × 2 box at (2, 2)
	await expect(blocks.first()).toHaveAttribute('fill', 'transparent'); // an outline, not filled
	await tool.getByRole('group', { name: 'Shape' }).getByRole('button', { name: 'Square', exact: true }).click();
	await dragGrid([8.5, 8.5], [9.5, 9.5]);
	await expect(blocks).toHaveCount(2);

	// Move: select the circle, drag it two cells right, resize from its bottom right corner, turn it.
	await tool.getByRole('button', { name: 'Move' }).click();
	await dragGrid([3.5, 3], [5.5, 3]);
	await expect(blocks.first()).toHaveAttribute('d', /^M4 3A2 1 /);
	// Every dot of a line shows with Move (none drawn yet).
	await expect(paper.locator('circle.knot')).toHaveCount(0);
	await dragGrid([8, 4], [10, 6]);
	await expect(blocks.first()).toHaveAttribute('d', /^M4 4A3 2 /);
	await tool.getByRole('button', { name: 'Turn' }).click();
	await expect(blocks.first()).toHaveAttribute('d', /^M7 1A2 3 /); // a 4 × 6 box now, about the same middle
	await page.keyboard.press('ArrowLeft');
	await expect(blocks.first()).toHaveAttribute('d', /^M6 1A2 3 /);
	// Filled only with Fill: clicking inside the shape fills it.
	await tool.getByRole('button', { name: 'Fill' }).click();
	const [cx, cy] = await screen(6, 4);
	await page.mouse.click(cx!, cy!);
	await expect(blocks.first()).not.toHaveAttribute('fill', 'transparent');
	await tool.getByRole('button', { name: 'Move' }).click();
	const [mx, my] = await screen(6, 4);
	await page.mouse.click(mx!, my!);
	// To back keeps it selected; Delete takes it out.
	await tool.getByRole('button', { name: 'To back' }).click();
	await tool.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(blocks).toHaveCount(1);

	// A drawn line's dot moved with Move.
	await tool.getByRole('button', { name: 'Line', exact: true }).click();
	const click = async (x: number, y: number) => { const [px, py] = await screen(x, y); await page.mouse.click(px!, py!); };
	await click(2, 12);
	await click(6, 12);
	await page.keyboard.press('Enter');
	await tool.getByRole('button', { name: 'Move' }).click();
	await expect(paper.locator('circle.knot')).toHaveCount(2); // the line's two dots, shown to take hold of
	await dragGrid([6, 12], [6, 14]);
	await expect(paper.locator('path[data-i][fill="none"]')).toHaveAttribute('d', 'M2 12L6 14');
	// Kept with the module.
	await page.waitForTimeout(600);
	const stored = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === made.id).config.simple.values.drawings;
	expect(stored).toContain('"kind":"block"');
});

test('Dotshape (was Vector Sketch, then Dots): lines, arcs and fills along the grid, erase, undo, mirror, drawings, export', async ({ page, request }) => {
	const dialog = await addOfType(page, 'draw');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'sketch');
	const tile = page.locator(`[data-module="${made.id}"]`);
	const before = await (await request.get('/api/dashboard')).json();
	await tile.getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	await pickMode(page, tool, 'Shapes'); // draw opens in Free the first time
	const paper = tool.getByRole('application');
	// Click a grid point (in grid units) on the paper.
	const at = async (x: number, y: number) => {
		const p = await paper.evaluate((svg, [x, y]) => { const q = new DOMPoint(x, y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!); return [q.x, q.y]; }, [x, y]);
		await page.mouse.click(p[0]!, p[1]!);
	};
	const shapes = paper.locator('path[data-i]');
	const strokes = paper.locator('path[data-i][fill="none"]');
	const fills = paper.locator('path[data-i]:not([fill="none"])');
	// A stroke: a line up, then an arc (switching tool keeps the stroke going), ended on the same dot.
	await at(4, 12);
	await at(4, 8);
	await tool.getByRole('button', { name: 'Arc', exact: true }).click();
	await at(8, 4);
	await at(8, 4);
	await expect(shapes).toHaveCount(1);
	await expect(strokes.first()).toHaveAttribute('d', 'M4 12L4 8A4 4 0 0 1 8 4');
	// Free draw: a drag along a row, then up a diagonal, goes dot to dot (straight runs joined); undo takes it off.
	await tool.getByRole('button', { name: 'Free draw' }).click();
	const screen = (x: number, y: number) => paper.evaluate((svg, [x, y]) => { const q = new DOMPoint(x, y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!); return [q.x, q.y]; }, [x, y]);
	const [sx, sy] = await screen(2, 14);
	await page.mouse.move(sx!, sy!);
	await page.mouse.down();
	for (const [x, y] of [[3.4, 14.05], [5, 13.95], [6, 13], [7.1, 11.9]]) { const [px, py] = await screen(x!, y!); await page.mouse.move(px!, py!, { steps: 4 }); }
	await page.mouse.up();
	await expect(strokes).toHaveCount(2);
	await expect(strokes.last()).toHaveAttribute('d', 'M2 14L5 14L7 12');
	await page.keyboard.press('Control+z');
	await expect(strokes).toHaveCount(1);
	// Fill, a paint bucket: a closed box of lines, clicked inside, fills just its inside (its edge under the lines);
	// clicked again in the same colour, it empties.
	await tool.getByRole('button', { name: 'Line', exact: true }).click();
	for (const [x, y] of [[10, 10], [14, 10], [14, 14], [10, 14], [10, 10], [10, 10]]) await at(x!, y!);
	await expect(strokes).toHaveCount(2);
	await tool.getByRole('button', { name: 'Fill' }).click();
	await at(12, 12);
	await expect(fills).toHaveCount(1);
	const box = await fills.first().evaluate((p) => { const b = (p as SVGPathElement).getBBox(); return [b.x, b.y, b.width, b.height]; });
	expect(box[0]).toBeGreaterThan(9.9);
	expect(box[0]).toBeLessThan(10.3);
	expect(box[2]).toBeGreaterThan(3.4);
	expect(box[2]).toBeLessThan(4.1);
	await at(12, 12);
	await expect(fills).toHaveCount(0);
	await at(12, 12);
	await expect(shapes).toHaveCount(3);
	// Erase the first stroke, then Ctrl+Z brings it back (and leaves the dashboard alone).
	await tool.getByRole('button', { name: 'Erase' }).click();
	await at(4, 10); // on the line
	await expect(strokes).toHaveCount(1);
	await expect(fills).toHaveCount(1);
	await page.keyboard.press('Control+z');
	await expect(shapes).toHaveCount(3);
	// Mirror the sides: every shape twice.
	await tool.getByRole('group', { name: 'Mirror' }).getByRole('button', { name: 'Sides' }).click();
	await expect(paper.locator('path')).toHaveCount(6);
	// Export as SVG.
	await tool.getByRole('button', { name: 'Export' }).click();
	const file = page.waitForEvent('download');
	await tool.getByRole('button', { name: 'SVG', exact: true }).click();
	expect((await file).suggestedFilename()).toBe('shapes-1.svg');
	// A second drawing, empty; the first is still there.
	await tool.getByRole('button', { name: 'New drawing' }).click();
	await expect(shapes).toHaveCount(0);
	await tool.getByRole('button', { name: 'Drawing 1' }).click();
	await expect(shapes).toHaveCount(3);
	await page.keyboard.press('Escape');
	await expect(tool).toBeHidden();
	// The tile is its name (owner, 2026-10-29); the dashboard's own layout was not undone by Ctrl+Z.
	await expect(tile).toContainText('draw');
	await page.waitForTimeout(600); // saved 300 ms after the last change
	const after = await (await request.get('/api/dashboard')).json();
	expect(after.layouts.lg).toEqual(before.layouts.lg);
	const kept = JSON.parse(after.modules.find((m: { id: string }) => m.id === made.id).config.simple.values.drawings);
	expect(kept).toHaveLength(2);
	expect(kept[0].mirror).toBe('x');
});

test('Board: paste a link, a note with bullets, a post-it; move, resize, delete, undo, zoom', async ({ page, request }) => {
	await page.route('**/api/data?**', (route) => route.fulfill({ contentType: 'text/html', body: '<html><head><title>The National share new song | Pitchfork</title></head></html>' }));
	const dialog = await addOfType(page, 'board');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'board');
	const tile = page.locator(`[data-module="${made.id}"]`);
	await tile.getByRole('button', { name: 'board' }).click();
	const tool = page.getByRole('dialog', { name: 'board' });
	await expect(tool.getByText('Paste (Ctrl+V) or drop a link, some text or a picture here.')).toBeVisible();
	const paste = (text: string) =>
		page.evaluate((text) => {
			const dt = new DataTransfer();
			dt.setData('text/plain', text);
			document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
		}, text);
	const pieces = tool.locator('[data-piece]');

	// A link: its page's title, clickable; a note: * and - lines as bullets.
	await paste('https://pitchfork.com/news/the-national');
	await expect(tool.locator('.link a')).toHaveText('The National share new song | Pitchfork');
	await expect(tool.locator('.link a')).toHaveAttribute('href', 'https://pitchfork.com/news/the-national');
	await paste('Weekend\n* **records**\n- tickets');
	await expect(tool.locator('.note li')).toHaveText(['records', 'tickets']);
	await expect(tool.locator('.note strong')).toHaveText('records');
	// A post-it, written in.
	await tool.getByRole('button', { name: 'Post-it' }).click();
	await tool.getByRole('textbox', { name: 'Post-it' }).fill('Call the venue');
	await page.keyboard.press('Escape'); // stops writing; the window stays open
	await expect(tool.locator('.postit')).toContainText('Call the venue');
	await expect(pieces).toHaveCount(3);
	// None on top of another.
	const boxes = await pieces.evaluateAll((els) => els.map((e) => (e as HTMLElement).getBoundingClientRect()).map((r) => [r.left, r.top, r.right, r.bottom]));
	for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) expect(a[2]! <= b[0]! || b[2]! <= a[0]! || a[3]! <= b[1]! || b[3]! <= a[1]!).toBe(true);

	// Move the note by dragging it; resize it by its corner.
	const note = tool.locator('.note');
	const n = (await note.boundingBox())!;
	await page.mouse.move(n.x + 20, n.y + 10);
	await page.mouse.down();
	await page.mouse.move(n.x + 120, n.y + 70, { steps: 5 });
	await page.mouse.up();
	const moved = (await note.boundingBox())!;
	expect(Math.round(moved.x - n.x)).toBe(100);
	const handle = (await note.locator('.handle').boundingBox())!;
	await page.mouse.move(handle.x + 7, handle.y + 7);
	await page.mouse.down();
	await page.mouse.move(handle.x + 67, handle.y + 47, { steps: 5 });
	await page.mouse.up();
	expect(Math.round((await note.boundingBox())!.width - moved.width)).toBe(60);
	// Delete it; Ctrl+Z brings it back.
	await page.keyboard.press('Delete');
	await expect(pieces).toHaveCount(2);
	await page.keyboard.press('Control+z');
	await expect(pieces).toHaveCount(3);
	// Zoom in.
	await tool.getByRole('button', { name: 'Zoom in' }).click();
	await expect(tool.getByText('125%')).toBeVisible();
	// Several boards, as named tabs: a new one is empty; renamed by a double-click; the first is still there.
	const tabs = tool.getByRole('tablist', { name: 'Boards' });
	await tabs.getByRole('button', { name: 'New board' }).click();
	await expect(tabs.getByRole('tab', { name: 'Board 2' })).toHaveAttribute('aria-selected', 'true');
	await expect(pieces).toHaveCount(0);
	await paste('Only on the second board');
	await expect(pieces).toHaveCount(1);
	await tabs.getByRole('tab', { name: 'Board 2' }).dblclick();
	await tabs.getByRole('textbox', { name: 'Board name' }).fill('Tour');
	await page.keyboard.press('Enter');
	await tabs.getByRole('tab', { name: 'Board 1' }).click();
	await expect(pieces).toHaveCount(3);
	// Deleting the first (asked, since it holds pieces) leaves Tour, with its own piece.
	await tabs.getByRole('button', { name: 'Delete board Board 1' }).click();
	await answer(page, 'Delete');
	await expect(tabs.getByRole('tab')).toHaveText(['Landing', 'Tour']); // Landing is always there
	await expect(pieces).toHaveCount(1);
	await page.keyboard.press('Escape'); // closes the window
	await expect(tool).toBeHidden();
	await page.waitForTimeout(600);
	const boards = JSON.parse((await (await request.get('/api/boards')).json()).boards); // one board, kept by gro's server
	expect(boards.map((b: { name: string }) => b.name)).toEqual(['Landing', 'Tour']);
	expect(boards[1].pieces.map((p: { text: string }) => p.text)).toEqual(['Only on the second board']);
});

test('Board: strings that follow pieces, arrows, the pen; pictures kept apart from the dashboard', async ({ page, request }) => {
	const dialog = await addOfType(page, 'board');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'board');
	await page.locator(`[data-module="${made.id}"]`).getByRole('button', { name: 'board' }).click();
	const tool = page.getByRole('dialog', { name: 'board' });
	await expect(tool.getByRole('tablist', { name: 'Boards' })).toBeVisible(); // its boards, from gro's server
	const paste = (text: string) =>
		page.evaluate((text) => {
			const dt = new DataTransfer();
			dt.setData('text/plain', text);
			document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
		}, text);
	await paste('One');
	await paste('Two');
	await page.keyboard.press('Escape'); // lets go of the last one
	const [one, two] = [tool.locator('[data-piece]').filter({ hasText: 'One' }), tool.locator('[data-piece]').filter({ hasText: 'Two' })];
	const mid = async (l: typeof one) => { const b = (await l.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
	const drag = async (from: readonly [number, number], to: readonly [number, number]) => {
		await page.mouse.move(...from);
		await page.mouse.down();
		await page.mouse.move(to[0], to[1], { steps: 8 });
		await page.mouse.up();
	};
	const lines = tool.locator('.marks path.line');

	// A string from one piece to the other.
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'String' }).click();
	await drag(await mid(one), await mid(two));
	await expect(lines).toHaveCount(1);
	const before = await lines.first().getAttribute('d');
	// It follows a piece that is moved.
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Select' }).click();
	const m = await mid(two);
	await drag([m[0] - 40, m[1] - 20], [m[0] - 40, m[1] + 80]);
	await expect(lines.first()).not.toHaveAttribute('d', before!);

	// An arrow from empty board to a piece, and a pen line.
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Arrow' }).click();
	const port = (await tool.getByRole('region', { name: 'Board' }).boundingBox())!;
	await drag([port.x + 30, port.y + 30], await mid(one));
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Pen' }).click();
	await drag([port.x + 60, port.y + port.height - 40], [port.x + 200, port.y + port.height - 60]);
	await expect(lines).toHaveCount(3);
	// Deleting a piece takes its string and arrow with it; Ctrl+Z brings them back.
	await page.keyboard.press('Escape'); // pen down
	await one.click();
	await page.keyboard.press('Delete');
	await expect(lines).toHaveCount(1); // the pen line stays
	await page.keyboard.press('Control+z');
	await expect(lines).toHaveCount(3);

	// A picture: kept on gro's server; the dashboard holds only its address.
	await page.evaluate(async () => {
		const c = Object.assign(document.createElement('canvas'), { width: 40, height: 30 });
		c.getContext('2d')!.fillRect(0, 0, 40, 30);
		const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/png'));
		const dt = new DataTransfer();
		dt.items.add(new File([blob], 'x.png', { type: 'image/png' }));
		document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
	});
	await expect(tool.locator('.image img')).toHaveAttribute('src', /^\/api\/images\//);
	const src = (await tool.locator('.image img').getAttribute('src'))!;
	expect((await request.get(src)).headers()['content-type']).toBe('image/webp');
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(600);
	const values = await (await request.get('/api/boards')).json();
	expect(await (await request.get('/api/bord')).json()).toEqual(values); // the old address still answers, for a page loaded before the rename
	expect(values.boards).toContain(src);
	expect(values.boards).not.toContain('data:image');
	expect(JSON.parse(values.boards).find((b: { landing?: boolean }) => !b.landing).marks).toHaveLength(3);
});

test('System, Disk and Network Monitor: the machine gro runs on', async ({ page, request }) => {
	let tick = 0;
	await page.route('**/api/system', (route) => {
		tick++;
		route.fulfill({
			json: {
				host: 'desktop',
				uptime: 3 * 86400 + 4 * 3600,
				cpu: { percent: 12.4, cores: 16, temp: 36.5, load: [0.5, 0.4, 0.3] },
				memory: { total: 32e9, used: 8e9, swapTotal: 0, swapUsed: 0 },
				disks: [
					{ mount: '/', total: 1024e9, used: 774e9 },
					{ mount: '/mnt/Media', total: 4e12, used: 1e12 }
				],
				network: [{ name: 'eth0', rx: 1_200_000 * tick, tx: 40_000, rxTotal: 1, txTotal: 1 }]
			}
		});
	});
	const add = async (type: string) => {
		const dialog = await addOfType(page, type);
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog).toBeHidden();
		await page.waitForTimeout(600);
		const d = await (await request.get('/api/dashboard')).json();
		return page.locator(`[data-module="${d.modules.at(-1).id}"]`);
	};
	const sys = await add('System Monitor');
	await expect(sys.getByRole('meter')).toHaveCount(3);
	await expect(sys.getByRole('meter', { name: 'Memory' })).toHaveAttribute('aria-valuetext', '8 GB / 32 GB');
	await expect(sys.getByRole('meter', { name: 'Temp' })).toHaveAttribute('aria-valuenow', '37');
	await expect(sys.locator('.about')).toHaveText('desktop · up 3 days, 4 h');
	// Show as: Circles (above), Bars or Rings (one inside the other, the words along each).
	const id = await sys.getAttribute('data-module');
	const edit = await editModule(page, `[data-module="${id}"]`);
	await expect(edit.getByRole('group', { name: 'Show as' }).getByRole('button')).toHaveText(['Circles', 'Bars', 'Rings']);
	await edit.getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Rings' }).click();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(sys.locator('textPath')).toHaveCount(6); // three rings, each written twice (plain, and over its fill)
	await expect(sys.locator('textPath').first()).toHaveText('CPU 12%');
	const disks = await add('Disk Monitor');
	await expect(disks.getByRole('meter')).toHaveCount(2);
	await expect(disks.locator('.label')).toHaveText(['System', 'Media']);
	await expect(disks.getByRole('meter', { name: 'System' })).toHaveAttribute('aria-valuetext', '774 GB / 1 TB');
	// Edit: name a disk, switch one off.
	const e = await editModule(page, `[data-module="${await disks.getAttribute('data-module')}"]`);
	const list = e.getByRole('list', { name: 'Disks' });
	await expect(list.getByRole('textbox')).toHaveCount(2);
	await list.getByLabel('Name for /mnt/Media').fill('Archive');
	await list.getByLabel('Name for /mnt/Media').press('Tab');
	await list.getByLabel('Show System').uncheck();
	await e.getByRole('button', { name: 'Save' }).click();
	await expect(disks.locator('.label')).toHaveText(['Archive']);
	const net = await add('Network Monitor');
	await expect(net.locator('.v.down')).toHaveText(/MB\/s$/);
	await expect(net.locator('.v').nth(1)).toHaveText('40 KB/s');
	await expect(net.locator('polyline')).toHaveCount(1);
});

test('YouTube: channels found in Edit, their newest long videos as thumbnail cards; play in a gro window, open on YouTube, hide for good', async ({ page, request }) => {
	const V = 'UCHnyfMqiRRG1u-2MsSQLbXA';
	const T = 'UCBa659QWEk1AI4Tg--mrJ2A';
	const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
	const entry = (id: string, title: string, h: number) => `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><published>${ago(h)}</published></entry>`;
	const asked: string[] = [];
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		asked.push(url);
		const body = url.endsWith(`UULF${V.slice(2)}`) ? entry('aaaaaaaaaaa', 'Why the sky is blue', 2) + entry('bbbbbbbbbbb', 'Old one', 48) : entry('ccccccccccc', 'A bridge &amp; a tunnel', 5);
		route.fulfill({ contentType: 'application/atom+xml', body: `<feed>${body}</feed>` });
	});
	await page.route('**/api/youtube?find=*', (route) => {
		const q = new URL(route.request().url()).searchParams.get('find');
		route.fulfill({ json: q === 'veritasium' ? [{ id: V, name: 'Veritasium', handle: '@veritasium' }, { id: 'UC2LZO6swZ9SLUEOks3WnsfA', name: '2veritasium' }] : [{ id: T, name: 'Tom Scott', handle: '@TomScottGo' }] });
	});
	// A stand-in player: it reports a place, a length and its sound as YouTube's does, and keeps the commands it gets.
	const stand = `<p>player</p><script>window.got = []; addEventListener('message', (e) => { got.push(String(e.data)); if (String(e.data).includes('listening')) parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 30, duration: 120, volume: 50, muted: false, playerState: 1 } }), '*'); });<\/script>`;
	await page.route(/youtube-nocookie\.com\//, (route) => route.fulfill({ contentType: 'text/html', body: stand }));

	const dialog = await addOfType(page, 'YouTube');
	await expect(dialog.getByLabel('Search YouTuber')).toBeFocused(); // typing goes to the search, not Name
	await dialog.getByLabel('Search YouTuber').fill('veritasium');
	await dialog.getByLabel('Search YouTuber').press('Enter');
	await dialog.getByRole('button', { name: 'Add Veritasium' }).click();
	await dialog.getByLabel('Search YouTuber').fill('@TomScottGo');
	await dialog.getByRole('button', { name: 'Search YouTube' }).click();
	await dialog.getByRole('button', { name: 'Add Tom Scott' }).click();
	await expect(dialog.getByRole('list', { name: 'Channels' }).locator('li')).toHaveCount(2);
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	// Newest first, from both channels; only the long-videos feeds were asked for (no Shorts).
	const tile = page.getByRole('list', { name: 'Videos' });
	await expect(tile.locator('.title')).toHaveText(['Why the sky is blue', 'A bridge & a tunnel', 'Old one']);
	await expect(tile.locator('.channel').first()).toHaveText('Veritasium');
	expect(asked.every((u) => u.includes('/feeds/videos.xml?playlist_id=UULF'))).toBe(true);
	await expect(tile.getByRole('link', { name: 'Open Why the sky is blue on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=aaaaaaaaaaa');

	// Play in a gro window.
	await tile.getByRole('button', { name: 'Play A bridge & a tunnel', exact: true }).click();
	const player = page.getByRole('dialog', { name: 'A bridge & a tunnel' });
	await expect(player.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/ccccccccccc/);
	await expect(player.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=ccccccccccc');
	// gro's bar under the video, laid out as youtube.com's (owner, 2026-11-24): YouTube's own buttons hidden, the time
	// from what the player says, and Pause, the volume and seeking sent to it.
	await expect(player.locator('iframe')).toHaveAttribute('src', /controls=0/);
	await expect(player.locator('.time')).toHaveText('0:30 / 2:00');
	await player.getByRole('button', { name: 'Pause' }).click();
	await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
	await player.getByRole('button', { name: 'Mute' }).click();
	await expect(player.getByRole('button', { name: 'Sound on' })).toBeVisible();
	const said = () => page.frames().find((f) => f.url().includes('embed/ccccccccccc'))!.evaluate(() => (window as unknown as { got: string[] }).got.join(' '));
	await expect.poll(said).toContain('pauseVideo');
	await expect.poll(said).toContain('"mute"');
	await expect(player.getByRole('button', { name: 'Fullscreen' })).toBeVisible();
	// Play small from the window: a small player in the corner, the dashboard still usable; big again; closed.
	await player.getByRole('button', { name: 'Play small' }).click();
	await expect(player).toBeHidden();
	const mini = page.getByRole('region', { name: 'Small player' });
	await expect(mini.locator('iframe')).toHaveAttribute('src', /embed\/ccccccccccc/);
	await mini.getByRole('button', { name: 'Play big' }).click();
	await expect(player.locator('iframe')).toHaveAttribute('src', /embed\/ccccccccccc/);
	await expect(mini).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(player).toBeHidden();
	await tile.locator('.video').nth(2).hover();
	await tile.getByRole('button', { name: 'Play Old one small' }).click();
	await expect(mini.locator('iframe')).toHaveAttribute('src', /embed\/bbbbbbbbbbb/);

	// Hide one while it plays small (the small player may cover the tile here: by keyboard): gone, and kept gone.
	await tile.getByRole('button', { name: 'Hide Why the sky is blue' }).focus();
	await page.keyboard.press('Enter');
	await expect(tile.locator('.title')).toHaveText(['A bridge & a tunnel', 'Old one']);
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'youtube');
	expect(JSON.parse(made.config.simple.values.hidden)).toEqual(['aaaaaaaaaaa']);
	// Dragged by its title bar; it stays inside the screen, and opens there next time.
	const was = (await mini.boundingBox())!;
	const bar = (await mini.locator('.bar .name').boundingBox())!;
	await page.mouse.move(bar.x + 20, bar.y + 5);
	await page.mouse.down();
	await page.mouse.move(bar.x - 280, bar.y - 205, { steps: 6 });
	await page.mouse.up();
	const now = (await mini.boundingBox())!;
	expect(Math.round(was.x - now.x)).toBe(300);
	expect(Math.round(was.y - now.y)).toBe(210);
	await page.mouse.move(bar.x - 280, bar.y - 205);
	await page.mouse.down();
	await page.mouse.move(-500, -500, { steps: 4 });
	await page.mouse.up();
	expect((await mini.boundingBox())!.x).toBe(8);
	expect((await mini.boundingBox())!.y).toBe(8);
	await mini.getByRole('button', { name: 'Close the small player' }).click();
	await tile.getByRole('button', { name: 'Play Old one small' }).focus();
	await page.keyboard.press('Enter');
	expect((await mini.boundingBox())!.x).toBe(8);
	await mini.getByRole('button', { name: 'Close the small player' }).click();
	await expect(mini).toBeHidden();
	await page.reload();
	await expect(page.getByRole('list', { name: 'Videos' }).locator('.title')).toHaveText(['A bridge & a tunnel', 'Old one']);

	// Deleted and made again: the channels from before are still there.
	await page.locator(`[data-module="${made.id}"]`).click({ button: 'right', position: { x: 4, y: 4 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Delete' }).click();
	await answer(page, 'Delete');
	await expect(page.locator(`[data-module="${made.id}"]`)).toHaveCount(0);
	const again = await addOfType(page, 'YouTube');
	await expect(again.getByRole('list', { name: 'Channels' }).locator('li')).toHaveCount(2);
	await expect(again.getByText('The ones you had before.')).toBeVisible();
});

test('Movies: a long title pushes the scores down, never under them', async ({ page, request }) => {
	const card = (i: number) => ({ id: i, type: 'movie', title: i % 2 ? 'In the Grey of a Very Long Title Indeed' : 'Short', year: '2026', poster: '', runtime: 98, seasons: 0, imdb: `tt${i}`, imdbRating: '6.3', rt: '51%' });
	await page.route('**/api/movies?*', (route) => route.fulfill({ json: Array.from({ length: 6 }, (_, i) => card(i + 1)) }));
	await page.setViewportSize({ width: 1366, height: 900 });
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'mv', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'movies', values: {} } } }];
	d.layouts.lg = [{ moduleId: 'mv', x: 0, y: 0, w: 18, h: 24 }];
	await request.put('/api/dashboard', { data: d });
	await page.reload();
	const cards = page.getByRole('list', { name: 'Movies and series' }).locator('.card');
	await expect(cards).toHaveCount(6);
	for (const c of await cards.all()) {
		const [what, scores] = await Promise.all([c.locator('.what').boundingBox(), c.locator('.scores').boundingBox()]);
		expect(what!.y + what!.height).toBeLessThanOrEqual(scores!.y + 0.5);
	}
});

test('Spotify: setting up (Redirect URI, Log in), then what plays with its controls and volume, and the recent playlists', async ({ page }) => {
	let connected = false;
	const sent: Record<string, unknown>[] = [];
	await page.route('**/api/spotify?*', (route) => {
		const q = new URL(route.request().url()).searchParams;
		if (q.has('status')) return route.fulfill({ json: { clientId: true, connected, redirect: 'http://127.0.0.1:3000/api/spotify/callback', paste: false } });
		if (q.has('now')) return route.fulfill({ json: { playing: true, title: 'A Song', artists: 'Someone', album: 'An Album', cover: '', progress: 30_000, duration: 200_000, device: 'Kitchen', volume: 40, url: 'https://open.spotify.com/track/1' } });
		if (q.has('recent')) return route.fulfill({ json: Array.from({ length: 10 }, (_, i) => ({ uri: `spotify:playlist:p${i}`, kind: 'playlist', id: `p${i}`, name: `Playlist ${i}`, image: '' })) });
		return route.fulfill({ status: 404, body: '' });
	});
	await page.route('**/api/spotify', (route) => {
		const body = route.request().postDataJSON();
		sent.push(body);
		if (body.login) return route.fulfill({ json: { url: 'about:blank' } });
		return route.fulfill({ json: { ok: true } });
	});
	const dialog = await addOfType(page, 'Spotify');
	await expect(dialog.getByRole('note', { name: 'Setting up' })).toContainText('Spotify for Developers');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	const tile = page.locator('[data-module]').filter({ has: page.getByText('Log in to Spotify') });
	await expect(tile.getByText('http://127.0.0.1:3000/api/spotify/callback')).toBeVisible(); // the Redirect URI to give Spotify
	const popup = page.waitForEvent('popup');
	await tile.getByRole('button', { name: 'Log in to Spotify' }).click();
	await (await popup).close();
	expect(sent.at(-1)).toMatchObject({ login: true });

	// Logged in: what plays, the controls, the volume and the last 10 playlists.
	connected = true;
	await page.reload();
	const player = page.getByRole('region', { name: 'Now playing' });
	await expect(player.getByText('A Song')).toBeVisible();
	await expect(player.getByText('Kitchen')).toBeVisible();
	await player.getByRole('button', { name: 'Pause' }).click();
	await expect.poll(() => sent.at(-1)).toEqual({ do: 'pause' });
	await player.getByRole('button', { name: 'Next' }).click();
	await expect.poll(() => sent.at(-1)).toEqual({ do: 'next' });
	await player.getByLabel('Volume').fill('70');
	await expect.poll(() => sent.at(-1)).toEqual({ do: 'volume', volume: 70 });
	const recent = page.getByRole('region', { name: 'Recently played' });
	await expect(recent.getByRole('button')).toHaveCount(10);
	await recent.getByRole('button', { name: 'Play Playlist 3' }).click();
	await expect.poll(() => sent.at(-1)).toEqual({ do: 'play', uri: 'spotify:playlist:p3' });
});

test('one cell: Weather, System Monitor, Disk Monitor, Time past and Calendar show a small face; a click grows the whole module out, Esc pulls it back', async ({ page, request }) => {
	await page.setViewportSize({ width: 1920, height: 1080 });
	const days = Array.from({ length: 8 }, (_, i) => new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10));
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		if (url.includes('geocoding')) return route.fulfill({ json: { results: [{ name: 'Göteborg', latitude: 57.7, longitude: 12 }] } });
		return route.fulfill({ json: { current: { time: days[0] + 'T12:00', temperature_2m: 7.4, weather_code: 3 }, daily: { time: days, weather_code: days.map(() => 61), temperature_2m_max: days.map(() => 9), temperature_2m_min: days.map(() => 2) }, hourly: { time: [], temperature_2m: [], weather_code: [] } } });
	});
	const d = await (await request.get('/api/dashboard')).json();
	const mod = (id: string, template: string, values: object = {}) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
	d.settings.look = { ...d.settings.look, solid: 30 }; // see-through tiles: the grown part as see-through as its tile
	d.modules = [mod('w', 'weather'), mod('s', 'system', { face: 'memory' }), mod('k', 'disks'), mod('t', 'timepast', { face: 'year' }), mod('c', 'calendar')];
	d.layouts.lg = ['w', 's', 'k', 't', 'c'].map((moduleId, i) => ({ moduleId, x: i * 3, y: 0, w: 2, h: 2 }));
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = (id: string) => page.locator(`[data-module="${id}"]`);
	await expect(tile('w').locator('.tiny-temp')).toHaveText(/^7°/); // the temperature
	await expect(tile('s').getByRole('img', { name: /^Memory \d+%$/ })).toBeVisible(); // the ring picked in Edit
	await expect(tile('t').getByRole('img', { name: /^Year \d+%$/ })).toBeVisible();
	await expect(tile('c').locator('.dn')).toHaveText(String(new Date().getDate())); // today
	// A click grows the whole module out of the tile, bigger than the tile.
	await tile('w').getByRole('button').click();
	const grown = page.locator('.grow');
	await expect(grown.locator('.days .day')).toHaveCount(4); // the next days
	expect((await grown.boundingBox())!.width).toBeGreaterThan((await tile('w').boundingBox())!.width * 3);
	const tileSolid = await page.locator('[data-shape="w"]').evaluate((p) => getComputedStyle(p.parentElement!).opacity);
	expect(tileSolid).toBe('0.3');
	// The grid draws the grown part as one more tile with its own, in the same see-through layer: the same shade and shadow.
	expect(await page.locator('[data-shape="w~grown"]').evaluate((p) => p.parentElement === document.querySelector('[data-shape="w"]')!.parentElement)).toBe(true);
	// Opening another pulls the first back (a press on a tile is the grid's, so the first never hears it as outside).
	await tile('c').getByRole('button').click();
	await expect(page.locator('[data-shape="w~grown"]')).toHaveCount(0);
	await expect(page.locator('[data-shape="c~grown"]')).toHaveCount(1);
	await expect(grown).toHaveCount(1);
	await expect(page.locator('.grow .month')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(grown).toHaveCount(0);
	await expect(page.locator('[data-shape$="~grown"]')).toHaveCount(0);
	await tile('s').getByRole('button').click();
	await expect(page.locator('.grow .meters')).toBeVisible(); // all the monitors
	await page.keyboard.press('Escape');
	await tile('c').getByRole('button').click();
	await expect(page.locator('.grow .month')).toBeVisible(); // the whole calendar
	await page.keyboard.press('Escape');
	await expect(page.locator('.grow')).toHaveCount(0);
});

test('one cell in a group: it grows away from the group (left when the group is on its right), joined to it as one shape', async ({ page, request }) => {
	await page.setViewportSize({ width: 1920, height: 1080 });
	const days = Array.from({ length: 8 }, (_, i) => new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10));
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		if (url.includes('geocoding')) return route.fulfill({ json: { results: [{ name: 'Göteborg', latitude: 57.7, longitude: 12 }] } });
		return route.fulfill({ json: { current: { time: days[0] + 'T12:00', temperature_2m: 7, weather_code: 3 }, daily: { time: days, weather_code: days.map(() => 3), temperature_2m_max: days.map(() => 9), temperature_2m_min: days.map(() => 2) }, hourly: { time: [], temperature_2m: [], weather_code: [] } } });
	});
	const d = await (await request.get('/api/dashboard')).json();
	const mod = (id: string, template: string, values: object = {}) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
	d.modules = [mod('w', 'weather'), mod('n', 'note', { text: 'Beside' }), mod('far', 'note', { text: 'Far down' })];
	d.layouts.lg = [{ moduleId: 'w', x: 20, y: 2, w: 2, h: 2 }, { moduleId: 'n', x: 22, y: 0, w: 8, h: 8 }, { moduleId: 'far', x: 0, y: 60, w: 4, h: 4 }]; // the page scrolls
	d.groups = [{ id: 'g', memberIds: ['w', 'n'] }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = (await page.locator('[data-shape="w"]').boundingBox())!;
	await page.locator('[data-module="w"] .face').click();
	// The grid draws it as one more tile of the group (its outline, corners and curves the group's own), in the group's layer.
	const part = page.locator('[data-shape="w~grown"]');
	await expect.poll(async () => (await part.boundingBox())!.width).toBeGreaterThan(tile.width * 3); // grown out
	const grown = (await part.boundingBox())!;
	expect(Math.abs(grown.x + grown.width - (tile.x + tile.width))).toBeLessThan(3); // its right edge on the tile's: grown to the left
	expect(Math.abs(grown.y - tile.y)).toBeLessThan(2);
	expect(await part.evaluate((p) => p.parentElement === document.querySelector('[data-shape="n"]')!.parentElement)).toBe(true);
	await expect(page.locator('[data-module="w"] .face')).toHaveCSS('visibility', 'hidden'); // its content is on top
	const onIt = async () => {
		const [p, c] = [(await part.boundingBox())!, (await page.locator('.grow').boundingBox())!];
		return Math.abs(c.y - p.y) + Math.abs(c.x - p.x);
	};
	expect(await onIt()).toBeLessThan(8); // the content on the grown part (the shape's box takes in its curves)
	// Scrolling the page takes it along at once, not a frame later (it trailed behind its tile, owner 2026-10-17).
	const moved = await page.evaluate(() => {
		const [c, p] = [document.querySelector('.grow')!, document.querySelector('[data-shape="w~grown"]')!];
		const before = c.getBoundingClientRect().top - p.getBoundingClientRect().top;
		scrollBy(0, 120); // measured in the same moment: no frame in between to catch up
		return Math.abs(c.getBoundingClientRect().top - p.getBoundingClientRect().top - before);
	});
	expect(moved).toBeLessThan(0.5);
	await expect.poll(async () => (await page.locator('[data-shape="w"]').boundingBox())!.y).toBeLessThan(tile.y - 100);
	const t2 = (await page.locator('[data-shape="w"]').boundingBox())!;
	await expect.poll(onIt).toBeLessThan(8);
	// Moving the group takes it along too.
	const n = (await page.locator('[data-module="n"]').boundingBox())!;
	await page.mouse.move(n.x + 5, n.y + n.height - 5); // its edge: pressing into the note's text would not move it
	await page.mouse.down();
	for (let k = 1; k <= 8; k++) await page.mouse.move(n.x + 5 - k * 10, n.y + n.height - 5 + k * 10);
	await expect.poll(async () => (await page.locator('[data-shape="w"]').boundingBox())!.x).toBeLessThan(t2.x - 40);
	await expect.poll(onIt).toBeLessThan(8); // a frame behind at most
	await page.mouse.up();
	await expect.poll(onIt).toBeLessThan(8); // and where the group is put down
});

test('one-cell tiles: Dice rolls, Theme switch wears the next theme', async ({ page, request }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // no tumble: the result at once
	const d = await (await request.get('/api/dashboard')).json();
	for (const [name, palette] of [['Garden', 'Lily Pad'], ['Bold', 'Matador']]) expect((await request.post('/api/themes', { data: { name, look: { ...d.settings.look, palette }, dashboard: 'home' } })).ok()).toBe(true);
	const mod = (id: string, template: string) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values: {} } } });
	d.modules = [mod('dice', 'dice'), mod('theme', 'themeswitch')];
	d.layouts.lg = ['dice', 'theme'].map((moduleId, i) => ({ moduleId, x: i * 3, y: 0, w: 2, h: 2 }));
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = (id: string) => page.locator(`[data-module="${id}"]`);
	await tile('dice').getByRole('button').click();
	await expect(tile('dice').getByRole('button')).toHaveAttribute('aria-label', /^Roll the d6: [1-6]$/); // a d6 to start
	await expect(tile('dice').locator('canvas')).toHaveCount(2); // the die, and its numbers on one of their own
	// The look worn now is no saved theme: asked first; then on to the next without asking.
	await tile('theme').getByRole('button').click();
	await answer(page, 'Use');
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).settings.look.palette).toBe('Lily Pad');
	await expect(tile('theme').getByRole('button')).toContainText('Garden');
	await tile('theme').getByRole('button').click();
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).settings.look.palette).toBe('Matador');
});

test('Movies: a Mix of the lists on load (and New picks), search on top, one in full (scores, length, cast, where to watch); lists as chips; favorites; setup steps in Edit', async ({ page }) => {
	const matrix = {
		id: 603, type: 'movie', title: 'The Matrix', year: '1999', poster: '/m.jpg', runtime: 136, seasons: 0, imdb: 'tt0133093', imdbRating: '8.7', rt: '83%', metascore: '73',
		genres: ['Action', 'Science Fiction'], director: 'Lana Wachowski, Lilly Wachowski', plot: 'A hacker learns the truth.',
		cast: [{ name: 'Keanu Reeves', role: 'Neo', photo: '/k.jpg' }, { name: 'Carrie-Anne Moss', role: 'Trinity', photo: '' }],
		watch: { link: 'https://www.themoviedb.org/movie/603/watch?locale=SE', offers: [{ name: 'Max', logo: '/max.jpg', kinds: ['Subscription'] }, { name: 'Apple TV', logo: '', kinds: ['Rent', 'Buy'] }] }
	};
	const show = { id: 99, type: 'tv', title: 'A New Show', year: '2026', poster: '', runtime: 50, seasons: 1, imdb: 'tt9', imdbRating: '7.9', rt: '' };
	const filler = Array.from({ length: 28 }, (_, i) => ({ ...show, id: 1000 + i, title: `Show ${i}` }));
	const asked: string[] = [];
	const picks = () => asked.filter((a) => a.startsWith('mix') || a.startsWith('filter'));
	await page.route('**/api/movies?*', (route) => {
		const q = new URL(route.request().url()).searchParams;
		asked.push(q.toString());
		if (q.has('mix') || q.has('filter')) return route.fulfill({ json: q.get('not') ? [{ ...show, id: 100, title: 'Another Show' }] : picks().length === 1 ? [show, { ...matrix, cast: undefined, watch: undefined }, ...filler] : [show] });
		if (q.has('q')) return route.fulfill({ json: [{ id: 603, type: 'movie', title: 'The Matrix', year: '1999', poster: '/m.jpg' }, { id: 7, type: 'tv', title: 'The Matrix Show', year: '2020', poster: '' }] });
		if (q.get('id') === '603') return route.fulfill({ json: matrix });
		return route.fulfill({ status: 404, body: '' });
	});
	const dialog = await addOfType(page, 'Movies');
	const setup = dialog.getByRole('note', { name: 'Setting up' });
	await setup.getByText('Setting up').click(); // folded until opened
	await expect(setup).toContainText('Sorry, but Movies needs two free accounts, at OMDb and TMDB.');
	await expect(setup.getByRole('link')).toHaveCount(2);
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	// A Mix of every list (none picked in Edit), at random on load: a series and a movie.
	const cards = page.getByRole('list', { name: 'Movies and series' });
	const lists = page.getByRole('group', { name: 'Lists' });
	await expect(lists.getByRole('button', { name: 'Mix' })).toHaveAttribute('aria-pressed', 'true');
	await expect(cards.locator('.card')).toHaveCount(30);
	await expect(cards.locator('.card small').nth(0)).toHaveText('2026 · Series · 1 season');
	await expect(cards.locator('.card small').nth(1)).toHaveText('1999 · 2 h 16 min');
	await expect(cards.getByRole('link', { name: 'IMDb 8.7 out of 10' })).toBeVisible();
	expect(new URLSearchParams(asked[0]).get('mix')).toBe('new,popular,acclaimed,classics,indie,kids,drama,action,scifi,fantasy,comedy,horror,thriller,romance,docs');
	// The chosen chip is filled, its word readable on it.
	const chosen = lists.getByRole('button', { name: 'Mix' });
	const [ink, fill] = await chosen.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
	expect(ink).not.toBe(fill);
	expect(new URLSearchParams(asked[0]).get('country')).toBe('SE');

	// Search: movies and series; one opens in full.
	await page.getByLabel('Search movies').fill('matrix');
	await page.getByLabel('Search movies').press('Enter');
	await expect(page.getByRole('list', { name: 'Found' }).locator('small')).toHaveText(['1999', '2020 · Series']);
	await page.getByRole('list', { name: 'Found' }).getByRole('button', { name: /The Matrix 1999/ }).click();
	const movie = page.getByRole('dialog', { name: 'Movies' }).getByRole('article', { name: 'The Matrix' }); // in a gro window
	await expect(movie.locator('.line').first()).toHaveText('1999 · 2 h 16 min');
	await expect(movie.locator('.line').nth(1)).toHaveText('Action, Science Fiction');
	// Where to watch is a card of its own beside the facts.
	const [about, where] = [await movie.getByRole('region', { name: 'About' }).boundingBox(), await movie.getByRole('region', { name: /Where to watch/ }).boundingBox()];
	expect(where!.x).toBeGreaterThan(about!.x + about!.width - 1);
	await expect(movie.getByRole('region', { name: 'Details' })).toContainText('Metacritic73');
	await expect(movie.getByRole('link', { name: 'IMDb 8.7 out of 10' })).toHaveAttribute('href', 'https://www.imdb.com/title/tt0133093/');
	await expect(movie.getByRole('link', { name: 'Rotten Tomatoes 83%' })).toHaveAttribute('href', /rottentomatoes\.com\/search\?search=The%20Matrix/);
	await expect(movie.getByRole('list', { name: 'Cast' }).locator('b')).toHaveText(['Keanu Reeves', 'Carrie-Anne Moss']);
	await expect(movie.getByRole('heading', { name: 'Where to watch in Sweden' })).toBeVisible();
	await expect(movie.getByRole('list', { name: 'Where to watch' }).locator('small')).toHaveText(['Subscription', 'Rent · Buy']);
	await expect(movie.getByRole('link', { name: 'Watch on Max' })).toHaveAttribute('href', matrix.watch.link);
	expect(asked).toContain('id=603&type=movie&country=SE');

	// Closing the window: the new ones were there all along.
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Movies' })).toBeHidden();
	await expect(cards.locator('.card')).toHaveCount(30);
	// Load more: added below, none of those shown again; fewer than asked for means no more left.
	await page.getByRole('button', { name: 'Load more' }).click();
	await expect(cards.locator('.card')).toHaveCount(31);
	await expect(cards.locator('.card .title').last()).toHaveText('Another Show');
	expect(new URLSearchParams(asked.at(-1)).get('not')).toBe(['tv:99', 'movie:603', ...filler.map((f) => `tv:${f.id}`)].join(','));
	await expect(page.getByRole('button', { name: 'Load more' })).toBeHidden();
	await page.getByRole('button', { name: 'New picks' }).click();
	await expect(cards.locator('.card')).toHaveCount(1);
	expect(picks()).toHaveLength(3);

	// Filters that combine: a genre, then Series and Acclaimed with it (any within a row, all rows at once).
	await lists.getByRole('button', { name: 'Drama' }).click();
	await expect(lists.getByRole('button', { name: 'Drama' })).toHaveAttribute('aria-pressed', 'true');
	await expect(lists.getByRole('button', { name: 'Mix' })).toHaveAttribute('aria-pressed', 'false');
	await expect.poll(() => new URLSearchParams(asked.at(-1)).get('genres')).toBe('drama');
	await lists.getByRole('button', { name: 'Series' }).click();
	await lists.getByRole('button', { name: 'Acclaimed' }).click();
	await expect.poll(() => [...new URLSearchParams(asked.at(-1))].filter(([k]) => ['types', 'lists', 'genres'].includes(k))).toEqual([['lists', 'acclaimed'], ['genres', 'drama'], ['types', 'tv']]);

	// Favorites: a star on a card; Favorites shows them (no asking); a star in the window takes one out.
	await expect(cards.locator('.card')).toHaveCount(1);
	await cards.locator('.card').first().hover();
	await cards.getByRole('button', { name: 'Add to favorites: A New Show' }).click();
	await expect(cards.getByRole('button', { name: 'Take out of favorites: A New Show' })).toBeVisible();
	const before = asked.length;
	await lists.getByRole('button', { name: 'Favorites' }).click();
	await expect(cards.locator('.card .title')).toHaveText(['A New Show']);
	expect(asked.length).toBe(before);
	await page.getByLabel('Search movies').fill('matrix');
	await page.getByLabel('Search movies').press('Enter');
	await page.getByRole('list', { name: 'Found' }).getByRole('button', { name: /The Matrix 1999/ }).click();
	const win = page.getByRole('dialog', { name: 'Movies' });
	await win.getByRole('button', { name: 'Add to favorites' }).click();
	await expect(win.getByRole('button', { name: 'A favorite' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(cards.locator('.card .title')).toHaveText(['A New Show']); // Series still picked: the movie is hidden
	await lists.getByRole('button', { name: 'Series' }).click();
	await expect(cards.locator('.card .title')).toHaveText(['The Matrix', 'A New Show']); // newest first
});

test('News: kinds ticked (everything new from their feeds, mixed by time with a topic), then one kind the week’s biggest and another from the world', async ({ page, request }) => {
	const minutes = (m: number) => new Date(Date.now() - m * 60_000).toUTCString();
	const item = (title: string, source: string, m: number) => `<item><title>${title} - ${source}</title><link>https://news.example/${encodeURIComponent(title)}</link><pubDate>${minutes(m)}</pubDate><source url="https://www.${source.toLowerCase()}.com">${source}</source></item>`;
	const asked: string[] = [];
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		asked.push(url);
		const items = url.startsWith('https://news.google.com/rss?') ? [item('Election called', 'SVT', 30)]
			: url.includes('goodnewsnetwork') ? [item('Bees are back', 'GNN', 5)]
			: url.includes('/rss/search') ? [item('Arsenal win the cup', 'BBC', 10)] : [];
		route.fulfill({ contentType: 'application/rss+xml', body: `<rss><channel><title>News</title>${items.join('')}</channel></rss>` });
	});
	const biggest: string[] = [];
	await page.route('**/api/news?*', (route) => {
		biggest.push(new URL(route.request().url()).search);
		route.fulfill({ json: [{ title: 'The week’s big one', link: 'https://news.example/big', source: 'BBC', site: 'bbc.co.uk', time: Date.now() - 3 * 86_400_000, topic: 1 }] });
	});
	const dialog = await addOfType(page, 'News');
	const kinds = dialog.getByRole('group', { name: 'Kinds of news' });
	await kinds.getByRole('button', { name: 'News', exact: true }).click();
	await kinds.getByRole('button', { name: 'Good news' }).click();
	await expect(kinds.getByRole('button', { name: 'Good news' })).toHaveAttribute('aria-pressed', 'true');
	await dialog.getByLabel('New topic').fill('Arsenal');
	await dialog.getByLabel('New topic').press('Enter');
	await dialog.getByRole('button', { name: 'Remove United States' }).click();
	await dialog.getByRole('button', { name: 'Remove United Kingdom' }).click();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'feed');
	expect(JSON.parse(made.config.simple.values.kinds)).toEqual({ regular: { n: 3, how: 'all' }, good: { n: 3, how: 'all' } });
	const tile = page.locator(`[data-module="${made.id}"]`);
	// Everything new: the kinds' own feeds, mixed by time with the topic.
	await expect(tile.locator('li .title')).toHaveText(['Bees are back', 'Arsenal win the cup', 'Election called']);
	await expect(tile.locator('li .topic')).toHaveText(['Good news', 'Arsenal', 'News']);
	expect(asked).toContain('https://news.google.com/rss?hl=sv&gl=SE&ceid=SE:sv');
	expect(biggest).toHaveLength(0);

	// News: the week's 4 biggest, from the world; Good news stays everything new. Each its own; the topic shows everything.
	const edit = await editModule(page, `[data-module="${made.id}"]`);
	const mine = edit.getByRole('list', { name: 'Your news' });
	await mine.getByRole('button', { name: /^News/ }).click();
	await expect(edit.getByLabel('How many News')).toBeDisabled(); // Everything new: no number
	await edit.getByRole('group', { name: 'How much News' }).getByRole('button', { name: 'Week’s biggest' }).click();
	await edit.getByLabel('How many News').fill('4');
	await edit.getByLabel('How many News').press('Tab');
	await edit.getByLabel('Add a country to News').selectOption({ label: 'World (in English)' });
	await expect(mine.locator('.head').first()).toContainText('Week’s biggest · 4 · World');
	// Local: its city, in News from's first country; Music and Tabloid are no longer kinds.
	await expect(edit.getByRole('group', { name: 'Kinds of news' }).getByRole('button')).toHaveText(['News', 'Local', 'Good news', 'Sports', 'Entertainment', 'Science', 'Tech', 'Business', 'Health', 'Gaming']);
	await edit.getByRole('group', { name: 'Kinds of news' }).getByRole('button', { name: 'Local' }).click();
	await edit.getByLabel('City').fill('Göteborg');
	await edit.getByLabel('City').press('Tab');
	await expect(mine.getByRole('button', { name: /^Local/ })).toContainText('Everything new · Göteborg (Sweden)');
	// The country list's words are black on the browser's white list (they were white on white).
	expect(await edit.getByLabel('Add a country to Local').locator('option').nth(1).evaluate((o) => getComputedStyle(o).color)).toBe('rgb(0, 0, 0)');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await expect(tile.locator('li .title')).toHaveText(['Bees are back', 'Arsenal win the cup', 'The week’s big one']);
	await expect(tile.locator('li .topic')).toHaveText(['Good news', 'Arsenal', 'News']);
	expect(asked.some((u) => u.startsWith('https://news.google.com/rss/headlines/section/geo/Göteborg?hl=sv&gl=SE'))).toBe(true);
	expect(JSON.parse(new URLSearchParams(biggest.at(-1)).get('kinds')!)).toEqual([{ id: 'regular', n: 4, span: 'week', places: ['WORLD'], first: 1 }]);

	// A card opens the article read in a gro window (made safe on gro's server); one that cannot be read says so.
	await page.route('**/api/reader?url=*', (route) => {
		const url = new URL(route.request().url()).searchParams.get('url') ?? '';
		if (url.includes('Bees')) return route.fulfill({ json: { url: 'https://gnn.example/bees', title: 'Bees are back', site: 'Good News Network', byline: 'Andy', published: '2026-10-14T08:00:00Z', image: '', html: '<p>The bees came back to the valley.</p>' + '<p>More about bees, line after line.</p>'.repeat(80), words: 400 } });
		route.fulfill({ status: 502, json: { message: 'The site answered 403.' } });
	});
	await expect(tile.getByRole('link', { name: 'Open Bees are back on the site' })).toHaveAttribute('href', /Bees%20are%20back/);
	await tile.getByRole('link', { name: 'Bees are back' }).first().click();
	const reader = page.getByRole('dialog', { name: 'Good News Network' });
	await expect(reader.getByRole('article', { name: 'Bees are back' })).toContainText('The bees came back to the valley.');
	await expect(reader.locator('.by')).toHaveText('Good News Network · Andy · 14 October 2026');
	await expect(reader.getByRole('link', { name: 'Open on the site' })).toHaveAttribute('href', 'https://gnn.example/bees');
	// A long article scrolls inside the window.
	const reading = reader.locator('.reading');
	await reading.hover();
	await page.mouse.wheel(0, 600);
	await expect.poll(() => reading.evaluate((e) => e.scrollTop)).toBeGreaterThan(100);
	await page.keyboard.press('Escape');
	await expect(reader).toBeHidden();
	await tile.getByRole('link', { name: 'Arsenal win the cup' }).first().click();
	await expect(page.getByRole('dialog', { name: 'BBC' })).toContainText('The site answered 403.');
	await expect(page.getByRole('dialog', { name: 'BBC' }).getByRole('link', { name: 'Open it on the site' })).toBeVisible();
	await page.keyboard.press('Escape');

	// Open in: a new tab instead, in Edit.
	const again = await editModule(page, `[data-module="${made.id}"]`);
	await again.getByRole('group', { name: 'Open articles in' }).getByRole('button', { name: 'A new tab' }).click();
	await again.getByRole('button', { name: 'Save' }).click();
	await expect(tile.getByRole('link', { name: 'Arsenal win the cup' }).first()).toHaveAttribute('target', '_blank');
	await expect(tile.getByRole('link', { name: 'Open Arsenal win the cup on the site' })).toHaveCount(0); // the card itself opens a tab
});

test('card columns (YouTube, Wikipedia, Movies, News): one per 3 cells of the tile, fewer when cards would go under 10em', async ({ page, request }) => {
	const pg = (i: number) => ({ title: `Place ${i}`, extract: 'An opening long enough to count as one. '.repeat(3), description: 'A place', fullurl: `https://en.wikipedia.org/wiki/P${i}`, thumbnail: { source: `https://upload.wikimedia.org/p${i}.jpg`, width: 320, height: 200 } });
	await page.route('**/api/data?url=*', (route) => route.fulfill({ json: { query: { pages: Array.from({ length: 8 }, (_, i) => pg(i)) } } }));
	const columns = async (w: number, viewport: number, textSize = 13) => {
		await page.setViewportSize({ width: viewport, height: 1000 });
		const d = await (await request.get('/api/dashboard')).json();
		d.modules = [{ id: 'wiki', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'wikipedia', values: { textSize } } } }];
		d.layouts.lg = [{ moduleId: 'wiki', x: 0, y: 0, w, h: 30 }];
		await request.put('/api/dashboard', { data: d });
		await page.reload();
		const cards = page.getByRole('list', { name: 'Articles' }).locator('.art');
		await expect(cards).not.toHaveCount(0);
		return new Set(await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)))).size;
	};
	expect(await columns(17, 1920)).toBe(2); // 8.5 cells
	expect(await columns(18, 1920)).toBe(3); // 9 cells
	expect(await columns(24, 1920)).toBe(4); // 12 cells
	expect(await columns(24, 1024)).toBeLessThan(4); // a small screen: the 10em floor
	expect(await columns(24, 1366, 20)).toBeLessThan(4); // big text on a laptop: the floor too
});

test('Wikipedia: random articles as cards on load (pictured ones first), a search, the opening section in the tile with a link to the whole; Save to bord on a card and in the window', async ({ page, request }) => {
	// A board on the dashboard, for Save to board.
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'bd', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'board', values: {} } } });
	d.layouts.lg.push({ moduleId: 'bd', x: 40, y: 30, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const long = 'A long opening that says what this is about, more than a stub has to say about anything at all here. '.repeat(2);
	const pg = (title: string, extract: string, thumb = '', index?: number) => ({ title, extract, index, description: `About ${title}`, fullurl: `https://en.wikipedia.org/wiki/${title}`, ...(thumb && { thumbnail: { source: `https://upload.wikimedia.org/${thumb}.jpg` } }) });
	const asked: string[] = [];
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		asked.push(url);
		const pages = url.includes('generator=random')
			? [pg('Stub', 'Short.', 's'), ...Array.from({ length: 7 }, (_, i) => pg(`Place ${i}`, long, `p${i}`))]
			: url.includes('generator=search')
				? [pg('White stork', 'A bird.', '', 2), pg('Stork', 'Storks are birds.', '', 1)]
				: [pg('Stork', 'Storks are large birds.\nThey live in Africa and Europe.\n\n== Habitat ==\nWetlands.\n\n== References ==\nA book.', 'stork')];
		route.fulfill({ json: { query: { pages } } });
	});
	// Pictures through gro: a stand-in, never the internet.
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
	await page.route('**/api/picture?**', (route) => route.fulfill({ contentType: 'image/png', body: png }));
	const dialog = await addOfType(page, 'Wikipedia');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	const cards = page.getByRole('list', { name: 'Articles' });
	await expect(cards.locator('.art')).toHaveCount(6);
	await expect(cards.locator('.art .title').first()).toHaveText('Place 0'); // pictured ones with an opening first, not the stub
	expect(asked[0]).toMatch(/^https:\/\/en\.wikipedia\.org\/w\/api\.php\?.*generator=random/);

	await page.getByLabel('Search Wikipedia').fill('stork');
	await page.getByLabel('Search Wikipedia').press('Enter');
	await expect(page.getByRole('list', { name: 'Found' }).locator('b')).toHaveText(['Stork', 'White stork']);
	await page.getByRole('list', { name: 'Found' }).getByRole('button', { name: /^Stork/ }).click();
	const article = page.getByRole('dialog', { name: 'Wikipedia' }).getByRole('article', { name: 'Stork' }); // in a gro window
	await expect(article.locator('.text > p').first()).toHaveText('Storks are large birds.');
	await expect(article.getByRole('heading', { name: 'Habitat' })).toBeVisible(); // the whole article, its sections
	await expect(article).not.toContainText('A book.'); // up to the references
	await expect(article.getByRole('link', { name: 'The article on Wikipedia' })).toHaveAttribute('href', 'https://en.wikipedia.org/wiki/Stork');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Wikipedia' })).toBeHidden();
	await expect(cards.locator('.art')).toHaveCount(6);
	// A card opens it too.
	await cards.getByRole('button', { name: 'Open Place 1' }).click();
	await expect(page.getByRole('dialog', { name: 'Wikipedia' }).getByRole('article')).toBeVisible();
	// Save to board, in the window and on a card: links on board's Landing board.
	await page.getByRole('dialog', { name: 'Wikipedia' }).getByRole('button', { name: 'Save to board' }).click();
	await expect(page.getByRole('dialog', { name: 'Wikipedia' }).getByRole('button', { name: 'Saved to board' })).toBeVisible();
	await page.keyboard.press('Escape');
	await cards.locator('.art').first().hover();
	await cards.getByRole('button', { name: 'Save to board: Place 0' }).click();
	await expect(cards.getByRole('button', { name: 'Saved to board: Place 0' })).toBeVisible();
	await page.waitForTimeout(800);
	const landing = JSON.parse((await (await request.get('/api/boards')).json()).boards)[0];
	expect(landing.name).toBe('Landing');
	expect(landing.pieces.map((p: { kind: string; url: string; title: string }) => [p.kind, p.url, p.title])).toEqual([
		['link', 'https://en.wikipedia.org/wiki/Stork', 'Stork'], // the test's stand-in answers every article with Stork
		['link', 'https://en.wikipedia.org/wiki/Place 0', 'Place 0']
	]);
	// Each a card: its picture kept in gro's picture store, and where it is from.
	for (const p of landing.pieces) {
		expect(p.src).toMatch(/^\/api\/images\//);
		expect(p.about).toBe('Wikipedia');
		expect((await request.get(p.src)).ok()).toBe(true);
	}
	// On board: the card shows its picture, title and where it is from.
	await page.locator('[data-module="bd"]').getByRole('button', { name: 'board' }).click();
	const tool = page.getByRole('dialog', { name: 'board' });
	await expect(tool.locator('.link.card')).toHaveCount(2);
	await expect(tool.locator('.link.card img').first()).toHaveAttribute('src', landing.pieces[0].src);
	await expect(tool.locator('.link.card').first()).toContainText('Wikipedia');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'Other random articles' }).click();
	await expect.poll(() => asked.filter((u) => u.includes('generator=random')).length).toBe(2);
});

test('Text: its words on several lines, Enter in its Name making a new one; a new Text as tall as its lines', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Text');
	await dialog.getByRole('textbox', { name: 'Name' }).fill('Good morning\nAlex');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string; values: { text?: string } } } }) => m.config.simple?.template === 'header' && m.config.simple.values.text?.includes('\n'));
	const words = page.locator(`[data-module="${made.id}"] .header span`);
	await expect(words).toHaveText('Good morning\nAlex', { useInnerText: true });
	const box = (await words.boundingBox())!;
	expect(box.height).toBeGreaterThan(1.8 * Number.parseFloat(await words.evaluate((e) => getComputedStyle(e).fontSize))); // two lines, not one
});

test('Text: B, I and Highlight put marks round the picked words, and the tile shows them bold, italic and in the Accent', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Text');
	const words = dialog.getByRole('textbox', { name: 'Name' });
	await words.fill('Hello big world');
	await words.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(6, 9)); // "big"
	await dialog.getByRole('group', { name: 'Marks' }).getByRole('button', { name: 'B', exact: true }).click();
	await expect(words).toHaveValue('Hello **big** world');
	await words.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(14, 19)); // "world"
	await dialog.getByRole('group', { name: 'Marks' }).getByRole('button', { name: 'Highlight' }).click();
	await expect(words).toHaveValue('Hello **big** ==world==');
	await words.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(0, 5)); // "Hello"
	await dialog.getByRole('group', { name: 'Marks' }).getByRole('button', { name: 'I', exact: true }).click();
	await expect(words).toHaveValue('*Hello* **big** ==world==');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string; values: { text?: string } } } }) => m.config.simple?.values.text === '*Hello* **big** ==world==');
	const tile = page.locator(`[data-module="${made.id}"] .header`);
	await expect(tile.locator('em')).toHaveText('Hello');
	await expect(tile.locator('strong')).toHaveText('big');
	await expect(tile.locator('mark')).toHaveText('world');
	await expect(tile.locator('span')).toHaveText('Hello big world'); // the marks themselves never show
	const [accent, highlight] = await tile.locator('mark').evaluate((e) => [getComputedStyle(e).getPropertyValue('--tile-accent').trim(), getComputedStyle(e).color]);
	expect(accent).not.toBe('');
	const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
	expect(highlight).toBe(rgb(accent)); // the tile's Accent (the text colour itself when no palette colour reads on the tile)
});

test('Fast Note: a small Note where the menu was, typed in at once; Paper in Edit; Hide shows only its name, a double click opens it, Show brings the words back', async ({ page, request }) => {
	await (await openMenu(page)).getByRole('button', { name: 'Fast Note' }).click();
	await expect(page.locator('[data-module] textarea:focus')).toHaveCount(1); // the cursor is in it
	await page.keyboard.type('Call mother');
	await page.waitForTimeout(800);
	const find = async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string; values?: { text?: string } } } }) => m.config.simple?.template === 'note' && m.config.simple.values?.text?.startsWith('Call mother'));
	const made = await find();
	expect(made).toBeTruthy();
	const tile = page.locator(`[data-module="${made.id}"]`);
	const menuOf = async () => {
		await tile.click({ button: 'right', position: { x: 3, y: 3 } });
		return page.getByRole('region', { name: 'Module menu' });
	};

	// Paper: the tile's background, a real blackboard; its words worked out light on it.
	await (await menuOf()).getByRole('button', { name: 'Edit' }).click();
	const edit = page.getByRole('dialog', { name: MODULES });
	await edit.getByRole('group', { name: 'Paper' }).getByRole('button', { name: 'Blackboard' }).click();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await page.waitForTimeout(800);
	expect((await find()).look).toMatchObject({ background: '#1b211e', solid: 100, texture: 'chalk' }); // fully solid, with chalk dust
	await expect(page.locator('path.grain')).toHaveCount(1);

	// Hide: only its name, never its words; a single click does nothing, a double click opens it in a window.
	await (await menuOf()).getByRole('button', { name: 'Hide', exact: true }).click();
	const lid = tile.locator('.closed');
	await expect(lid).toBeVisible();
	await expect(tile).not.toContainText('Call mother');
	await expect(lid).toContainText('Note');
	await lid.click();
	await expect(page.getByRole('dialog', { name: 'Note' })).toBeHidden();
	await lid.dblclick();
	const win = page.getByRole('dialog', { name: 'Note' });
	await expect(win.getByRole('textbox', { name: 'Note' })).toHaveValue('Call mother');
	await win.getByRole('textbox', { name: 'Note' }).fill('Call mother today');
	await page.keyboard.press('Escape');
	await expect(win).toBeHidden();
	await expect(tile).not.toContainText('Call mother');

	// Show: the words back on the tile.
	await (await menuOf()).getByRole('button', { name: 'Show', exact: true }).click();
	await expect(tile.getByRole('textbox', { name: 'Note' })).toHaveValue('Call mother today');
});

test('a Note\'s Paper For all changes every Note on the dashboard; For future makes new Notes start on it', async ({ page, request }) => {
	const note = (id: string, text: string) => ({ id, type: 'module', look: { header: true }, config: { name: '', edited: false, simple: { template: 'note', values: { text } } } });
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [note('n1', 'One'), note('n2', 'Two')];
	d.layouts.lg = [{ moduleId: 'n1', x: 0, y: 0, w: 6, h: 6 }, { moduleId: 'n2', x: 8, y: 0, w: 6, h: 6 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const now = async () => (await (await request.get('/api/dashboard')).json()) as { settings: { notePaper?: string }; modules: { id: string; look: { background?: string; texture?: string }; config: { simple: { values: Record<string, unknown> } } }[] };
	const editPaper = async (id: string, paper: string, forWhom: string) => {
		await page.locator(`[data-module="${id}"]`).click({ button: 'right', position: { x: 20, y: 6 } });
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
		const edit = page.getByRole('dialog', { name: MODULES });
		await edit.getByRole('group', { name: 'Paper', exact: true }).getByRole('button', { name: paper }).click();
		await edit.getByRole('group', { name: 'Paper for' }).getByRole('button', { name: forWhom }).click();
		await edit.getByRole('button', { name: 'Save' }).click();
		await expect(edit).toBeHidden();
		await page.waitForTimeout(800);
	};

	// For all: both Notes on Paper.
	await editPaper('n1', 'Paper', 'For all');
	let saved = await now();
	expect(saved.modules.map((m) => [m.look.background, m.look.texture, m.config.simple.values.paper])).toEqual([['#f1ece2', 'paper', 'paper'], ['#f1ece2', 'paper', 'paper']]);
	expect(saved.modules.every((m) => (m.config.simple.values.paperFor ?? 'this') === 'this')).toBe(true); // For all is never kept
	expect(saved.settings.notePaper ?? 'palette').toBe('palette'); // new ones not changed

	// For future: this one on the Blackboard, and a Fast Note starts on it; the other stays on Paper.
	await editPaper('n2', 'Blackboard', 'For future');
	saved = await now();
	expect(saved.settings.notePaper).toBe('board');
	expect(saved.modules.find((m) => m.id === 'n1')!.look.texture).toBe('paper');
	expect(saved.modules.find((m) => m.id === 'n2')!.look.texture).toBe('chalk');
	await (await openMenu(page)).getByRole('button', { name: 'Fast Note' }).click();
	await expect(page.locator('[data-module] textarea:focus')).toHaveCount(1);
	await page.keyboard.type('New one');
	await page.waitForTimeout(800);
	const fresh = (await now()).modules.find((m) => m.config.simple.values.text === 'New one')!;
	expect([fresh.look.background, fresh.look.texture, fresh.config.simple.values.paper]).toEqual(['#1b211e', 'chalk', 'board']);
});

test('"+" on an empty dashboard; a click opens a window: Settings, New module, a folder (hidden, or on another dashboard); Settings → Folders shows a hidden one again', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [];
	d.layouts.lg = [];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const empty = page.locator('button.empty-add');
	await expect(empty).toBeVisible();
	await empty.click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await pickType(dialog, 'Note');
	await page.getByRole('dialog', { name: 'Note' }).getByRole('button', { name: 'Save' }).click();
	await expect(empty).toHaveCount(0); // gone once something is there
	await page.waitForTimeout(800); // the page's own save, before the test writes the dashboard

	// A hidden folder (no tile), opened from a click on an Icon / Logo / Pic.
	const mod = (id: string, template: string, values = {}) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
	const inside = mod('in', 'note', { text: 'inside' });
	const folder = { id: 'f', type: 'folder', look: { hidden: true }, config: { title: 'Tools', modules: [inside], layouts: { lg: [{ moduleId: 'in', x: 0, y: 0, w: 4, h: 4 }], md: [], sm: [] } } };
	const now = await (await request.get('/api/dashboard')).json();
	now.modules = [mod('pic', 'picture', { face: 'logo', click: 'open', win: 'folder:home:f' }), folder];
	now.layouts.lg = [{ moduleId: 'pic', x: 0, y: 0, w: 4, h: 4 }];
	expect((await request.put('/api/dashboard', { data: now })).ok()).toBe(true);
	await page.reload();
	await expect(page.locator('[data-module="f"]')).toHaveCount(0);
	const pic = page.locator('[data-module="pic"]');
	await pic.getByRole('button', { name: 'Open the folder' }).click();
	const tools = page.getByRole('dialog', { name: 'Tools' });
	await expect(tools.locator('[data-module="in"]')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(tools).toBeHidden();

	// The click's windows in Edit: Settings, New module, then every folder by dashboard.
	await pic.click({ button: 'right', position: { x: 4, y: 4 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const edit = page.getByRole('dialog', { name: MODULES });
	await expect(edit.getByLabel('Opens', { exact: true }).locator('option')).toHaveText(['Settings', 'New module', 'Tools (hidden)']);
	await edit.getByLabel('Opens', { exact: true }).selectOption({ label: 'New module' });
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await pic.getByRole('button', { name: 'Open New module' }).click();
	await expect(page.getByRole('dialog', { name: 'New module' })).toBeVisible();
	await page.keyboard.press('Escape');

	// Settings → Folders: the hidden one, opened, and its tile back.
	await page.locator('.grid').first().click({ button: 'right', position: { x: 900, y: 500 } });
	await page.getByRole('region', { name: 'Dashboard menu' }).getByRole('button', { name: 'Settings' }).click();
	const settings = page.getByRole('dialog', { name: 'Settings' });
	const card = settings.getByRole('region', { name: 'Folders' });
	await card.getByLabel('Tools on the dashboard').check();
	await expect(page.locator('[data-module="f"]')).toHaveCount(1);
	await page.keyboard.press('Escape');
	await page.waitForTimeout(800); // the page's own save first

	// A folder of another dashboard opens here, without going there.
	const made = await (await request.post('/api/dashboards', { data: { name: 'Work', from: 'home' } })).json();
	made.modules.push({ id: 'wf', type: 'folder', look: {}, config: { title: 'Clients', modules: [mod('wn', 'note', { text: 'far' })], layouts: { lg: [{ moduleId: 'wn', x: 0, y: 0, w: 4, h: 4 }], md: [], sm: [] } } });
	made.layouts.lg.push({ moduleId: 'wf', x: 8, y: 0, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: made })).ok()).toBe(true);
	const home = await (await request.get('/api/dashboard')).json();
	home.modules.find((m: { id: string }) => m.id === 'pic').config.simple.values = { face: 'logo', click: 'open', win: `folder:${made.id}:wf` };
	expect((await request.put('/api/dashboard', { data: home })).ok()).toBe(true);
	await page.reload();
	await pic.getByRole('button', { name: 'Open the folder' }).click();
	const far = page.getByRole('dialog', { name: 'Clients' });
	await expect(far.locator('[data-module="wn"]')).toBeVisible();
	await expect(far.getByRole('button', { name: 'On Work' })).toBeVisible();
	await expect(page).toHaveURL(/\/$/); // still on Home
});

test('Icon / Logo / Pic: a plain SVG under Picture keeps its own colours on Auto, and takes a colour once one is picked', async ({ page, request }) => {
	const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#0a0"/></svg>').toString('base64');
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 's', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'picture', values: { face: 'pic', iconSource: 'file', iconPicture: svg, logoSvg: true, fit: 'fit' } } } }];
	d.layouts.lg = [{ moduleId: 's', x: 0, y: 0, w: 4, h: 4 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="s"]');
	await expect(tile.locator('img')).toHaveCount(1); // Auto: as it is
	const edit = await editModule(page, '[data-module="s"]');
	await edit.getByLabel('Own colour').fill('#ff0000');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await expect(tile.locator('.mono')).toHaveCSS('background-color', 'rgb(255, 0, 0)');
});

test('Icon / Logo / Pic: on a click a site, or a module of this dashboard used as if clicked (färg opens), or Settings', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	const mod = (id: string, template: string, values = {}) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
	d.modules = [mod('logo', 'picture', { face: 'logo', click: 'site', href: 'example.com' }), mod('pal', 'palettes')];
	d.layouts.lg = [{ moduleId: 'logo', x: 0, y: 0, w: 6, h: 3 }, { moduleId: 'pal', x: 8, y: 0, w: 2, h: 2 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const logo = page.locator('[data-module="logo"]');
	await expect(logo.getByRole('link')).toHaveAttribute('href', 'https://example.com'); // https:// added
	await expect(logo.getByRole('link')).toHaveAttribute('target', '_blank');
	await logo.click({ button: 'right', position: { x: 5, y: 5 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const edit = page.getByRole('dialog', { name: MODULES });
	await edit.getByRole('group', { name: 'On a click' }).getByRole('button', { name: 'Open' }).click();
	await expect(edit.getByLabel('Opens', { exact: true }).locator('option')).toHaveText(['Settings', 'New module', 'palette']); // no folders here; this dashboard's modules last
	await edit.getByLabel('Opens', { exact: true }).selectOption({ label: 'palette' });
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await logo.getByRole('button').click();
	await expect(page.getByRole('dialog', { name: 'palette' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'palette' })).toBeHidden();
	await logo.click({ button: 'right', position: { x: 5, y: 5 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	await edit.getByLabel('Opens', { exact: true }).selectOption({ label: 'Settings' });
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await logo.getByRole('button', { name: 'Open Settings' }).click();
	await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test('Icon / Logo / Pic: gro’s logo or your own, filling the tile, placed where Edit says, in the text colour or its own; solid and an outline', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Icon / Logo / Pic');
	await dialog.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'Logo' }).click();
	await dialog.getByRole('group', { name: 'Logo', exact: true }).getByRole('button', { name: 'gro icon' }).click();
	await dialog.getByLabel('Place', { exact: true }).selectOption({ label: 'Left' });
	await dialog.getByRole('group', { name: 'Background' }).getByRole('button', { name: 'None' }).click();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string; config: { simple?: { template: string } } }) => m.config.simple?.template === 'picture' && m.id !== 'add');
	const logo = page.locator(`[data-module="${made.id}"] .mono`);
	expect(await logo.evaluate((e) => getComputedStyle(e).maskImage)).toContain('/gro_logo_icon_01.svg');
	await expect(logo).toHaveCSS('mask-position', '0% 50%');
	expect(await logo.evaluate((e) => getComputedStyle(e).backgroundColor === getComputedStyle(e).color)).toBe(true); // the text colour
	expect(made.look.background).toBe('none');

	// Your own, as a plain SVG: drawn in a colour of your choosing.
	let edit = await editModule(page, `[data-module="${made.id}"]`);
	const chooser = page.waitForEvent('filechooser');
	await edit.getByRole('group', { name: 'Logo', exact: true }).getByRole('button', { name: 'Your own' }).click(); // picks a file at once
	await (await chooser).setFiles({ name: 'mine.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>') });
	await edit.getByLabel('Own colour').fill('#ff0000');
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	expect(await logo.evaluate((e) => getComputedStyle(e).maskImage)).toMatch(/\/api\/images\//);
	await expect(logo).toHaveCSS('background-color', 'rgb(255, 0, 0)');

	// Picture solid, and an outline in a colour of its own.
	edit = await editModule(page, `[data-module="${made.id}"]`);
	await edit.getByLabel('Picture solid', { exact: true }).fill('60');
	await edit.getByLabel('Outline', { exact: true }).fill('3');
	await edit.getByRole('group', { name: 'Outline colour' }).getByRole('button', { name: 'Amber', exact: true }).click();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	const art = page.locator(`[data-module="${made.id}"] .picture`);
	await expect(art).toHaveCSS('opacity', '0.6');
	await expect(page.locator(`[data-module="${made.id}"] feMorphology`)).toHaveAttribute('radius', '3');
});

test('a border from Settings goes round a group, never between its members; a tile alone keeps its own', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.settings.look = { ...d.settings.look, border: 2, borderColour: '#87c294' };
	const mod = (id: string) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'note', values: { text: id } } } });
	d.modules = [mod('a'), mod('b'), mod('c'), mod('alone')];
	d.layouts.lg = [{ moduleId: 'a', x: 0, y: 0, w: 4, h: 4 }, { moduleId: 'b', x: 4, y: 0, w: 4, h: 4 }, { moduleId: 'c', x: 4, y: 4, w: 7, h: 4 }, { moduleId: 'alone', x: 20, y: 0, w: 4, h: 4 }];
	d.groups = [{ id: 'g', memberIds: ['a', 'b', 'c'] }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	for (const id of ['a', 'b', 'c']) await expect(page.locator(`[data-shape="${id}"]`)).toHaveAttribute('stroke', 'transparent');
	// Drawn under the tiles, twice as wide, so only the outside half shows.
	await expect(page.locator('.shapes path.halo')).toHaveCount(3);
	expect(await page.locator('.shapes path.halo').first().getAttribute('stroke-width')).toBe('4');
	await expect(page.locator('[data-shape="alone"]')).toHaveAttribute('stroke', '#87c294');
});

test("the resize handle is a small dot inside the tile's bottom-right corner, inside a rounded corner's curve too", async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.settings.look = { ...d.settings.look, gap: 10, corners: 0 };
	const mod = (id: string, radius?: string | number) => ({ id, type: 'module', look: radius === undefined ? {} : { radius }, config: { name: '', edited: false, simple: { template: 'note', values: { text: id } } } });
	d.modules = [mod('square'), mod('round', 24), mod('circle', 'circle')];
	d.layouts.lg = [{ moduleId: 'square', x: 0, y: 0, w: 8, h: 8 }, { moduleId: 'round', x: 10, y: 0, w: 8, h: 8 }, { moduleId: 'circle', x: 20, y: 0, w: 8, h: 8 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	for (const id of ['square', 'round', 'circle']) {
		await page.locator(`[data-module="${id}"]`).hover();
		const inside = await page.locator(`[data-module="${id}"] .resize`).evaluate((h, id) => {
			const r = h.getBoundingClientRect();
			const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
			const path = document.querySelector(`[data-shape="${id}"]`) as SVGPathElement;
			const m = path.getScreenCTM()!.inverse();
			const at = (x: number, y: number) => path.isPointInFill(new DOMPoint(x, y).matrixTransform(m));
			const edge = 3.5 / Math.SQRT2; // the dot's edge toward the corner, and a little more
			return { centre: at(cx, cy), edge: at(cx + edge + 1, cy + edge + 1), colour: getComputedStyle(h, '::after').backgroundColor };
		}, id);
		expect(inside.centre, id).toBe(true);
		expect(inside.edge, id).toBe(true);
		expect(inside.colour).toMatch(/^(rgba|color)\(/); // a faint shade, not a solid colour
	}
});

test('Settings tile: a button when small; from 3 × 3 cells every quick setting', async ({ page, request }) => {
	await page.setViewportSize({ width: 1920, height: 1080 }); // a 3 × 3 tile is 240 px here
	const d = await (await request.get('/api/dashboard')).json();
	expect((await request.post('/api/themes', { data: { name: 'Roomy', look: { ...d.settings.look, palette: 'Matador', corners: 30 }, dashboard: 'home' } })).ok()).toBe(true);
	const mod = (id: string) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'settings', values: {} } } });
	d.modules = [mod('small'), mod('mid'), mod('large')];
	d.layouts.lg = [{ moduleId: 'small', x: 0, y: 0, w: 4, h: 4 }, { moduleId: 'mid', x: 6, y: 0, w: 6, h: 6 }, { moduleId: 'large', x: 14, y: 0, w: 14, h: 30 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = (id: string) => page.locator(`[data-module="${id}"]`);
	const look = async () => (await (await request.get('/api/dashboard')).json()).settings.look;
	// Small: just the button.
	await expect(tile('small').getByRole('button', { name: 'Settings' })).toBeVisible();
	await expect(tile('small').getByRole('region', { name: 'Quick settings' })).toHaveCount(0);
	// 3 × 3 cells: everything (the tile scrolls to the rest).
	await expect(tile('mid').getByRole('button', { name: 'Use the theme Roomy' })).toBeAttached();
	await expect(tile('mid').getByRole('group', { name: 'Palette' }).getByRole('button')).toHaveCount(12);
	await expect(tile('mid').getByRole('button', { name: 'Grid dots' })).toBeAttached();
	await expect(tile('mid').getByLabel('Solid')).toBeAttached();
	expect(await tile('mid').locator('.quick').evaluate((q) => q.scrollWidth - q.clientWidth)).toBe(0); // never sideways
	await tile('mid').getByRole('button', { name: 'Snapshot now' }).click();
	await expect(tile('mid').getByRole('status')).toHaveText('Snapshot saved.');
	expect(await (await request.get('/api/snapshots?d=home')).json()).toHaveLength(1);
	// Large: palette, sliders and switches change the dashboard at once.
	const q = tile('large').getByRole('region', { name: 'Quick settings' });
	await q.getByRole('group', { name: 'Palette' }).getByRole('button', { name: 'Brandy' }).click();
	await q.getByLabel('Corners').fill('22');
	await q.getByLabel('Gap').fill('9');
	await q.getByLabel('Solid').fill('80');
	await expect(q.getByLabel('Dim')).toBeDisabled(); // no picture yet
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR4nGP438AARwgWXg4AfqIX8ZN1QJ4AAAAASUVORK5CYII=', 'base64');
	await q.getByLabel('Background picture file').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png });
	await expect(q.getByLabel('Dim')).toBeEnabled();
	await expect(q.getByRole('button', { name: 'Delete background picture' })).toBeVisible();
	await expect.poll(async () => !!(await look()).picture).toBe(true);
	await q.getByLabel('Dim').fill('60');
	await q.getByRole('button', { name: 'Status dots' }).click();
	await expect(q.getByRole('button', { name: 'Status dots' })).toHaveAttribute('aria-pressed', 'true');
	await expect.poll(async () => { const l = await look(); return [l.palette, l.corners, l.gap, l.solid, l.statusDots, l.pictureDim]; }).toEqual(['Brandy', 22, 9, 80, true, 60]);
	// A theme, asked first, from the tile.
	await tile('mid').getByRole('button', { name: 'Use the theme Roomy' }).click();
	await answer(page, 'Use');
	await expect.poll(async () => { const l = await look(); return [l.palette, l.corners]; }).toEqual(['Matador', 30]);
	await expect(tile('mid').getByRole('button', { name: 'Use the theme Roomy' })).toHaveAttribute('aria-pressed', 'true');
});

test('a tile that scrolls hands the scrolling to the page at its end; a name is a band like a Note’s', async ({ page, request }) => {
	const item = (i: number) => `<item><title>Story number ${i} - BBC</title><link>https://news.example/${i}</link><pubDate>${new Date(Date.now() - i * 60_000).toUTCString()}</pubDate><source url="https://www.bbc.com">BBC</source></item>`;
	await page.route('**/api/data?url=*', (route) => route.fulfill({ contentType: 'application/rss+xml', body: `<rss><channel>${Array.from({ length: 20 }, (_, i) => item(i)).join('')}</channel></rss>` }));
	const d = await (await request.get('/api/dashboard')).json();
	const mod = (id: string, template: string, values: object, header = false) => ({ id, type: 'module', look: { header }, config: { name: id === 'news' ? 'The news' : '', edited: false, simple: { template, values } } });
	d.modules = [mod('news', 'feed', { topics: JSON.stringify([{ q: 'Story' }]), countries: 'GB' }, true), mod('far', 'note', { text: 'Far down' })];
	d.layouts.lg = [{ moduleId: 'news', x: 0, y: 0, w: 16, h: 8 }, { moduleId: 'far', x: 0, y: 120, w: 4, h: 4 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const scroller = page.locator('[data-module="news"] .scroll');
	await expect(page.locator('[data-module="news"] li')).toHaveCount(20);
	// The name: a band, centred, at a Note's size.
	const name = page.locator('[data-module="news"] .header');
	await expect(name).toHaveText('The news');
	await expect(name).toHaveClass(/band/);
	await expect(name).toHaveCSS('font-size', '18px');
	// Scroll down in the tile: first the tile, and once it is at its bottom, the page.
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	await scroller.hover();
	for (let i = 0; i < 12; i++) {
		await page.mouse.wheel(0, 400);
		await page.waitForTimeout(60);
	}
	await expect.poll(() => scroller.evaluate((e) => e.scrollTop + e.clientHeight >= e.scrollHeight - 2)).toBe(true);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
});

test('Palettes: a colour bar is dragged to another place, its lock going with it', async ({ page }) => {
	const dialog = await addOfType(page, 'palette');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.getByRole('button', { name: 'palette' }).click();
	const tool = page.getByRole('dialog', { name: 'palette' });
	const hexes = tool.getByRole('textbox', { name: /^Colour \d$/ });
	const order = () => hexes.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
	await expect.poll(order).toEqual(['BEBBBB', '444054', '2F243A', 'FAC9B8', 'DB8A74']);
	await tool.getByRole('button', { name: 'Lock #444054' }).click();
	const bars = tool.locator('.colour');
	const from = (await bars.nth(1).boundingBox())!;
	const to = (await bars.nth(3).boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + 30);
	await page.mouse.down();
	await page.mouse.move(to.x + to.width / 2, to.y + 30, { steps: 12 });
	await page.mouse.up();
	await expect.poll(order).toEqual(['BEBBBB', '2F243A', 'FAC9B8', '444054', 'DB8A74']);
	await expect(tool.getByRole('button', { name: 'Unlock #444054' })).toBeVisible(); // still locked, in its new place
	// A press on a bar's button is not a drag.
	await tool.getByRole('button', { name: 'Copy #BEBBBB' }).click();
	await expect.poll(order).toEqual(['BEBBBB', '2F243A', 'FAC9B8', '444054', 'DB8A74']);
});

test('Text as an LED sign: Round ends makes the tile a pill; what stands between lines is picked', async ({ page, request }) => {
	const dialog = await addOfType(page, 'Text');
	await dialog.getByLabel('Style', { exact: true }).selectOption('led');
	await dialog.getByRole('group', { name: 'Ends' }).getByRole('button', { name: 'Round' }).click();
	await expect(dialog.getByLabel('Between lines').locator('option')).toHaveText(['gro logo', 'Star', 'Dot', 'Dash  –', 'Bar  |', 'Pac-Man', 'Smiling face', 'Your own']);
	// Your own: drawn dot by dot on a grid in Edit (greyed out until Your own is picked).
	const grid = dialog.getByRole('group', { name: 'Your own mark' });
	await expect(grid.getByRole('button').first()).toBeDisabled();
	await dialog.getByLabel('Between lines').selectOption({ label: 'Your own' });
	await grid.getByRole('button', { name: 'Row 1, column 2', exact: true }).click();
	await grid.getByRole('button', { name: 'Row 7, column 3', exact: true }).click();
	await expect(grid.getByRole('button', { name: 'Row 1, column 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const drawn = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { values: { appearance?: string } } } }) => m.config.simple?.values.appearance === 'led');
	expect(drawn.config.simple.values.mark).toBe('own');
	expect(drawn.config.simple.values.ownMark).toBe('0,1,40,0,0,0,0,0,0,0,0');
	await (await editModule(page, `[data-module="${drawn.id}"]`)).getByLabel('Between lines').selectOption({ label: 'Pac-Man' });
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.waitForTimeout(600);
	const made = (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string; values: { appearance?: string } } } }) => m.config.simple?.values.appearance === 'led');
	expect(made.config.simple.values.ends).toBe('round');
	expect(made.config.simple.values.mark).toBe('pacman');
	expect(made.look.radius).toBe('circle');
});

test('Themes: the whole look saved under a name, used again (after asking), the one worn ringed, deleted', async ({ page, request }) => {
	const settings = await openSettings(page);
	await settings.getByLabel('Corners').fill('30');
	await settings.getByLabel('Gap').fill('12');
	await settings.getByLabel('Theme name').fill('Round and roomy');
	await settings.getByRole('button', { name: 'Save as theme' }).click();
	await expect(settings.getByText('Saved “Round and roomy”.')).toBeVisible();
	const themes = settings.getByRole('list', { name: 'Themes' });
	await expect(themes.getByRole('button', { name: 'Use the theme Round and roomy' })).toHaveAttribute('aria-pressed', 'true');

	// Change the look: no longer worn. Use it again: asked first, then all of it comes back.
	await settings.getByLabel('Corners').fill('2');
	await settings.getByLabel('Gap').fill('0');
	await expect(themes.getByRole('button', { name: 'Use the theme Round and roomy' })).toHaveAttribute('aria-pressed', 'false');
	await themes.getByRole('button', { name: 'Use the theme Round and roomy' }).click();
	await answer(page, 'Use');
	await expect(settings.getByLabel('Corners')).toHaveValue('30');
	await expect(settings.getByLabel('Gap')).toHaveValue('12');
	await page.waitForTimeout(600);
	const look = (await (await request.get('/api/dashboard')).json()).settings.look;
	expect([look.corners, look.gap]).toEqual([30, 12]);

	// The same name again asks before replacing; delete asks too.
	await settings.getByLabel('Theme name').fill('Round and roomy');
	await settings.getByRole('button', { name: 'Save as theme' }).click();
	await answer(page, 'Cancel');
	await themes.getByRole('button', { name: 'Delete the theme Round and roomy' }).click();
	await answer(page, 'Delete');
	await expect(themes).toBeHidden();
	expect(await (await request.get('/api/themes')).json()).toEqual([]);
});

test('Ask: a question to an AI connection, the answer streamed in (safe Markdown), more questions, New, Copy; picked in Edit with its model; 1 × 1 grows out', async ({ page, request }) => {
	const c = await (await request.post('/api/connections', { data: { kind: 'anthropic', name: '', url: 'https://api.anthropic.com', secret: 'sk-test' } })).json();
	const asked: { connection: string; model: string; short: boolean; messages: { role: string; content: string }[] }[] = [];
	await page.route('**/api/ask?models=*', (route) => route.fulfill({ json: { models: ['claude-haiku-x', 'claude-sonnet-x'], auto: 'claude-haiku-x' } }));
	await page.route('**/api/ask', (route) => {
		const q = route.request().postDataJSON();
		asked.push(q);
		if (q.messages.at(-1).content === 'fail') return route.fulfill({ status: 502, json: { message: 'Claude did not accept the key (Settings → Connections).' } });
		return route.fulfill({ contentType: 'text/plain', body: q.messages.length > 1 ? 'Also **yes**.' : 'Stockholm. <b>not bold</b>' });
	});
	const dialog = await addOfType(page, 'Ask');
	await dialog.getByRole('note', { name: 'Setting up' }).getByText('Setting up').click(); // folded until opened
	await expect(dialog.getByRole('note', { name: 'Setting up' }).getByRole('link')).toHaveCount(4); // Ollama, Gemini, Claude, ChatGPT
	await dialog.getByLabel('Answers from').selectOption({ label: 'Claude' });
	await expect(dialog.getByLabel('Model')).toContainText('Automatic (claude-haiku-x)');
	await dialog.getByLabel('Model').selectOption('claude-sonnet-x');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	const field = page.getByRole('textbox', { name: 'Ask' });
	await field.fill('Capital of Sweden?');
	await field.press('Enter');
	const log = page.getByRole('log', { name: 'Answers' });
	await expect(log.locator('.a').first()).toHaveText(/Stockholm\. <b>not bold<\/b>/); // the AI's text, never a tag
	await expect(log.locator('.a b')).toHaveCount(0);
	expect(asked[0]).toEqual({ connection: c.id, model: 'claude-sonnet-x', short: true, messages: [{ role: 'user', content: 'Capital of Sweden?' }] });
	// More questions carry on the same talk.
	await field.fill('Sure?');
	await field.press('Enter');
	await expect(log.locator('.a strong')).toHaveText('yes');
	expect(asked[1]!.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
	await expect(log.getByRole('button', { name: 'Copy' })).toHaveCount(2);
	// A refusal says why and gives the question back.
	await field.fill('fail');
	await field.press('Enter');
	await expect(page.getByRole('alert')).toHaveText('Claude did not accept the key (Settings → Connections).');
	await expect(field).toHaveValue('fail');
	await expect(log.locator('.q')).toHaveCount(2);
	// New starts over.
	await page.getByRole('button', { name: 'New', exact: true }).click();
	await expect(log.locator('.q, .a')).toHaveCount(0);

	// At 1 × 1: the mark grows the whole module out, the field ready to type in.
	const isAsk = (m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'ask';
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).modules.some(isAsk)).toBe(true); // saved
	const d = await (await request.get('/api/dashboard')).json();
	const ask = d.modules.find(isAsk);
	Object.assign(d.layouts.lg.find((p: { moduleId: string }) => p.moduleId === ask.id), { w: 2, h: 2 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator(`[data-module="${ask.id}"]`).getByRole('button', { name: /Open/ }).click();
	await expect(page.locator('.grow').getByRole('textbox', { name: 'Ask' })).toBeFocused();
});

test('Move to and Duplicate to another dashboard: a module, or in a group the whole group in its shape; Ctrl+Z brings a moved one back here', async ({ page, request }) => {
	const work = await (await request.post('/api/dashboards', { data: { name: 'Work' } })).json();
	const d = await (await request.get('/api/dashboard')).json();
	const bm = (id: string) => ({ id, type: 'module', look: {}, config: { name: id, edited: false, simple: { template: 'bookmark', values: { url: `https://${id}.example.com` } } } });
	d.modules = [bm('one'), bm('g1'), bm('g2')];
	d.layouts = { lg: [{ moduleId: 'one', x: 0, y: 0, w: 4, h: 4 }, { moduleId: 'g1', x: 10, y: 2, w: 4, h: 4 }, { moduleId: 'g2', x: 14, y: 2, w: 2, h: 6 }], md: [], sm: [] };
	d.groups = [{ id: 'g', title: 'Pair', memberIds: ['g1', 'g2'] }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const there = async () => (await (await request.get(`/api/dashboard?d=${work.id}`)).json());
	const here = async () => (await (await request.get('/api/dashboard')).json()).modules.map((m: { id: string }) => m.id);
	const menu = page.getByRole('region', { name: 'Module menu' });

	// Move a module: it goes there, and leaves here.
	await page.locator('[data-module="one"]').click({ button: 'right' });
	await expect(menu.getByRole('button')).toHaveText(['Edit', 'Duplicate', 'Move to…', 'Duplicate to…', 'Delete']);
	await menu.getByRole('button', { name: 'Move to…' }).click();
	await expect(menu.getByRole('heading')).toHaveText('Move to');
	await menu.getByRole('group', { name: 'Dashboards' }).getByRole('button', { name: 'Work' }).click();
	await expect(page.getByRole('status')).toHaveText('Module moved to Work');
	await expect(page.locator('[data-module="one"]')).toHaveCount(0);
	await expect.poll(here).toEqual(['g1', 'g2']);
	const moved = await there();
	expect(moved.modules.map((m: { config: { name: string } }) => m.config.name)).toContain('one');
	// Ctrl+Z brings it back here (the one there stays).
	await page.keyboard.press('Control+z');
	await expect(page.locator('[data-module="one"]')).toBeVisible();

	// Duplicate a whole group: it arrives as the same group, in its shape; it stays here too.
	await page.locator('[data-module="g1"]').click({ button: 'right' });
	await menu.getByRole('button', { name: 'Duplicate group to…' }).click();
	await expect(menu.getByRole('heading')).toHaveText('Duplicate group to');
	await menu.getByRole('group', { name: 'Dashboards' }).getByRole('button', { name: 'Work' }).click();
	await expect(page.getByRole('status')).toHaveText('Group duplicated to Work');
	const w = await there();
	const byName = (n: string) => w.modules.find((m: { config: { name: string } }) => m.config.name === n);
	const [a, b] = [byName('g1'), byName('g2')];
	expect(w.groups).toEqual([expect.objectContaining({ title: 'Pair', memberIds: [a.id, b.id] })]);
	const at = (id: string) => w.layouts.lg.find((p: { moduleId: string }) => p.moduleId === id);
	expect([at(b.id).x - at(a.id).x, at(b.id).y - at(a.id).y]).toEqual([4, 0]); // the same shape
	expect(await here()).toEqual(expect.arrayContaining(['g1', 'g2']));

	// Back returns to the module's menu.
	await page.locator('[data-module="g2"]').click({ button: 'right' });
	await menu.getByRole('button', { name: 'Move to…' }).click();
	await menu.getByRole('button', { name: 'Back' }).click();
	await expect(menu.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
});

test('keyboard: Shift+F10 opens the dashboard menu on its first item; Esc returns; modules are named and in screen order', async ({ page }) => {
	await unitGrid(page);
	await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
	await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
	await page.keyboard.press('Shift+F10');
	const menu = page.getByRole('region', { name: 'Dashboard menu' });
	await expect(menu).toBeVisible();
	await expect(menu.getByRole('button', { name: 'New module' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('dialog', { name: MODULES })).toBeVisible();
	await page.keyboard.press('Escape');
	// Every module has its name; Tab goes top to bottom, left to right.
	const tiles = await page.locator('.grid > .module').evaluateAll((ms) => ms.map((m) => { const r = m.getBoundingClientRect(); return { y: Math.round(r.top), x: Math.round(r.left), name: m.getAttribute('aria-label') }; }));
	expect(tiles.every((t) => !!t.name)).toBe(true);
	const sorted = [...tiles].sort((a, b) => a.y - b.y || a.x - b.x);
	expect(tiles.map((t) => t.name)).toEqual(sorted.map((t) => t.name));
	// A module's menu by keyboard, and back to the module.
	const first = page.locator('.grid > .module').first();
	await first.focus();
	await page.keyboard.press('Shift+F10');
	await expect(page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(first).toBeFocused();
});

test('YouTube: each video\'s length on its thumbnail; Space in the player pauses and plays, it does not close the window', async ({ page, request }) => {
	const V = 'UCHnyfMqiRRG1u-2MsSQLbXA';
	await page.route('**/api/data?url=*', (route) => route.fulfill({ contentType: 'application/atom+xml', body: `<feed><entry><yt:videoId>aaaaaaaaaaa</yt:videoId><title>Why the sky is blue</title><published>${new Date().toISOString()}</published></entry></feed>` }));
	await page.route('**/api/youtube?lengths=*', (route) => route.fulfill({ json: { aaaaaaaaaaa: 754 } }));
	await page.route(/youtube-nocookie\.com\//, (route) => route.fulfill({ contentType: 'text/html', body: `<p>player</p><script>addEventListener('message', (e) => parent.postMessage('echo:' + e.data, '*'))</script>` }));
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'yt', type: 'module', look: { header: true }, config: { name: '', edited: false, simple: { template: 'youtube', values: { channels: JSON.stringify([{ id: V, name: 'Veritasium' }]) } } } }];
	d.layouts.lg = [{ moduleId: 'yt', x: 0, y: 0, w: 12, h: 8 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const tile = page.getByRole('list', { name: 'Videos' });
	await expect(tile.getByLabel('12:34 long')).toBeVisible();
	await tile.getByRole('button', { name: 'Play Why the sky is blue', exact: true }).click();
	const player = page.getByRole('dialog', { name: 'Why the sky is blue' });
	await expect(player.locator('iframe')).toBeVisible();
	await page.waitForTimeout(300);
	await page.evaluate(() => addEventListener('message', (e) => typeof e.data === 'string' && e.data.startsWith('echo:') && ((window as unknown as { got: string[] }).got = [...((window as unknown as { got?: string[] }).got ?? []), e.data.slice(5)])));
	await expect(page.locator('dialog[open] .close')).toBeFocused(); // where the window puts the focus: Space used to press it
	await page.keyboard.press(' ');
	await page.keyboard.press(' ');
	await expect(player).toBeVisible();
	const got = () => page.evaluate(() => ((window as unknown as { got?: string[] }).got ?? []).filter((m) => m.includes('"command"')).map((m) => JSON.parse(m).func));
	await expect.poll(got).toEqual(['pauseVideo', 'playVideo']);
});

test('Settings → Snapshots: the first five, then Load more', async ({ page, request }) => {
	const dash = await (await request.get('/api/dashboard')).json();
	for (let i = 1; i <= 7; i++) expect((await request.post('/api/snapshots', { data: { name: `Snap ${i}`, dashboard: dash } })).ok()).toBe(true);
	await (await openMenu(page)).getByRole('button', { name: 'Settings' }).click();
	const list = page.getByRole('list', { name: 'Earlier snapshots' });
	await expect(list.locator('li')).toHaveCount(5);
	await page.getByRole('button', { name: /Load more/ }).click();
	await expect(list.locator('li')).toHaveCount(7);
	await expect(page.getByRole('button', { name: /Load more/ })).toHaveCount(0);
});

test('an Icon / Logo / Pic\'s own shortcut: Alt and its letter does what a click on it does', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [...d.modules, { id: 'help', type: 'module', look: { header: false }, config: { name: '', edited: false, simple: { template: 'picture', values: { face: 'icon', iconName: '', click: 'open', win: 'settings', shortcut: 'g' } } } }];
	d.layouts.lg = [...d.layouts.lg, { moduleId: 'help', x: 46, y: 0, w: 2, h: 2 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.goto('/');
	await page.locator('.module').first().waitFor();
	await page.keyboard.press('Alt+g');
	await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test('Search: the field fills the tile, the same room to its edge all round', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 's', type: 'module', look: { header: false }, config: { name: '', edited: false, simple: { template: 'search', values: {} } } }];
	d.layouts.lg = [{ moduleId: 's', x: 0, y: 0, w: 16, h: 4 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const field = (await page.locator('[data-module="s"] .field').boundingBox())!;
	const room = (await page.locator('[data-module="s"] .room').first().boundingBox())!;
	expect(field.height).toBeCloseTo(room.height, 0);
	expect(field.width).toBeCloseTo(room.width, 0);
});

test('Edit → Tile: an Inner space of its own, over Settings\' one; As set follows Settings again', async ({ page }) => {
	const dialog = await editModule(page, '[data-module="c"]');
	const slider = dialog.getByRole('slider', { name: 'Inner space' });
	await expect(dialog.getByText(/Inner space as set \(\d+px\)/)).toBeVisible();
	await slider.fill('24');
	await dialog.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(dialog).toBeHidden();
	const space = () => page.locator('[data-module="c"] .frame').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--space'));
	await expect.poll(space).toBe('24px');
	const again = await editModule(page, '[data-module="c"]');
	await again.getByRole('button', { name: 'As set' }).last().click();
	await again.getByRole('button', { name: 'Save', exact: true }).click();
	await expect.poll(space).toBe('');
});

test('draw, Print (was print, then raster): a photo as print, by effect; cropped and turned; downloaded, a smaller WebP too; kept with the module', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'rs', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'print' } } } });
	d.layouts.lg.push({ moduleId: 'rs', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="rs"]');
	await expect(tile).toContainText('draw');

	await tile.getByRole('button', { name: 'draw' }).click();
	const dialog = page.getByRole('dialog', { name: 'draw' });
	await expect(dialog).toContainText('Drop a photo here');
	const png = await page.evaluate(() => {
		const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 });
		const g = c.getContext('2d')!;
		const lin = g.createLinearGradient(0, 0, 60, 0);
		[lin.addColorStop(0, '#000'), lin.addColorStop(1, '#f48')];
		g.fillStyle = lin;
		g.fillRect(0, 0, 60, 40);
		return c.toDataURL('image/png').split(',')[1]!;
	});
	await dialog.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
	await expect(dialog.getByLabel('The print')).toBeVisible();

	await dialog.getByRole('button', { name: 'Riso', exact: true }).click();
	await dialog.getByRole('button', { name: '3 inks' }).click();
	await expect(dialog.getByLabel('Ink 3')).toBeAttached();
	// The real riso inks, offered in each ink's picker.
	await dialog.getByLabel('Ink 2').click();
	await page.getByRole('group', { name: 'Riso inks' }).getByRole('button', { name: 'Riso inks Fluorescent Pink' }).click();
	await expect(dialog.getByLabel('Ink 2')).toHaveValue('#ff48b0');
	await page.keyboard.press('Escape');
	await dialog.getByRole('button', { name: 'Export' }).click();
	const download = page.waitForEvent('download');
	await dialog.getByRole('button', { name: 'SVG' }).click();
	expect((await download).suggestedFilename()).toBe('print-riso.svg');
	await dialog.getByRole('button', { name: 'Duotone', exact: true }).click();
	await expect(dialog.getByRole('button', { name: 'SVG' })).toHaveCount(0); // a duotone has no shapes
	// Photo's tools, here since 2026-11-16: the 60 × 40 photo cropped square, then whole and turned; a smaller WebP.
	const shape = async () => dialog.getByLabel('The print').evaluate((c: HTMLCanvasElement) => Math.round((c.width / c.height) * 100) / 100);
	expect(await shape()).toBeCloseTo(1.5, 1);
	await dialog.getByLabel('Crop').selectOption({ label: '1:1' });
	await expect.poll(shape).toBeCloseTo(1, 1);
	await dialog.getByLabel('Crop').selectOption({ label: 'Original' });
	await dialog.getByRole('button', { name: '↻ Right' }).click();
	await expect.poll(shape).toBeCloseTo(0.67, 1); // on its side (a crop's shape is the print's, whichever way the photo is turned)
	const webp = page.waitForEvent('download');
	await dialog.getByRole('button', { name: /^WebP, smaller/ }).click();
	expect((await webp).suggestedFilename()).toBe('print-duotone.webp');
	await expect(dialog.getByRole('button', { name: /^WebP, smaller \(\d+ (B|KB)\)/ })).toBeVisible();

	const values = async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'rs').config.simple.values;
	await expect.poll(async () => JSON.parse((await values()).raster ?? '{}').effect).toBe('duotone');
	expect((await values()).photo).toMatch(/^\/api\/images\//);
	await page.keyboard.press('Escape');
	await expect(tile).toContainText('draw'); // the tile is its name
});

test('draw, Icon (2026-11-16, was a mode): a Pixel drawing framed, previewed small to large, saved; in the icon picker under Own', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'ik', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'pixel' } } } });
	d.layouts.lg.push({ moduleId: 'ik', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="ik"]').getByRole('button', { name: 'draw' }).click();
	const dialog = page.getByRole('dialog', { name: 'draw' });
	const paper = dialog.getByRole('application');
	const box = (await paper.boundingBox())!;
	await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.3, { steps: 10 });
	await page.mouse.up();
	const icon = dialog.getByRole('button', { name: 'Icon', exact: true });
	await expect(icon).toHaveAttribute('aria-pressed', 'false');
	await icon.click();
	await expect(paper.locator('.iconframe')).toHaveCount(1); // the square round what is drawn
	await expect(dialog.getByLabel('The icon on a tile, small, medium and large').locator('img')).toHaveCount(3);
	await dialog.getByPlaceholder('Icon').fill('Bar');
	await dialog.getByRole('button', { name: 'Save as icon' }).click();
	await expect(dialog.getByRole('list', { name: 'Your icons' }).getByRole('listitem')).toHaveCount(1);
	const kept = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'ik').config.simple.values.ownIcons ?? '[]');
	await expect.poll(async () => (await kept())[0]?.name).toBe('Bar');
	expect((await kept())[0]).toMatchObject({ kind: 'pixel' });
	const found = await (await request.get('/api/icons?q=bar&set=own')).json();
	expect(found).toMatchObject([{ set: 'own', label: 'Bar', mono: true }]);
	expect(await (await request.get(`/api/icons/own/${found[0].name}`)).text()).toContain('<svg');
});

test('draw, Sketch tools (2026-11-16): a rectangle, filled, words typed and moved, a colour picked; a page deleted by its ×', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'st', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'free' } } } });
	d.layouts.lg.push({ moduleId: 'st', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="st"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	const c = (await tool.getByRole('application').boundingBox())!;
	const at = (fx: number, fy: number): [number, number] => [c.x + c.width * fx, c.y + c.height * fy];
	const drag = async (a: [number, number], z: [number, number]) => (await page.mouse.move(...a), await page.mouse.down(), await page.mouse.move(...z, { steps: 10 }), await page.mouse.up());
	const strokes = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'st').config.simple.values.free ?? '[]')[0]?.strokes ?? [];
	const rail = tool.getByRole('navigation', { name: 'Tools' });
	await expect(rail.getByRole('button')).toHaveText(['Move', 'Draw', 'Erase', 'Shapes', 'Text', 'Fill', 'Pick']);
	await rail.getByRole('button', { name: 'Shapes' }).click();
	await drag(at(0.2, 0.2), at(0.45, 0.6));
	await rail.getByRole('button', { name: 'Fill' }).click();
	await tool.getByRole('button', { name: 'Colour #FF004D' }).click();
	await page.mouse.click(...at(0.3, 0.4));
	await rail.getByRole('button', { name: 'Text' }).click();
	await page.mouse.click(...at(0.6, 0.3));
	await tool.getByLabel('Words').fill('Bench');
	await tool.getByLabel('Words').press('Enter');
	await expect.poll(async () => (await strokes()).map((s: { brush: string }) => s.brush)).toEqual(['fill', 'pen', 'text']); // the fill under its line
	await rail.getByRole('button', { name: 'Move' }).click();
	const from = (await strokes())[2].points[0];
	await drag(at(0.605, 0.29), at(0.7, 0.5));
	await expect.poll(async () => (await strokes())[2].points[0][1]).toBeGreaterThan(from[1] + 100);
	await rail.getByRole('button', { name: 'Pick' }).click();
	await page.mouse.click(...at(0.3, 0.4));
	await expect(rail.getByRole('button', { name: 'Draw' })).toHaveAttribute('aria-pressed', 'true'); // back to drawing, in the colour picked
	await expect(tool.getByRole('button', { name: 'Colour #FF004D' })).toHaveAttribute('aria-pressed', 'true');
	await tool.getByRole('button', { name: 'New drawing' }).click();
	await tool.locator('.page').first().hover();
	await tool.getByRole('button', { name: 'Delete drawing 1' }).click();
	await answer(page, 'Delete');
	await expect(tool.locator('.page')).toHaveCount(1);
});

test('draw, Sketch Move (2026-11-17): Shift + click and a box pick several, Group (Ctrl+G), one click then moves the group; Ungroup', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sg', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'free' } } } });
	d.layouts.lg.push({ moduleId: 'sg', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="sg"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	const svg = tool.getByRole('application');
	const at = async (x: number, y: number): Promise<[number, number]> => {
		// A point in the drawing's units (1600 × 1000) on the screen.
		const m = await svg.evaluate((el: SVGSVGElement, [x, y]) => { const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM()!); return [p.x, p.y]; }, [x, y]);
		return m as [number, number];
	};
	const drag = async (a: [number, number], z: [number, number]) => (await page.mouse.move(...a), await page.mouse.down(), await page.mouse.move(...z, { steps: 10 }), await page.mouse.up());
	const strokes = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'sg').config.simple.values.free ?? '[]')[0]?.strokes ?? [];
	const rail = tool.getByRole('navigation', { name: 'Tools' });
	for (const y of [200, 500, 800]) await drag(await at(300, y), await at(600, y));
	await expect.poll(async () => (await strokes()).length).toBe(3);
	// Its shape is the canvas's, so the thumbnail is the picture seen.
	const box = (await svg.boundingBox())!;
	const saved = JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'sg').config.simple.values.free)[0];
	expect(saved.h / saved.w).toBeCloseTo(box.height / box.width, 2);
	// The drawing takes the canvas's shape, so where each line is now is read back (its middle).
	const ys = (await strokes()).map((s: { points: number[][] }) => s.points[0]![1]!);
	await rail.getByRole('button', { name: 'Move' }).click();
	await page.mouse.click(...(await at(450, ys[0])));
	await page.keyboard.down('Shift');
	await page.mouse.click(...(await at(450, ys[1])));
	await page.keyboard.up('Shift');
	await expect(tool.getByText('2 picked')).toBeVisible();
	await page.keyboard.press('Control+g');
	await expect.poll(async () => (await strokes()).map((s: { group?: string }) => !!s.group)).toEqual([true, true, false]);
	// Picking the group with a click elsewhere first, then dragging one of it moves both, not the third.
	await page.mouse.click(...(await at(1400, ys[2] + 100)));
	await expect(tool.getByText('None', { exact: true })).toBeVisible();
	await drag(await at(450, ys[1]), await at(450, ys[1] + 100));
	await expect.poll(async () => (await strokes()).map((s: { points: number[][] }, k: number) => Math.round((s.points[0]![1]! - ys[k]) / 10) * 10)).toEqual([100, 100, 0]);
	// A box round all three picks them; Ungroup takes the group away.
	await drag(await at(200, ys[0] - 100), await at(700, ys[2] + 200));
	await expect(tool.getByText('3 picked')).toBeVisible();
	await tool.getByRole('button', { name: 'Ungroup' }).click();
	await expect.poll(async () => (await strokes()).some((s: { group?: string }) => s.group)).toBe(false);
	// Delete takes out what is picked (2026-11-23).
	await page.keyboard.press('Delete');
	await expect.poll(async () => (await strokes()).length).toBe(0);
});

test('draw, Shapes Move (2026-11-23): Shift + click picks two shapes, Group (Ctrl+G), one click then drags both; Ungroup; Delete takes both', async ({ page, request }) => {
	const block = (x: number) => ({ kind: 'block', form: 'rect', x, y: 2, w: 2, h: 2, rot: 0, flip: false, colour: '#000000', width: 0.3 });
	const drawing = { cols: 16, rows: 16, mirror: 'none', shapes: [block(2), block(6), block(10)] };
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sh', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'grid', drawings: JSON.stringify([drawing]) } } } });
	d.layouts.lg.push({ moduleId: 'sh', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="sh"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	const blocks = tool.getByRole('application').locator('path[data-block]');
	const middle = async (k: number): Promise<[number, number]> => { const b = (await blocks.nth(k).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; };
	// The x of each shape, and whether it is in a group (the drawing may be widened when it opens: read, not assumed).
	const shapes = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'sh').config.simple.values.drawings)[0].shapes.map((s: { x: number; group?: string }) => [s.x, !!s.group]);
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Move' }).click();
	await page.mouse.click(...(await middle(0)));
	await page.keyboard.down('Shift');
	await page.mouse.click(...(await middle(1)));
	await page.keyboard.up('Shift');
	await expect(tool.getByText('2 picked')).toBeVisible();
	await page.keyboard.press('Control+g');
	await expect.poll(async () => (await shapes()).map((s: [number, boolean]) => s[1])).toEqual([true, true, false]);
	const [x0, x1, x2] = (await shapes()).map((s: [number, boolean]) => s[0]);
	// Nothing picked, then one click on a member and a drag one cell right moves the whole group.
	await page.keyboard.press('Escape');
	const [mx, my] = await middle(1);
	const cell = (await blocks.nth(1).boundingBox())!.width / 2;
	await page.mouse.move(mx, my);
	await page.mouse.down();
	await page.mouse.move(mx + cell, my, { steps: 5 });
	await page.mouse.up();
	await expect.poll(shapes).toEqual([[x0 + 1, true], [x1 + 1, true], [x2, false]]);
	await tool.getByRole('button', { name: 'Ungroup' }).click();
	await expect.poll(shapes).toEqual([[x0 + 1, false], [x1 + 1, false], [x2, false]]);
	await page.keyboard.press('Delete');
	await expect.poll(async () => (await shapes()).length).toBe(1);
});

test('draw: Sketch first, a stroke by hand kept; the modes in a menu, two groups; it opens again in the mode it was closed in', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'dr', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: {} } } });
	d.layouts.lg.push({ moduleId: 'dr', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="dr"]');
	await tile.getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	// A new draw opens on its start screen (2026-11-16): what to make; Sketch starts a drawing.
	await expect(tool.getByRole('heading', { name: 'What do you want to make?' })).toBeVisible();
	await tool.getByRole('button', { name: /^Sketch By hand/ }).click();
	await tool.getByRole('button', { name: 'Sketch', exact: true }).click();
	const menu = page.getByRole('menu', { name: 'Mode' });
	await expect(menu.getByRole('menuitemradio')).toHaveText([/^Sketch/, /^Pixel/, /^Shapes/, /^Print/, /^Poster/]);
	await expect(menu.getByRole('menuitemradio', { name: /^Sketch/ })).toHaveAttribute('aria-checked', 'true');
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();

	await tool.getByRole('button', { name: 'Marker' }).click();
	const box = (await tool.getByRole('application').boundingBox())!;
	await page.mouse.move(box.x + 40, box.y + 40);
	await page.mouse.down();
	await page.mouse.move(box.x + 200, box.y + 120, { steps: 12 });
	await page.mouse.up();
	const values = async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'dr').config.simple.values;
	await expect.poll(async () => JSON.parse((await values()).free ?? '[]')[0]?.strokes.length).toBe(1);
	expect(JSON.parse((await values()).free)[0].strokes[0]).toMatchObject({ brush: 'marker' });
	await expect(tile).toContainText('draw'); // the tile is its name

	await pickMode(page, tool, 'Shapes');
	await expect(tool.getByRole('button', { name: 'Line' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(tool).toBeHidden();
	await tile.getByRole('button', { name: 'draw' }).click();
	await expect(tool.getByRole('button', { name: 'Shapes' }).first()).toBeVisible();
	await expect.poll(async () => (await values()).mode).toBe('grid');
});

test('draw, Pixel mode: Pencil, Line and Fill on a zoomed canvas; another size; kept small', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'px', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'pixel' } } } });
	d.layouts.lg.push({ moduleId: 'px', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="px"]');
	await tile.getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	await tool.getByLabel('Canvas').selectOption('16');
	const canvas = tool.getByRole('application');
	const box = (await canvas.boundingBox())!;
	const side = Math.min(box.width, box.height);
	const [left, top] = [box.x + (box.width - side) / 2, box.y + (box.height - side) / 2];
	const at = (x: number, y: number) => [left + ((x + 0.5) * side) / 16, top + ((y + 0.5) * side) / 16] as const;
	// A red line along row 2 with the Pencil, by dragging.
	await tool.getByRole('button', { name: 'Colour #FF004D' }).click();
	await page.mouse.move(...at(0, 2));
	await page.mouse.down();
	await page.mouse.move(...at(15, 2), { steps: 5 });
	await page.mouse.up();
	// Fill above it in blue; a Line in black from corner to corner below.
	await tool.getByRole('button', { name: 'Fill' }).click();
	await tool.getByRole('button', { name: 'Colour #29ADFF' }).click();
	await page.mouse.click(...at(4, 0));
	await tool.getByRole('button', { name: 'Line' }).click();
	await tool.getByRole('button', { name: 'Colour #000000' }).click();
	await page.mouse.move(...at(0, 4));
	await page.mouse.down();
	await page.mouse.move(...at(15, 15), { steps: 4 });
	await page.mouse.up();

	const art = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'px').config.simple.values.pixels ?? '[]')[0];
	await expect.poll(async () => (await art())?.colours).toEqual(['#FF004D', '#29ADFF', '#000000']);
	const a = await art();
	expect(a.data.slice(0, 48)).toBe('1'.repeat(32) + '0'.repeat(16)); // two rows filled blue, the red row
	expect(a.data[4 * 16]).toBe('2'); // the line starts at its first pixel
	expect(a.data[15 * 16 + 15]).toBe('2'); // and ends at its last
	await expect(tile).toContainText('draw'); // the tile is its name
});

test('draw: a double click changes one of the 16 colours, kept in every mode; Reset brings PICO-8’s back', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'dc', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'free' } } } });
	d.layouts.lg.push({ moduleId: 'dc', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="dc"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	await tool.getByRole('button', { name: 'Colour #FF004D' }).dblclick();
	const pick = page.getByRole('dialog', { name: 'Pick a colour' });
	await expect(pick).toBeVisible();
	await pick.getByLabel('Hex').fill('abcdef');
	await pick.getByLabel('Hex').press('Tab');
	await page.keyboard.press('Escape');
	await expect(tool.getByRole('button', { name: 'Colour #ABCDEF' })).toHaveAttribute('aria-pressed', 'true'); // in its place, and in use
	await expect(tool.getByRole('button', { name: 'Colour #FF004D' })).toHaveCount(0);
	const colours = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'dc').config.simple.values.colours ?? '[]');
	await expect.poll(async () => (await colours())[8]).toBe('#ABCDEF');

	await pickMode(page, tool, 'Pixel');
	await expect(tool.getByRole('button', { name: 'Colour #ABCDEF' })).toBeVisible(); // the same 16 in every mode
	await tool.getByRole('button', { name: 'Reset' }).click();
	await expect(tool.getByRole('button', { name: 'Colour #FF004D' })).toBeVisible();
	await expect.poll(async () => (await colours())[8]).toBe('#FF004D');
});

test('Packages: a parcel added with its number links to the carrier guessed from it, or the one picked; ✓ takes it out', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'pk', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'packages', values: {} } } });
	d.layouts.lg.push({ moduleId: 'pk', x: 30, y: 20, w: 8, h: 10 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="pk"]');
	await expect(tile).toContainText('No parcels on their way.');
	await tile.getByRole('button', { name: 'Add parcel' }).click();
	await tile.getByLabel('What it is').fill('Shoes');
	await tile.getByLabel('Tracking number').fill('1Z999AA10123456784');
	await expect(tile.getByLabel('Carrier').locator('option').first()).toHaveText('Auto: UPS');
	await tile.getByRole('button', { name: 'Add', exact: true }).click();
	await tile.getByRole('button', { name: 'Add parcel' }).click();
	await tile.getByLabel('Tracking number').fill('ABC123');
	await tile.getByLabel('Carrier').selectOption('GLS');
	await tile.getByRole('button', { name: 'Add', exact: true }).click();
	const links = tile.getByRole('link');
	await expect(links).toHaveCount(2);
	await expect(links.first()).toHaveAttribute('href', 'https://www.ups.com/track?tracknum=1Z999AA10123456784');
	await expect(links.first()).toContainText('UPS · 1Z999AA10123456784');
	await expect(links.last()).toHaveAttribute('href', 'https://gls-group.com/EU/en/parcel-tracking?match=ABC123');
	await expect(links.first()).toHaveAttribute('target', '_blank');
	await tile.getByRole('button', { name: 'It has come: take out Shoes' }).click();
	await expect(links).toHaveCount(1);
	const kept = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'pk').config.simple.values.parcels ?? '[]');
	await expect.poll(async () => (await kept()).map((p: { carrier?: string }) => p.carrier)).toEqual(['gls']);
});

test('Inspiration: Wikimedia\'s Picture of the Day fills the tile, its credits on pointing, its colours to copy', async ({ page, request }) => {
	await page.route('**/api/data?*', (route) => {
		const target = new URL(route.request().url()).searchParams.get('url') ?? '';
		if (!target.includes('commons.wikimedia.org')) return route.fulfill({ status: 404, json: {} });
		return route.fulfill({ json: { query: { pages: [{ title: 'File:Two colours.png', imageinfo: [{ url: 'https://upload.example/two.png', thumburl: 'https://upload.example/two-1600.png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Two_colours.png', extmetadata: { Artist: { value: '<a>Kim</a>' }, LicenseShortName: { value: 'CC BY 4.0' } } }] }] } } });
	});
	// The picture: red on the left, blue on the right.
	const png = await page.evaluate(() => {
		const c = Object.assign(document.createElement('canvas'), { width: 40, height: 20 });
		const g = c.getContext('2d')!;
		[g.fillStyle = '#ff0000', g.fillRect(0, 0, 20, 20), (g.fillStyle = '#0000ff'), g.fillRect(20, 0, 20, 20)];
		return c.toDataURL('image/png').split(',')[1]!;
	});
	await page.route('**/api/picture?*', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') }));
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'in', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'inspire', values: { colours: 2, source: 'photo' } } } });
	d.layouts.lg.push({ moduleId: 'in', x: 30, y: 20, w: 6, h: 6 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="in"]');
	await expect(tile.getByRole('link', { name: 'Open its page' })).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Two_colours.png');
	await expect(tile.locator('.credit')).toHaveText('Two colours · Kim · CC BY 4.0');
	const colours = tile.getByRole('group', { name: 'Its colours' }).getByRole('button');
	await expect(colours).toHaveCount(2);
	expect((await colours.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).sort()).toEqual(['Copy #0000FF', 'Copy #FF0000']);
	// Reload: another day's picture, asked for at once and kept for today.
	const asked: string[] = [];
	page.on('request', (r) => r.url().includes('/api/data') && asked.push(decodeURIComponent(r.url())));
	await tile.getByRole('button', { name: 'Another picture' }).click();
	await expect.poll(() => asked.some((u) => /Potd\/(19|20)\d\d-\d\d-\d\d/.test(u) && !u.includes(new Date().toISOString().slice(0, 10)))).toBe(true);
	const pick = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'in').config.simple.values.pick ?? '{}');
	await expect.poll(async () => (await pick()).on).toBe(new Date().toISOString().slice(0, 10));
});

test('style, Gradient: Linear, Radial, Conic or Mesh, two to five colours, the dashboard\'s colours, grain; Copy CSS and SVG', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const dialog = await addOfType(page, 'style');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.locator('[data-module]').filter({ has: page.getByRole('button', { name: 'style' }) }).getByRole('button', { name: 'style' }).click();
	const card = page.getByRole('dialog', { name: 'style' }).getByRole('region', { name: 'Gradient' });
	const css = card.getByLabel('Gradient CSS');
	await expect(css).toContainText('background-image: linear-gradient(135deg,');
	await card.getByRole('button', { name: 'Add a colour' }).click();
	await card.getByRole('button', { name: 'Mesh' }).click();
	await expect(css).toContainText('background-color:');
	await expect(css).toContainText('radial-gradient(at 0% 0%');
	await card.getByLabel('Grain').fill('40');
	await expect(css).toContainText('background-blend-mode: overlay');
	await card.getByRole('button', { name: 'Take out colour 3' }).click();
	await card.getByRole('button', { name: 'Conic' }).click();
	await expect(card.getByRole('button', { name: 'Copy SVG' })).toBeDisabled(); // SVG cannot draw it
	await card.getByRole('button', { name: 'Radial' }).click();
	await card.getByRole('button', { name: 'Copy SVG' }).click();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^<svg [^>]*><defs><radialGradient/);
	await card.getByRole('button', { name: "The dashboard's colours" }).click();
	await expect(card.getByLabel(/^Colour \d$/)).toHaveCount(3);
});

test('draw, Snowflake: a stroke copied turned and mirrored round the middle, in Free and in Grid; kept', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sf', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'free' } } } });
	d.layouts.lg.push({ moduleId: 'sf', x: 30, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="sf"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	await tool.getByLabel('Snowflake').selectOption('4');
	await expect(tool.locator('line.guide')).toHaveCount(4);
	const box = (await tool.getByRole('application').boundingBox())!;
	await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 - 30);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 - 90, { steps: 6 });
	await page.mouse.up();
	await expect(tool.getByRole('application').locator('path')).toHaveCount(8); // four parts, each turned and mirrored
	const values = async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'sf').config.simple.values;
	await expect.poll(async () => JSON.parse((await values()).free ?? '[]')[0]?.parts).toBe(4);

	await pickMode(page, tool, 'Shapes');
	await tool.getByLabel('Snowflake').selectOption('6');
	await expect(tool.getByRole('group', { name: 'Mirror' }).locator('[aria-pressed="true"]')).toHaveCount(0); // Snowflake in place of Mirror
	await expect.poll(async () => JSON.parse((await values()).drawings ?? '[]')[0]?.parts).toBe(6);
	await tool.getByRole('group', { name: 'Mirror' }).getByRole('button', { name: 'Sides' }).click();
	await expect(tool.getByLabel('Snowflake')).toHaveValue('0');
});

test('Inspiration, Graphic design: a picture from an Are.na channel, the same all day; your own channel from its address', async ({ page, request }) => {
	const asked: string[] = [];
	await page.route('**/api/data?*', (route) => {
		const target = new URL(route.request().url()).searchParams.get('url') ?? '';
		asked.push(target);
		if (/\/channels\/[^/]+\?per=0$/.test(target)) return route.fulfill({ json: { length: 95 } });
		if (target.includes('/contents?per=10')) return route.fulfill({ json: { contents: Array.from({ length: 10 }, (_, i) => ({ id: 100 + i, class: 'Image', title: `Poster ${i}`, image: { display: { url: `https://images.are.na/${i}` } } })) } });
		return route.fulfill({ status: 404, json: {} });
	});
	// A real (tiny) picture: one that fails to load shows the empty look instead (2026-11-22).
	await page.route('**/api/picture?*', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }));
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'ar', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'inspire', values: {} } } });
	d.layouts.lg.push({ moduleId: 'ar', x: 30, y: 20, w: 6, h: 6 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="ar"]');
	await expect(tile.getByRole('link', { name: 'Open its page' })).toHaveAttribute('href', /^https:\/\/www\.are\.na\/block\/1\d\d$/);
	await expect(tile.locator('.credit')).toContainText(/^Poster \d · via Are\.na$/);
	expect(asked.some((u) => u.includes('/channels/graphic-design-rvbh_juj1ds?per=0'))).toBe(true);
	// Your own channel, from its address.
	d.modules.find((m: { id: string }) => m.id === 'ar').config.simple.values = { source: 'own', channel: 'https://www.are.na/kim/swiss-posters' };
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await expect(tile.getByRole('link', { name: 'Open its page' })).toBeVisible();
	expect(asked.some((u) => u.includes('/channels/swiss-posters/contents?per=10'))).toBe(true);
});

test('style, Placeholders: dummy text to copy (Lorem ipsum first), pictures of any size with the size on them, downloaded', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const dialog = await addOfType(page, 'style');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await page.locator('[data-module]').filter({ has: page.getByRole('button', { name: 'style' }) }).getByRole('button', { name: 'style' }).click();
	const tool = page.getByRole('dialog', { name: 'style' });
	const text = tool.getByRole('region', { name: 'Placeholder text' });
	await text.getByRole('group', { name: 'How it is counted' }).getByRole('button', { name: 'Words' }).click();
	await text.getByLabel('How many').fill('8');
	await expect(text.getByLabel('The text')).toHaveText(/^Lorem ipsum dolor sit amet( \w+){3}$/);
	await text.getByRole('button', { name: 'Copy' }).click();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Lorem ipsum dolor sit amet/);
	await text.getByRole('button', { name: 'Paragraphs' }).click();
	await expect.poll(async () => (await text.getByLabel('The text').textContent())!.split('\n\n').length).toBe(2);
	const pics = tool.getByRole('region', { name: 'Placeholder pictures' });
	await pics.getByRole('button', { name: '1080 × 1920' }).click();
	await expect(pics.getByRole('img')).toHaveAttribute('alt', 'Placeholder, 1080 by 1920');
	await pics.getByLabel('Picture width').fill('640');
	const download = page.waitForEvent('download');
	await pics.getByRole('button', { name: 'PNG' }).click();
	expect((await download).suggestedFilename()).toBe('placeholder-640x1920.png');
});

test('draw, Poster (was print\'s): text, shapes and a picture with a print effect on a page; moved on the grid; PNG and PDF', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'po', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'poster' } } } });
	d.layouts.lg.push({ moduleId: 'po', x: 30, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="po"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	const add = tool.getByRole('group', { name: 'Add' });
	// The one selected is set in the column on the left (2026-10-30), so the page never jumps.
	const pageTop = async () => Math.round((await tool.getByRole('application').boundingBox())!.y);
	const t0 = await pageTop();
	await add.getByRole('button', { name: 'Text' }).click();
	expect(await pageTop()).toBe(t0);
	await tool.getByLabel('Words').fill('Summer\nparty');
	await expect(tool.getByRole('application').locator('tspan')).toHaveText(['Summer', 'party']);
	await add.getByRole('button', { name: 'Circle' }).click();
	await expect(tool.getByRole('application').locator('ellipse')).toHaveCount(1);
	await tool.getByRole('button', { name: 'Colour #FF004D' }).click(); // draw's 16 colours
	await expect(tool.getByRole('application').locator('ellipse')).toHaveAttribute('fill', '#FF004D');
	// Drag the circle: it moves on the grid.
	const before = (await tool.getByRole('application').locator('rect.picked').boundingBox())!;
	await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
	await page.mouse.down();
	await page.mouse.move(before.x + before.width / 2 + 60, before.y + before.height / 2 + 40, { steps: 6 });
	await page.mouse.up();
	const poster = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'po').config.simple.values.poster ?? '{}');
	// It keeps up with the pointer exactly: as many page units as the pointer went, on the grid.
	const scale = await tool.getByRole('application').evaluate((svg) => (svg as SVGSVGElement).getScreenCTM()!.a); // screen px a page unit
	const near = (units: number) => Math.round(units / 10) * 10;
	await expect.poll(async () => (await poster()).items?.[1]?.x).toBe(350 + near(60 / scale));
	expect((await poster()).items[1].y % 10).toBe(0);
	// Resizing by the corner: as much bigger as the pointer went.
	const w0 = (await poster()).items[1].w;
	const box = (await tool.getByRole('application').locator('circle.handle').boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2, { steps: 8 });
	await page.mouse.up();
	await expect.poll(async () => (await poster()).items[1].w).toBe(w0 + near(50 / scale));
	// A picture, with a print effect.
	const png = await page.evaluate(() => {
		const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 });
		const g = c.getContext('2d')!;
		const lin = g.createLinearGradient(0, 0, 60, 0);
		[lin.addColorStop(0, '#000'), lin.addColorStop(1, '#fff')];
		[(g.fillStyle = lin), g.fillRect(0, 0, 60, 40)];
		return c.toDataURL('image/png').split(',')[1]!;
	});
	await tool.locator('input[type=file][aria-label="Picture"]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
	await tool.getByLabel('Print effect').selectOption('halftone');
	await expect.poll(async () => tool.getByRole('application').locator('svg svg path').count()).toBeGreaterThan(0);
	// A sizes lie down: A4 in Landscape.
	await tool.getByRole('group', { name: 'Orientation' }).getByRole('button', { name: 'Landscape' }).click();
	await expect(tool.getByRole('application')).toHaveAttribute('viewBox', '-20 -20 1040 747');
	await tool.getByRole('group', { name: 'Orientation' }).getByRole('button', { name: 'Portrait' }).click();
	await tool.getByRole('button', { name: 'Export' }).click();
	let download = page.waitForEvent('download');
	await tool.getByRole('button', { name: /^PNG/ }).click();
	expect((await download).suggestedFilename()).toBe('poster-a4.png');
	download = page.waitForEvent('download');
	await tool.getByRole('button', { name: 'PDF' }).click();
	const pdf = await download;
	expect(pdf.suggestedFilename()).toBe('poster-a4.pdf');
	const bytes = (await import('node:fs')).readFileSync(await pdf.path()).toString('latin1');
	expect(bytes.startsWith('%PDF-1.4')).toBe(true);
});

test('draw, Poster (was print\'s): turn and flip anything; a text over a circle in a second colour there; both in the PNG', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'po2', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'poster' } } } });
	d.layouts.lg.push({ moduleId: 'po2', x: 30, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="po2"]').getByRole('button', { name: 'draw' }).click();
	const tool = page.getByRole('dialog', { name: 'draw' });
	const add = tool.getByRole('group', { name: 'Add' });
	const sheet = tool.getByRole('application');
	await add.getByRole('button', { name: 'Circle' }).click();
	await tool.getByRole('button', { name: 'Turn right' }).click();
	await tool.getByRole('button', { name: 'Turn right' }).click();
	await expect(tool.getByLabel('Turn', { exact: true })).toHaveValue('30');
	await tool.getByRole('button', { name: 'Flip ↔' }).click();
	await expect(sheet.locator('ellipse')).toHaveAttribute('transform', /^matrix\(-0\.866025 -0\.5 /);
	await tool.getByLabel('Turn', { exact: true }).fill('0');
	await tool.getByLabel('Turn', { exact: true }).press('Enter');
	// A text over the circle (the circle below it): white over it, black elsewhere.
	await add.getByRole('button', { name: 'Text' }).click();
	await tool.getByRole('button', { name: 'Colour #000000' }).click();
	await tool.getByRole('checkbox', { name: 'Over shapes' }).check();
	await tool.getByRole('group', { name: 'Colour of' }).getByRole('button', { name: 'Over shapes' }).click();
	await tool.getByRole('button', { name: 'Colour #FFF1E8' }).click();
	await expect(sheet.locator('clipPath ellipse')).toHaveCount(1);
	await expect(sheet.locator('g[clip-path] text')).toHaveAttribute('fill', '#FFF1E8');
	const poster = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'po2').config.simple.values.poster ?? '{}');
	await expect.poll(async () => (await poster()).items?.[1]?.over).toBe('#FFF1E8');
	expect((await poster()).items[0]).toMatchObject({ flipX: true, turn: 0 });
	await tool.getByRole('button', { name: 'Export' }).click();
	const download = page.waitForEvent('download');
	await tool.getByRole('button', { name: /^PNG/ }).click();
	expect((await download).suggestedFilename()).toBe('poster-a4.png');
});

test('story: frames with shots, seconds and notes, moved, copied, deleted; one drawn in; a PDF of sheets', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sb', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'story', values: {} } } });
	d.layouts.lg.push({ moduleId: 'sb', x: 30, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="sb"]');
	await expect(tile).toContainText('story');
	await tile.getByRole('button', { name: 'story' }).click();
	const tool = page.getByRole('dialog', { name: 'story' });
	const frames = tool.getByRole('list', { name: 'Frames' });
	// An empty story opens on its start screen (2026-11-22, draw's layout): Movie starts a storyboard.
	await tool.getByRole('button', { name: /^Movie/ }).click();
	await tool.getByLabel('Title').fill('Trailer');
	await tool.getByLabel('Title').press('Tab');
	await tool.getByRole('button', { name: 'Add frame' }).first().click();
	await expect(frames.getByRole('button', { name: /^Open frame/ })).toHaveCount(2);
	await tool.getByLabel('Shot of frame 1').selectOption('Wide');
	await tool.getByLabel('Seconds of frame 1').fill('4');
	await tool.getByLabel('Seconds of frame 1').press('Tab');
	await tool.getByLabel('Notes for frame 1').fill('The city at dawn.');
	await tool.getByLabel('Notes for frame 1').press('Tab');
	await expect(tool.getByLabel('How long it runs')).toHaveText('2 frames · 7 s');
	await tool.getByRole('button', { name: 'Frame 1 later' }).click();
	await expect(tool.getByLabel('Notes for frame 2')).toHaveValue('The city at dawn.');
	await tool.getByRole('button', { name: 'Duplicate frame 2' }).click();
	await expect(tool.getByLabel('Notes for frame 3')).toHaveValue('The city at dawn.');
	await tool.getByRole('button', { name: 'Delete frame 3' }).click();
	await answer(page, 'Delete');
	await expect(frames.getByRole('button', { name: /^Open frame/ })).toHaveCount(2);
	// Into frame 1: draw's Free, one drawing only.
	await tool.getByRole('button', { name: 'Open frame 1' }).click();
	await expect(tool.getByText('1 of 2')).toBeVisible();
	await expect(tool.getByLabel('Drawings')).toHaveCount(0);
	const paper = tool.getByRole('application', { name: 'Drawing' });
	const box = (await paper.boundingBox())!;
	await page.mouse.move(box.x + 100, box.y + 80);
	await page.mouse.down();
	await page.mouse.move(box.x + 300, box.y + 160, { steps: 8 });
	await page.mouse.up();
	await tool.getByRole('button', { name: 'All frames' }).click();
	await expect(tool.getByRole('button', { name: 'Open frame 1' }).locator('path')).toHaveCount(1);
	const stories = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'sb').config.simple.values.stories ?? '[]');
	const story = async () => (await stories())[0] ?? {};
	await expect.poll(async () => (await story()).frames?.[0]?.drawing?.strokes?.length).toBe(1);
	expect((await story())).toMatchObject({ title: 'Trailer', frames: [{}, { shot: 'Wide', secs: 4, notes: 'The city at dawn.' }] });
	await tool.getByRole('button', { name: 'Export' }).click();
	const download = page.waitForEvent('download');
	await tool.getByRole('button', { name: /^PDF/ }).click();
	const pdf = await download;
	expect(pdf.suggestedFilename()).toBe('Trailer.pdf');
	const bytes = (await import('node:fs')).readFileSync(await pdf.path()).toString('latin1');
	expect(bytes).toContain('/Count 1');
	// Different projects: New, a second story with its own frames; the first is still there, under Your stories.
	await tool.getByRole('button', { name: 'New', exact: true }).click();
	await tool.getByRole('button', { name: /^Movie/ }).click();
	await expect(tool.getByLabel('Title')).toHaveValue('');
	await expect(frames.getByRole('button', { name: /^Open frame/ })).toHaveCount(1);
	await expect.poll(async () => (await stories()).length).toBe(2);
	await tool.getByRole('button', { name: 'New', exact: true }).click();
	await tool.getByRole('button', { name: /^Trailer/ }).click();
	await expect(tool.getByLabel('How long it runs')).toHaveText('2 frames · 7 s');
	await tool.getByRole('button', { name: 'Delete story' }).click();
	await answer(page, 'Delete');
	await expect.poll(async () => (await stories()).map((x: { title: string }) => x.title)).toEqual(['']);
});

/** story's kind, from the mode menu beside its title (2026-11-22). */
async function storyKind(page: Page, tool: Locator, kind: 'Movie' | 'Comic' | 'Plot') {
	await tool.getByRole('button', { name: /^(Movie|Comic|Plot)$/ }).click();
	await page.getByRole('menu', { name: 'Mode' }).getByRole('menuitemradio', { name: new RegExp(`^${kind}`) }).click();
}

test('story: a Comic of pages, panels and bubbles; a Plot of acts and scene cards; each a PDF', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sk', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'story', values: {} } } });
	d.layouts.lg.push({ moduleId: 'sk', x: 30, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="sk"]').getByRole('button', { name: 'story' }).click();
	const tool = page.getByRole('dialog', { name: 'story' });
	const story = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'sk').config.simple.values.stories ?? '[]')[0] ?? {};
	// Comic, from the start screen: a page of four panels; a speech bubble, its words changed, dragged; a panel drawn in.
	await tool.getByRole('button', { name: /^Comic/ }).click();
	await tool.getByLabel('Title').fill('Moon cat');
	await tool.getByLabel('Title').press('Tab');
	const sheet = tool.getByRole('img', { name: 'Page 1' });
	await expect(sheet.getByRole('button', { name: /^Open panel/ })).toHaveCount(4);
	await tool.getByLabel('Layout').selectOption('Big on top');
	await expect(sheet.getByRole('button', { name: /^Open panel/ })).toHaveCount(3);
	await tool.getByRole('button', { name: 'Add speech' }).click();
	await tool.getByLabel('Words').fill('To the moon!');
	const bubble = sheet.getByRole('button', { name: 'Bubble: To the moon!' });
	await expect(bubble.locator('text')).toHaveText('To the moon!');
	const b = (await bubble.boundingBox())!;
	await page.mouse.move(b.x + b.width / 2, b.y + 20);
	await page.mouse.down();
	await page.mouse.move(b.x + b.width / 2 - 60, b.y - 80, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await story()).pages?.[0]?.bubbles?.[0]?.y).toBeLessThan(707);
	expect((await story()).pages[0]).toMatchObject({ layout: 'bigTop', bubbles: [{ kind: 'speech', text: 'To the moon!' }] });
	await sheet.getByRole('button', { name: 'Open panel 2' }).click();
	await expect(tool.getByText('Panel 2 of 3')).toBeVisible();
	await expect(tool.getByLabel('Story', { exact: true })).toHaveCount(0);
	const paper = tool.getByRole('application', { name: 'Drawing' });
	const box = (await paper.boundingBox())!;
	await page.mouse.move(box.x + 60, box.y + 60);
	await page.mouse.down();
	await page.mouse.move(box.x + 200, box.y + 120, { steps: 8 });
	await page.mouse.up();
	await tool.getByRole('button', { name: 'Page 1' }).click();
	await expect(sheet.getByRole('button', { name: 'Open panel 2' }).locator('path')).toHaveCount(1);
	await tool.getByRole('button', { name: 'Add page' }).click();
	await expect(tool.getByText('2 of 2')).toBeVisible();
	await tool.getByRole('button', { name: 'Export' }).click();
	let download = page.waitForEvent('download');
	await tool.getByRole('button', { name: /^PDF/ }).click();
	let pdf = await download;
	expect(pdf.suggestedFilename()).toBe('Moon-cat.pdf');
	expect((await import('node:fs')).readFileSync(await pdf.path()).toString('latin1')).toContain('/Count 2');
	// Plot: chapters of scenes; a scene moved on into the next chapter; its sketch small on the card.
	await storyKind(page, tool, 'Plot');
	await tool.getByRole('group', { name: 'Parts' }).getByRole('button', { name: 'Chapters' }).click();
	await tool.getByRole('button', { name: 'Add chapter' }).click();
	await tool.getByLabel('Name of chapter 1').fill('The launch');
	await tool.getByLabel('Name of chapter 1').press('Tab');
	await tool.getByLabel('Title of scene 1').fill('Countdown');
	await tool.getByLabel('Title of scene 1').press('Tab');
	await tool.getByLabel('Where scene 1 happens').fill('The roof');
	await tool.getByLabel('Where scene 1 happens').press('Tab');
	await tool.getByRole('button', { name: 'Scene 1 later' }).click();
	await expect(tool.getByRole('region', { name: 'Chapter 2' }).getByLabel('Title of scene 1')).toHaveValue('Countdown');
	await tool.getByRole('button', { name: 'Sketch for scene 1' }).click();
	const pad = (await tool.getByRole('application', { name: 'Drawing' }).boundingBox())!;
	await page.mouse.move(pad.x + 40, pad.y + 40);
	await page.mouse.down();
	await page.mouse.move(pad.x + 160, pad.y + 90, { steps: 8 });
	await page.mouse.up();
	await tool.getByRole('button', { name: 'All scenes' }).click();
	await expect(tool.getByRole('button', { name: 'Sketch for scene 1' }).locator('path')).toHaveCount(1);
	await expect.poll(async () => (await story()).parts?.[1]?.cards?.[0]?.drawing?.strokes?.length).toBe(1);
	expect(await story()).toMatchObject({ kind: 'plot', named: 'chapter', parts: [{ title: 'The launch', cards: [] }, { cards: [{ title: 'Countdown', where: 'The roof' }, {}] }] });
	download = page.waitForEvent('download');
	await tool.getByRole('button', { name: 'Export' }).click();
	await tool.getByRole('button', { name: /^PDF/ }).click();
	pdf = await download;
	expect((await import('node:fs')).readFileSync(await pdf.path()).toString('latin1')).toContain('/Count 1');
	// The comic is still there, beside the plot.
	await storyKind(page, tool, 'Comic');
	await expect(tool.getByText('1 of 2')).toBeVisible();
});

test('motion: a shape keyed twice, moving between; kept; an animated SVG and Lottie', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'mo', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'motion', values: {} } } });
	d.layouts.lg.push({ moduleId: 'mo', x: 30, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="mo"]').getByRole('button', { name: 'motion' }).click();
	const tool = page.getByRole('dialog', { name: 'motion' });
	// An empty motion opens on its start screen (2026-11-21): a shape to start on, then the tools' column.
	await tool.getByRole('button', { name: /^Square/ }).click();
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Shape' }).click();
	await tool.getByLabel('Across').fill('0');
	await tool.getByLabel('Time').fill('2');
	await tool.getByLabel('Across').fill('400');
	await expect(tool.getByRole('button', { name: /^Shape keyframe at/ })).toHaveCount(2);
	const stage = tool.getByRole('application', { name: 'The stage' });
	const at = async () => stage.locator('[data-layer]').getAttribute('transform');
	const atTwo = await at();
	await tool.getByLabel('Time').fill('0');
	expect(await at()).not.toBe(atTwo);
	const kept = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'mo').config.simple.values.motion ?? '{}');
	await expect.poll(async () => (await kept()).layers?.map((l: { kind: string }) => l.kind)).toEqual(['shape']);
	await tool.getByRole('button', { name: 'Export' }).click();
	for (const [name, file, start] of [['Animated SVG', 'Shape.svg', '<svg'], ['Lottie', 'Shape.json', '{"v":"5.7.0"']]) {
		const download = page.waitForEvent('download');
		await tool.getByRole('button', { name }).last().click();
		const f = await download;
		expect(f.suggestedFilename()).toBe(file);
		expect((await import('node:fs')).readFileSync(await f.path(), 'utf8').startsWith(start)).toBe(true);
	}
});
test('motion, Send to → a new tile: the animation as an animated SVG on a new Icon / Logo / Pic', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'mo', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'motion', values: {} } } });
	d.layouts.lg.push({ moduleId: 'mo', x: 30, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="mo"]').getByRole('button', { name: 'motion' }).click();
	const tool = page.getByRole('dialog', { name: 'motion' });
	await tool.getByRole('button', { name: /^Square/ }).click();
	await tool.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Shape' }).click();
	await expect(tool.getByRole('application', { name: 'The stage' }).locator('[data-layer]')).toHaveCount(1);
	await tool.getByRole('button', { name: 'Send to' }).click();
	await page.getByRole('menu', { name: 'Send to' }).getByRole('menuitem', { name: 'a new tile' }).click();
	await expect(tool.getByText('Added as a new tile on the dashboard.')).toBeVisible();
	const tile = async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { config: { simple?: { template: string } } }) => m.config.simple?.template === 'picture' && !d.modules.some((o: { id: string }) => o.id === m.id));
	await expect.poll(async () => (await tile())?.config.simple.values.iconPicture ?? '').toMatch(/^\/api\/images\//);
	const svg = await (await request.get((await tile()).config.simple.values.iconPicture)).text();
	expect(svg.startsWith('<svg')).toBe(true);
});

test('Send to…: a drawing from draw into motion and story, palette colours into draw, then Open draw; send and open in one; motion keyframe by button', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	const stroke = { brush: 'pen', colour: '#ff004d', size: 12, points: [[100, 100, 0.5], [600, 400, 0.5]] };
	const mods: Record<string, [string, Record<string, string>]> = { mo: ['motion', {}], dr: ['sketch', { mode: 'free', free: JSON.stringify([{ w: 1600, h: 1000, strokes: [stroke] }]) }], pa: ['palettes', {}], st: ['story', {}] };
	let x = 20;
	for (const [id, [template, values]] of Object.entries(mods)) {
		d.modules.push({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
		d.layouts.lg.push({ moduleId: id, x, y: 20, w: 4, h: 4 });
		x += 5;
	}
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const values = async (id: string) => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === id).config.simple.values;
	await page.locator('[data-module="dr"]').getByRole('button', { name: 'draw' }).click();
	const draw = page.getByRole('dialog', { name: 'draw' });
	await draw.getByRole('button', { name: 'Send to' }).click();
	await expect(draw.getByRole('menuitem').filter({ hasText: /\S/ })).toHaveText(['motion', 'story', 'board']);
	await expect(draw.getByRole('menuitem', { name: 'board, and open it' })).toHaveCount(0); // no board tile here
	await draw.getByRole('menuitem', { name: 'motion', exact: true }).click();
	await expect(draw.getByText('Sent to motion.')).toBeVisible();
	await draw.getByRole('button', { name: 'Send to' }).click();
	await draw.getByRole('menuitem', { name: 'story', exact: true }).click();
	await expect(draw.getByText('Sent to story.')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect.poll(async () => JSON.parse((await values('st')).stories ?? '[]')[0]?.frames?.[0]?.drawing?.strokes?.length).toBe(1);
	await page.locator('[data-module="pa"]').getByRole('button', { name: 'palette' }).click();
	const palette = page.getByRole('dialog', { name: 'palette' });
	await palette.getByRole('button', { name: 'Send to' }).click();
	await expect(palette.getByRole('menuitem').filter({ hasText: /\S/ })).toHaveText(['draw', 'draw, as a print']);
	await palette.getByRole('menuitem', { name: 'draw', exact: true }).click();
	await expect(palette.getByText('Sent to draw.')).toBeVisible();
	// Open in…: palette closes, draw opens with the colours in.
	await palette.getByRole('button', { name: 'Open draw' }).click();
	await expect(palette).toBeHidden();
	await expect(draw).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(draw).toBeHidden();
	await expect.poll(async () => JSON.parse((await values('dr')).colours ?? '[]').length).toBe(16);
	await page.locator('[data-module="mo"]').getByRole('button', { name: 'motion' }).click();
	const motion = page.getByRole('dialog', { name: 'motion' });
	await motion.getByRole('list', { name: 'Layers' }).getByRole('button', { name: 'Drawing 1', exact: true }).click();
	await expect(motion.getByRole('button', { name: /^Drawing 1 keyframe at/ })).toHaveCount(1);
	await motion.getByLabel('Time').fill('2');
	await motion.getByRole('button', { name: 'Add keyframe' }).click();
	await expect(motion.getByRole('button', { name: /^Drawing 1 keyframe at/ })).toHaveCount(2);
	await expect(motion.getByRole('button', { name: 'Add keyframe' })).toBeDisabled();
	// The arrow beside a place sends and opens it at once.
	await page.keyboard.press('Escape');
	await expect(motion).toBeHidden();
	await page.locator('[data-module="dr"]').getByRole('button', { name: 'draw' }).click();
	await draw.getByRole('button', { name: 'Send to' }).click();
	await draw.getByRole('menuitem', { name: 'story, and open it' }).click();
	await expect(draw).toBeHidden();
	await expect(page.getByRole('dialog', { name: 'story' })).toBeVisible();
	await expect.poll(async () => JSON.parse((await values('st')).stories ?? '[]')[0]?.frames?.length).toBe(2);
});

test('motion, stop motion: frames from photos in name order, a blank one drawn on, held, sped up; a drawing sent as a frame', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	const stroke = { brush: 'pen', colour: '#ff004d', size: 12, points: [[100, 100, 0.5], [600, 400, 0.5]] };
	d.modules.push({ id: 'mo', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'motion', values: {} } } });
	d.modules.push({ id: 'dr', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'sketch', values: { mode: 'free', free: JSON.stringify([{ w: 1600, h: 900, strokes: [stroke] }]) } } } });
	d.layouts.lg.push({ moduleId: 'mo', x: 30, y: 20, w: 4, h: 4 }, { moduleId: 'dr', x: 30, y: 30, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await page.locator('[data-module="mo"]').getByRole('button', { name: 'motion' }).click();
	const tool = page.getByRole('dialog', { name: 'motion' });
	await tool.getByRole('button', { name: 'Stop motion' }).click();
	const frames = tool.getByRole('list', { name: 'Frames' }).getByRole('button');
	await expect(frames).toHaveCount(1);
	// A 1 × 1 PNG, three times: the lone blank frame is taken over.
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
	await tool.getByLabel('Photos as frames').setInputFiles(['IMG_10.png', 'IMG_2.png', 'IMG_3.png'].map((name) => ({ name, mimeType: 'image/png', buffer: png })));
	await expect(frames).toHaveCount(3);
	await tool.getByRole('button', { name: 'New frame' }).click();
	await expect(frames).toHaveCount(4);
	await expect(tool.getByText(/^Frame 4 of 4/)).toBeVisible();
	await tool.getByLabel('Hold').fill('3');
	await tool.getByRole('group', { name: 'Frames a second' }).getByRole('button', { name: '6' }).click();
	await tool.getByRole('group', { name: 'Work on' }).getByRole('button', { name: 'Draw' }).click();
	const paper = tool.getByRole('application', { name: 'Drawing' });
	const box = (await paper.boundingBox())!;
	await page.mouse.move(box.x + 100, box.y + 80);
	await page.mouse.down();
	await page.mouse.move(box.x + 300, box.y + 160, { steps: 8 });
	await page.mouse.up();
	await expect(tool.getByRole('button', { name: 'Send to' })).toHaveCount(1);
	const stop = async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'mo').config.simple.values.motion ?? '{}').layers?.[0]?.data;
	await expect.poll(async () => (await stop())?.frames?.[3]?.strokes?.length).toBe(1);
	const s = await stop();
	expect(s.fps).toBe(6);
	expect(s.frames[3].hold).toBe(3);
	expect(s.frames.slice(0, 3).every((f: { photo?: string }) => f.photo?.startsWith('/api/images/'))).toBe(true);
	await page.keyboard.press('Escape');
	await page.locator('[data-module="dr"]').getByRole('button', { name: 'draw' }).click();
	const draw = page.getByRole('dialog', { name: 'draw' });
	await draw.getByRole('button', { name: 'Send to' }).click();
	await draw.getByRole('menuitem', { name: 'motion, as a frame', exact: true }).click();
	await expect(draw.getByText('Sent to motion, as a frame.')).toBeVisible();
	await expect.poll(async () => (await stop())?.frames?.length).toBe(5);
});

test('Inspiration, Send to…: the picture into motion, its colours into palette; the list above the tile', async ({ page, request }) => {
	await page.route('**/api/data?*', (route) => {
		const target = new URL(route.request().url()).searchParams.get('url') ?? '';
		if (!target.includes('commons.wikimedia.org')) return route.fulfill({ status: 404, json: {} });
		return route.fulfill({ json: { query: { pages: [{ title: 'File:Two colours.png', imageinfo: [{ url: 'https://upload.example/two.png', thumburl: 'https://upload.example/two-1600.png', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Two_colours.png', extmetadata: {} }] }] } } });
	});
	const png = await page.evaluate(() => {
		const c = Object.assign(document.createElement('canvas'), { width: 40, height: 20 });
		const g = c.getContext('2d')!;
		[g.fillStyle = '#ff0000', g.fillRect(0, 0, 20, 20), (g.fillStyle = '#0000ff'), g.fillRect(20, 0, 20, 20)];
		return c.toDataURL('image/png').split(',')[1]!;
	});
	await page.route('**/api/picture?*', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') }));
	const d = await (await request.get('/api/dashboard')).json();
	for (const [id, template, x, values] of [['in', 'inspire', 30, { colours: 2, source: 'photo' }], ['mo', 'motion', 37, {}], ['pa', 'palettes', 42, {}]] as const) {
		d.modules.push({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
		d.layouts.lg.push({ moduleId: id, x, y: 20, w: id === 'in' ? 6 : 4, h: id === 'in' ? 6 : 4 });
	}
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="in"]');
	await expect(tile.getByRole('group', { name: 'Its colours' }).getByRole('button')).toHaveCount(2);
	await tile.getByRole('button', { name: 'Send to' }).click();
	const menu = page.getByRole('menu', { name: 'Send to' });
	await expect(menu.getByText('The picture')).toBeVisible();
	await expect(menu.getByText('Its colours')).toBeVisible();
	await menu.getByRole('menuitem', { name: 'motion', exact: true }).click();
	await expect(tile.getByText('Sent to motion.')).toBeVisible();
	await tile.getByRole('button', { name: 'Send to' }).click();
	await menu.getByRole('menuitem', { name: 'palette', exact: true }).click();
	await expect(tile.getByText('Sent to palette.')).toBeVisible();
	const values = async (id: string) => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === id).config.simple.values;
	await expect.poll(async () => JSON.parse((await values('mo')).motion ?? '{}').layers?.[0]?.kind).toBe('photo');
	expect(JSON.parse((await values('pa')).colours).sort()).toEqual(['#0000FF', '#FF0000']);
	// Pressing in the list never dragged the tile.
	expect(JSON.parse(JSON.stringify((await (await request.get('/api/dashboard')).json()).layouts.lg.find((p: { moduleId: string }) => p.moduleId === 'in')))).toMatchObject({ x: 30, y: 20 });
});

test('motion, Lottie: a file opened as a layer, the canvas its size, its colours swapped, faster, later; in the Lottie export', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'mo', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'motion', values: {} } } });
	d.layouts.lg.push({ moduleId: 'mo', x: 20, y: 20, w: 4, h: 4 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	// A red square sliding across, 2 seconds at 30 frames a second.
	const file = { v: '5.7.0', fr: 30, ip: 0, op: 60, w: 400, h: 200, nm: 'square', ddd: 0, assets: [], layers: [{ ddd: 0, ind: 1, ty: 4, nm: 'sq', sr: 1, ao: 0, ip: 0, op: 60, st: 0, bm: 0, ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 1, k: [{ t: 0, s: [50, 100, 0], o: { x: [0.4], y: [0] }, i: { x: [0.6], y: [1] } }, { t: 60, s: [350, 100, 0] }] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } }, shapes: [{ ty: 'gr', it: [{ ty: 'rc', d: 1, s: { a: 0, k: [80, 80] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 0 } }, { ty: 'fl', c: { a: 0, k: [1, 0, 0, 1] }, o: { a: 0, k: 100 }, r: 1 }, { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }] }] }] };
	await page.locator('[data-module="mo"]').getByRole('button', { name: 'motion' }).click();
	const tool = page.getByRole('dialog', { name: 'motion' });
	await tool.getByLabel('Lottie file').setInputFiles({ name: 'square.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
	await expect(tool.getByRole('list', { name: 'Layers' }).getByRole('button', { name: 'square', exact: true })).toBeVisible();
	const stage = tool.getByRole('application', { name: 'The stage' });
	await expect(stage.locator('svg').first()).toHaveAttribute('viewBox', '0 0 400 200');
	await expect(stage.locator('[fill="rgb(255,0,0)"]')).toHaveCount(1);
	await expect(tool.getByLabel('Length')).toHaveValue('2');
	// Its colour swapped, and played twice as fast from half a second.
	await tool.getByLabel('Colour #ff0000').evaluate((el: HTMLInputElement) => ((el.value = '#0000ff'), el.dispatchEvent(new Event('change', { bubbles: true }))));
	await expect(stage.locator('[fill="rgb(0,0,255)"]')).toHaveCount(1);
	await expect(tool.getByRole('button', { name: 'Its own' })).toBeVisible();
	await tool.getByLabel('Speed').fill('2');
	await tool.getByLabel('Starts at').fill('0.5');
	await expect(tool.getByText('Plays round every 1.00 s')).toBeVisible();
	await expect(stage.locator('[fill="rgb(0,0,255)"]')).toHaveCount(0); // at 0 s it has not started
	await tool.getByRole('button', { name: 'Export' }).click();
	const download = page.waitForEvent('download');
	await tool.getByRole('button', { name: 'Lottie' }).last().click();
	const out = JSON.parse((await import('node:fs')).readFileSync(await (await download).path(), 'utf8'));
	expect(out.assets.map((a: { id: string }) => a.id)).toContain('L0_comp');
	expect(JSON.stringify(out)).toContain('[0,0,1,1]');
	expect(out.layers.filter((l: { refId?: string }) => l.refId === 'L0_comp').map((l: { ip: number }) => l.ip).sort((a: number, b: number) => a - b)).toEqual([15, 45]);
	await expect.poll(async () => JSON.parse((await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'mo').config.simple.values.motion ?? '{}').layers?.[0]?.data.speed).toBe(2);
});

test('Passwords: a passphrase made and copied, a new one, a password as set', async ({ page, request, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const d = await (await request.get('/api/dashboard')).json();
	const mods: [string, string, Record<string, unknown>][] = [['pw', 'passwords', {}], ['pp', 'passwords', { mode: 'password', length: 24, symbols: false }]];
	let x = 2;
	for (const [id, template, values] of mods) {
		d.modules.push({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template, values } } });
		d.layouts.lg.push({ moduleId: id, x, y: 20, w: 8, h: 8 });
		x += 9;
	}
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const phrase = page.locator('[data-module="pw"]').getByRole('button', { name: 'Copy the passphrase' });
	const first = await phrase.textContent();
	expect(first).toMatch(/^([A-Z][a-z]+-){5}[2-9]$/);
	await expect(page.locator('[data-module="pw"]')).toContainText('Good · 50 bits');
	await phrase.click();
	await expect(page.locator('[data-module="pw"]')).toContainText('Copied');
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first);
	await page.locator('[data-module="pw"]').getByRole('button', { name: 'New passphrase' }).click();
	await expect(phrase).not.toHaveText(first!);
	await expect(page.locator('[data-module="pp"]').getByRole('button', { name: 'Copy the password' })).toHaveText(/^[a-zA-Z2-9]{24}$/);
});

test('Backups: jobs check in with gro\'s key (a wrong key refused), OK, failed or never on the tile (late: unit tests); Edit has the lines to paste', async ({ page, request, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'bk', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'backups', values: { jobs: 'nightly 1d\nphotos 1w\ndb 6h\nnew' } } } });
	d.layouts.lg.push({ moduleId: 'bk', x: 20, y: 20, w: 12, h: 10 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	const { key } = await (await request.get('/api/backups')).json();
	expect((await request.get('/api/backups/nightly?key=wrong')).status()).toBe(403);
	expect((await request.get('/api/backups/Bad%20Name?key=' + key)).status()).toBe(400);
	expect(await (await request.get(`/api/backups/nightly?key=${key}`)).text()).toBe('OK, nightly: worked\n');
	expect((await request.post(`/api/backups/photos?key=${key}&status=fail&note=disk%20full`, { headers: { 'content-type': 'application/json' } })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="bk"]');
	const rows = tile.getByRole('list', { name: 'Backup jobs' }).getByRole('listitem');
	await expect(rows).toHaveCount(4);
	await expect(tile.getByRole('listitem', { name: 'nightly: OK' })).toContainText(/OK · 0 min\.? ago/);
	await expect(tile.getByRole('listitem', { name: 'photos: Failed' })).toBeVisible();
	await expect(tile.getByRole('listitem', { name: 'new: No check-in yet' })).toBeVisible();
	// Edit: the lines with gro's key, copied.
	const edit = await editModule(page, '[data-module="bk"]');
	await edit.getByLabel('Job name').fill('db');
	await expect(edit.getByText(`/api/backups/db?key=${key}&status=fail`).first()).toBeVisible();
	await edit.getByRole('button', { name: 'Copy: Just the address (OK)' }).click();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/api/backups/db\\?key=${key}$`));
});

test('Speed test: the latest from Speedtest Tracker big, the week as a chart with a failed test marked, the averages; no connection asks for one', async ({ page, request }) => {
	const now = Date.now();
	const r = (hoursAgo: number, down: number, up: number, ping: number, status = 'completed') => ({ id: hoursAgo, ping, download_bits: down, upload_bits: up, status, created_at: new Date(now - hoursAgo * 3_600_000).toISOString(), data: { server: { name: 'Stockholm' } } });
	await page.route('**/api/speedtest?**', (route) => route.fulfill({ json: { latest: { at: now - 2 * 3_600_000, down: 940e6, up: 410e6, ping: 8.2, server: 'Stockholm', ok: true }, history: [r(100, 800e6, 300e6, 12), r(50, 0, 0, 0, 'failed'), r(2, 940e6, 410e6, 8.2)].map((x) => ({ at: Date.parse(x.created_at), down: x.download_bits, up: x.upload_bits, ping: x.ping, server: 'Stockholm', ok: x.status === 'completed' })) } }));
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sp', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'speedtest', values: { connection: 'x' } } } });
	d.layouts.lg.push({ moduleId: 'sp', x: 20, y: 20, w: 12, h: 10 });
	d.modules.push({ id: 's0', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'speedtest', values: {} } } });
	d.layouts.lg.push({ moduleId: 's0', x: 2, y: 20, w: 8, h: 8 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="sp"]');
	await expect(tile).toContainText('↓940 Mbit/s');
	await expect(tile).toContainText('↑410 Mbit/s');
	await expect(tile).toContainText(/Ping 8.2 ms · 2 hr\.? ago · Stockholm/);
	await expect(tile.getByRole('img', { name: 'The last week' }).locator('rect.fail')).toHaveCount(1);
	await expect(tile).toContainText('on average ↓ 870 Mbit/s ↑ 355 Mbit/s, ping 10.1 ms');
	await expect(page.locator('[data-module="s0"]')).toContainText('Pick a Speedtest Tracker connection in Edit.');
});

test('GitHub: repos with builds, pull requests and issues; notifications counted; activity; the view kept; links to GitHub', async ({ page, request }) => {
	const now = Date.now();
	const info = {
		login: 'me',
		missing: [],
		repos: [
			{ name: 'me/gro', url: 'https://github.com/me/gro', private: true, stars: 12, prs: 2, issues: 3, pushed: now - 3_600_000, build: 'failing' },
			{ name: 'me/tool', url: 'https://github.com/me/tool', private: false, stars: 0, prs: 0, issues: 0, pushed: now - 86_400_000, build: 'passing' }
		],
		notes: [{ title: 'Add dark mode', kind: 'PullRequest', repo: 'me/gro', reason: 'review asked', at: now - 600_000, url: 'https://github.com/me/gro/pull/12' }],
		activity: [{ who: 'ann', text: 'opened issue #7: Bug', repo: 'me/gro', at: now - 7_200_000, url: 'https://github.com/me/gro/issues/7' }]
	};
	await page.route('**/api/github?**', (route) => route.fulfill({ json: info }));
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'gh', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'github', values: { connection: 'x' } } } });
	d.layouts.lg.push({ moduleId: 'gh', x: 20, y: 20, w: 12, h: 12 });
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const tile = page.locator('[data-module="gh"]');
	const repos = tile.getByRole('list', { name: 'Repos' }).getByRole('link');
	await expect(repos).toHaveCount(2);
	await expect(repos.first()).toContainText('gro');
	await expect(repos.first()).toContainText('2 pull requests · 3 issues · ★ 12');
	await expect(repos.first().locator('i.failing')).toHaveCount(1);
	await expect(repos.nth(1)).toContainText('Nothing open');
	await expect(repos.first()).toHaveAttribute('href', 'https://github.com/me/gro');
	await expect(tile.getByRole('button', { name: 'Inbox1' })).toBeVisible();
	await tile.getByRole('button', { name: /Inbox/ }).click();
	await expect(tile.getByRole('list', { name: 'Inbox' }).getByRole('link')).toHaveAttribute('href', 'https://github.com/me/gro/pull/12');
	await expect(tile).toContainText('gro · review asked');
	await tile.getByRole('button', { name: 'Activity' }).click();
	await expect(tile.getByRole('list', { name: 'Activity' })).toContainText('ann opened issue #7: Bug');
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'gh').config.simple.values.view).toBe('activity');
});

test('Settings → Colours: an own palette using one colour twice still lets every colour be picked again (2026-11-05)', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.settings.look = { ...d.settings.look, custom: ['#2b2a2a', '#2b2a2a', '#eb763f', '#2b2a2a', '#ebe4da'] };
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await (await openMenu(page)).getByRole('button', { name: 'Settings' }).click();
	const settings = page.getByRole('dialog', { name: 'Settings' });
	const pick = page.getByRole('dialog', { name: 'Pick a colour' });
	for (const i of [1, 2, 3]) {
		await settings.locator('.own input[type=color]').nth(i).click();
		await expect(pick).toBeVisible();
		await pick.getByRole('group', { name: 'Palette' }).getByRole('button').first().click();
		await pick.getByLabel('Hex').press('Enter');
		await expect(pick).toBeHidden();
	}
	await expect(settings.locator('.own input[type=color]').nth(2)).toHaveValue('#2b2a2a');
	expect(errors).toEqual([]);
});

test('Settings → Colours: a faint accent gets the warning under the colours, with its ratios, and loses it when lighter (2026-11-05)', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.settings.look = { ...d.settings.look, custom: ['#1d2b26', '#20302a', '#eb763f', '#9be37a', '#f2efe9'] };
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.reload();
	await (await openMenu(page)).getByRole('button', { name: 'Settings' }).click();
	const settings = page.getByRole('dialog', { name: 'Settings' });
	const warning = settings.getByRole('note').filter({ hasText: 'is hard to see' });
	await expect(warning).toHaveCount(0);
	const pick = page.getByRole('dialog', { name: 'Pick a colour' });
	const setPrimary = async (hex: string) => {
		await settings.locator('.own input[type=color]').nth(2).click();
		await pick.getByLabel('Hex').fill(hex);
		await pick.getByLabel('Hex').press('Enter');
		await expect(pick).toBeHidden();
	};
	await setPrimary('8a1c1c');
	await expect(warning).toHaveText(/^Primary is hard to see on the page \(1\.6:1\) and tiles \(1\.5:1\)/);
	// Under the colours, before Accent.
	const [w, saved] = [await warning.boundingBox(), await settings.getByRole('group', { name: 'Accent', exact: true }).boundingBox()];
	expect(w!.y).toBeLessThan(saved!.y);
	await setPrimary('ff6b5e');
	await expect(warning).toHaveCount(0);
});

test('Settings → Phone: every module (a group as one, bookmarks and folders as one line each) with a switch; the handle moves a line; a phone shows one column, small ones three to a row', async ({ page }) => {
	await page.goto('/');
	await page.locator('.module').first().waitFor();
	const settings = await openSettings(page);
	const card = settings.getByRole('region', { name: 'Phone' });
	const names = () => card.locator('.phone-row .fname').evaluateAll((els) => els.map((e) => e.childNodes[0]!.textContent!.trim()));
	await expect.poll(names).toEqual(['gro', 'Bookmarks', 'Folders', 'Icon / Logo / Pic']);
	// The chevron shows each bookmark; one switched off.
	await card.getByRole('button', { name: /^Bookmarks/ }).click();
	await card.getByLabel('Svelte on a phone').uncheck();
	await expect(card.getByRole('button', { name: /^Bookmarks/ })).toContainText('2 of 3');
	// The arrow key moves Folders above Bookmarks.
	await card.getByRole('button', { name: 'Move Folders' }).press('ArrowUp');
	await expect.poll(names).toEqual(['gro', 'Folders', 'Bookmarks', 'Icon / Logo / Pic']);
	await page.keyboard.press('Escape');
	await page.setViewportSize({ width: 390, height: 800 });
	await expect(page.locator('[data-module="a"]')).toHaveCount(0);
	const grid = (await page.locator('.grid').first().boundingBox())!;
	const box = async (id: string) => (await page.locator(`.grid [data-module="${id}"]`).first().boundingBox())!;
	// The Text and the bookmark too wide to be small fill the width; the small bookmark is a quarter of it; folder before bookmarks.
	expect((await box('wide')).width).toBeCloseTo(grid.width, -1);
	expect((await box('c')).width).toBeCloseTo(grid.width, -1);
	expect((await box('half')).width).toBeCloseTo(grid.width / 4, -1);
	const [b, half] = [await box('b'), await box('half')]; // the folder first, on the same row (both small)
	expect(b.y).toBeCloseTo(half.y, 0);
	expect(b.x).toBeLessThan(half.x);
	expect((await box('half')).y).toBeLessThan((await box('c')).y);
});
