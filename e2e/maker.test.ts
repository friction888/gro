import { expect, test, type Locator, type Page } from '@playwright/test';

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
});

async function open(page: Page) {
	await page.goto('/');
	await page.locator('.module').first().waitFor();
}

/** Paint a rectangle on an empty area (half-cell units) and choose "New module": opens Modules, where `kind` is
 *  picked (nothing is, at first: owner, 2026-10-08).
 *  Dashboard-wide menu fields ("Text" for an own colour) can share a label with Simple form fields, so
 *  every test scopes to the returned dialog rather than querying the whole page. */
async function paintAndCreate(page: Page, x0: number, y0: number, x1: number, y1: number, kind = 'Note') {
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	await page.mouse.move(grid.x + x0 * unit, grid.y + y0 * unit);
	await page.mouse.down();
	await page.mouse.move(grid.x + x1 * unit, grid.y + y1 * unit, { steps: 6 });
	await page.mouse.up();
	await page.getByRole('button', { name: 'New module', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await expect(dialog).toBeVisible();
	await pickType(dialog, kind);
	return { grid, unit, dialog };
}

/** Save in Modules and wait for it to close back onto the dashboard. */
async function save(page: Page) {
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByRole('dialog', { name: MODULES })).toBeHidden();
}

test('paint a spot, make a note in the Simple tab, and it appears there on the dashboard', async ({ page }) => {
	const { grid, unit, dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await dialog.getByLabel('Text', { exact: true }).fill('Hello gro');
	await save(page);
	// Drawn directly (a preset gro wrote), not in a frame.
	const mod = page.locator('[data-module]').filter({ has: page.locator('.note') });
	await expect(mod.locator('.note')).toHaveValue('Hello gro');
	const box = (await mod.boundingBox())!;
	expect(box.x - grid.x).toBeCloseTo(20 * unit, 0);
	expect(box.y - grid.y).toBeCloseTo(10 * unit, 0);
	expect(box.width).toBeCloseTo(8 * unit, 0);
	expect(box.height).toBeCloseTo(6 * unit, 0);
});

test('editing the code in Advanced locks the Simple form until starting over', async ({ page }) => {
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await dialog.getByRole('button', { name: 'Advanced', exact: true }).click();
	const css = dialog.getByLabel('CSS');
	await expect(css).toHaveValue(/\.note/); // the code the Simple tab wrote
	await dialog.getByLabel('HTML').fill('<p class="mine">Hand made</p>');
	await dialog.getByRole('button', { name: 'Simple', exact: true }).click();
	await expect(dialog.getByText('no longer applies')).toBeVisible();
	await save(page);
	// Hand-edited code runs as an Advanced module.
	const id = await page.locator('[data-module]').filter({ has: page.locator('.mine') }).getAttribute('data-module');
	const mod = page.locator(`[data-module="${id}"]`);
	await expect(mod.locator('.mine')).toHaveText('Hand made');

	// Edit again (right-click, "Edit"), start over from Simple: back to the generated note.
	await mod.click({ button: 'right', position: { x: 5, y: 5 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const editDialog = page.getByRole('dialog', { name: MODULES });
	await expect(editDialog).toBeVisible();
	await editDialog.getByRole('button', { name: /Start over from Simple/ }).click();
	await expect(editDialog.getByLabel('Text', { exact: true })).toBeVisible();
	await save(page);
	await expect(mod.locator('.note')).toBeVisible();
});

test('a link inside a module opens in a new tab', async ({ page, context }) => {
	await context.route('https://example.com/**', (r) => r.fulfill({ body: 'ok' }));
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await dialog.getByRole('button', { name: 'Advanced', exact: true }).click();
	await dialog.getByLabel('HTML').fill('<a href="https://example.com">Example</a>');
	await save(page);
	const link = page.locator('[data-module]').getByRole('link', { name: 'Example', exact: true });
	await expect(link).toBeVisible();
	const at = (await link.boundingBox())!;
	const popup = page.waitForEvent('popup');
	await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
	expect((await popup).url()).toContain('example.com');
});

test('the clock shows the time', async ({ page }) => {
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await pickType(dialog, 'Clock');
	await save(page);
	await expect(page.locator('[data-module] .time')).toHaveText(/^\d\d:\d\d$/);
});

test('Advanced code stays in its module: its CSS does not leak out, errors show in it, safe mode switches it off', async ({ page }) => {
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await dialog.getByRole('button', { name: 'Advanced', exact: true }).click();
	await dialog.getByLabel('HTML').fill('<p id="out">x</p>');
	await dialog.getByLabel('CSS').fill('* { color: rgb(255, 0, 0) !important; } p { font-size: 40px; }');
	await dialog.getByLabel('JS').fill(`const secret = 1; document.getElementById('out').textContent = 'ran'; setTimeout(() => { throw new Error('Oops'); }, 50);`);
	await save(page);
	const id = await page.locator('[data-module]').filter({ has: page.locator('#out') }).getAttribute('data-module');
	const mod = page.locator(`[data-module="${id}"]`);
	await expect(mod.locator('#out')).toHaveText('ran');
	await expect(mod.locator('#out')).toHaveCSS('color', 'rgb(255, 0, 0)');
	await expect(mod).toContainText('Oops'); // the error, in the module
	// The rest of the page is untouched.
	await expect(page.locator('[data-module="c"]')).not.toHaveCSS('color', 'rgb(255, 0, 0)');
	await page.goto('/?safe');
	await expect(mod).toContainText('off in safe mode');
	await expect(mod.locator('#out')).toHaveCount(0);
});

test('modules are used directly: type into a field, scroll; pressing elsewhere drags', async ({ page }) => {
	const { grid, unit, dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await dialog.getByRole('button', { name: 'Advanced', exact: true }).click();
	await dialog.getByLabel('HTML').fill('<input id="field" placeholder="type here"><div id="long" style="height:800px">long</div>');
	await dialog.getByLabel('CSS').fill(':host { overflow: auto !important; }');
	await save(page);
	const mod = page.locator('[data-module]').filter({ has: page.locator('#field') });
	const frame = mod;

	// Click into the field and type: no mode, no double-click.
	await frame.locator('#field').click();
	await page.keyboard.type('hello');
	await expect(frame.locator('#field')).toHaveValue('hello');
	const before = (await mod.boundingBox())!;
	expect(before.x - grid.x).toBeCloseTo(20 * unit, 0); // typing did not move it

	// The wheel scrolls inside the module.
	await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
	await page.mouse.wheel(0, 200);
	await expect.poll(() => mod.locator('.host').evaluate((b) => b.scrollTop)).toBeGreaterThan(0);

	// Pressing on the text part (not a field; low in the module, the field has scrolled away) drags it.
	const x = before.x + 20, y = before.y + before.height - 20;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 4 * unit, y, { steps: 8 });
	await page.mouse.up();
	await expect(page.locator('.module.moving')).toHaveCount(0);
	expect((await mod.boundingBox())!.x - grid.x).toBeCloseTo(24 * unit, 0);
});

test('write straight into a note on the dashboard; it is saved', async ({ page }) => {
	await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await save(page);
	const note = page.locator('[data-module] .note');
	await note.click();
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.type('Buy milk');
	await expect(note).toHaveValue('Buy milk');
	await page.waitForTimeout(600); // saved 300 ms after the change
	await page.reload();
	await page.locator('.module').first().waitFor();
	await expect(page.locator('[data-module] .note')).toHaveValue('Buy milk');
});

test('a note drawn directly: pressing in its text does not drag, its edge does', async ({ page }) => {
	const { grid, unit } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await save(page);
	const mod = page.locator('[data-module]').filter({ has: page.locator('.note') });
	const b = (await mod.boundingBox())!;
	for (const [x, y] of [[b.x + b.width / 2, b.y + b.height / 2], [b.x + 2, b.y + b.height / 2]]) {
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + 4 * unit, y, { steps: 8 });
		await page.mouse.up();
		await expect(page.locator('.module.moving')).toHaveCount(0);
	}
	expect((await mod.boundingBox())!.x - grid.x).toBeCloseTo(24 * unit, 0); // moved once, by the edge
});

test('paint inside an open folder: the new module goes into it, and Save returns to the folder', async ({ page }) => {
	await open(page);
	await page.locator('[data-module="b"]').click(); // the Work folder
	const folderDialog = page.getByRole('dialog', { name: 'Work' });
	const grid = (await folderDialog.locator('.grid').boundingBox())!;
	const unit = grid.width / 32;
	await page.mouse.move(grid.x + 6.2 * unit, grid.y + 1.2 * unit);
	await page.mouse.down();
	await page.mouse.move(grid.x + 11.8 * unit, grid.y + 4.8 * unit, { steps: 6 });
	await page.mouse.up();
	await folderDialog.getByRole('button', { name: 'New module' }).click();
	const modules = page.getByRole('dialog', { name: MODULES });
	await expect(modules).toBeVisible();
	await pickType(modules, 'Note');
	await modules.getByLabel('Text', { exact: true }).fill('In the folder');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(modules).toBeHidden();
	await expect(folderDialog).toBeVisible(); // still in the folder, never left it
	await expect(folderDialog.locator('textarea.note')).toHaveValue('In the folder');
	await page.keyboard.press('Escape');
	await expect(page.locator('.grid').first().locator('textarea.note')).toHaveCount(0); // not on the dashboard
});

test('weather: gro fetches for the module; local addresses are refused', async ({ page, request }) => {
	// Fake answers, so the test never talks to the internet.
	await page.route('**/api/data?url=*', (route) => {
		const target = decodeURIComponent(new URL(route.request().url()).searchParams.get('url')!);
		if (target.includes('geocoding-api')) return route.fulfill({ json: { results: [{ name: 'Stockholm', latitude: 59.33, longitude: 18.07 }] } });
		return route.fulfill({
			json: {
				current: { temperature_2m: 8.4, weather_code: 3 },
				daily: { time: ['2026-09-23', '2026-09-24', '2026-09-25'], weather_code: [3, 61, 0], temperature_2m_max: [9.6, 11.2, 13], temperature_2m_min: [4.1, 6.9, 7] }
			}
		});
	});
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await pickType(dialog, 'Weather');
	await save(page);
	const mod = page.locator('[data-module]').filter({ has: page.locator('.weather') });
	await expect(mod).toContainText('8°C');
	await expect(mod).toContainText('Stockholm · Cloudy');
	await expect(mod.locator('.day')).toHaveCount(2); // the next days, this size

	// The server refuses addresses on this machine or the home network.
	for (const bad of ['http://example.com', 'https://192.168.1.1/', 'https://localhost:5173/api/dashboard']) {
		const res = await request.get(`/api/data?url=${encodeURIComponent(bad)}`);
		expect(res.status(), bad).toBe(400);
	}
	const ok = await request.get('/api/data');
	expect(ok.status()).toBe(400); // no address given
});

test('a note starts with a header strip, and Show switches it off', async ({ page }) => {
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 15.8);
	await dialog.getByLabel('Text', { exact: true }).fill('Milk');
	await save(page);
	const note = page.locator('[data-module]').filter({ has: page.locator('textarea.note') });
	await expect(note.locator('.header')).toHaveText('Milk'); // a note fills its tile, so it needs a handle
	await note.click({ button: 'right', position: { x: 5, y: 5 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const modules = page.getByRole('dialog', { name: MODULES });
	await expect(modules).toBeVisible();
	await modules.getByLabel('Show', { exact: true }).uncheck();
	await save(page);
	await expect(note.locator('.header')).toHaveCount(0);
});

test('Search: bookmarks first, then modules, then the web; a found module is shown, inside its folder', async ({ page, context }) => {
	await context.route('https://svelte.dev/**', (r) => r.fulfill({ body: 'ok' }));
	await context.route('https://search.brave.com/**', (r) => r.fulfill({ body: 'ok' }));
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 31.8, 13.8);
	await pickType(dialog, 'Search');
	await save(page);
	const field = page.locator('[data-module] .search input');
	const results = page.getByRole('listbox', { name: 'Search results' });

	// A bookmark: Enter opens the first match.
	await field.fill('svel');
	await expect(results.getByRole('option').first()).toContainText('Svelte');
	let popup = page.waitForEvent('popup');
	await field.press('Enter');
	expect((await popup).url()).toContain('svelte.dev');

	// A module (here a folder): shown, its window opened.
	await field.fill('work');
	await results.getByRole('option', { name: /Work/ }).click();
	await expect(page.getByRole('dialog', { name: 'Work' })).toBeVisible();
	await page.keyboard.press('Escape');

	// Nothing on the dashboard: the web is the one choice left.
	await field.fill('zzqx');
	await expect(results.getByRole('option')).toHaveCount(1);
	await expect(results.getByRole('option')).toContainText('Search Brave for “zzqx”');
	popup = page.waitForEvent('popup');
	await field.press('Enter');
	expect((await popup).url()).toBe('https://search.brave.com/search?q=zzqx');
});

test('Settings as a module: a button that opens the Settings window', async ({ page }) => {
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 27.8, 13.8);
	await pickType(dialog, 'Settings');
	await save(page);
	await page.locator('[data-module]').getByRole('button', { name: 'Settings' }).click();
	await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test("Text (was Header): its text is the Name, with live words, size, align, weight, colour and its own font", async ({ page }) => {
	const { dialog } = await paintAndCreate(page, 20.2, 10.2, 39.8, 13.8);
	await pickType(dialog, 'Text');
	await expect(dialog.getByText(/Words in braces fill themselves in/)).toBeVisible();
	await dialog.getByLabel('Name', { exact: true }).fill('{greeting}!');
	await dialog.getByRole('group', { name: 'Text size' }).getByRole('button', { name: 'Fixed' }).click();
	await dialog.getByLabel('Size', { exact: true }).fill('40');
	await dialog.getByRole('group', { name: 'Align' }).getByRole('button', { name: 'Centre' }).click();
	await dialog.getByRole('group', { name: 'Weight' }).getByRole('button', { name: 'Bold' }).click();
	await dialog.getByLabel('Own text colour').fill('#ff0000');
	await dialog.getByLabel('Font').selectOption('Inter');
	await save(page);
	const header = page.locator('[data-module] .header').filter({ hasText: /^Good (morning|afternoon|evening|night)!$/ });
	await expect(header).toBeVisible();
	await expect(header).toHaveCSS('font-size', '40px');
	await expect(header).toHaveCSS('justify-content', 'center');
	await expect(header).toHaveCSS('font-weight', '700');
	await expect(header).toHaveCSS('color', 'rgb(255, 0, 0)');
	expect(await header.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Inter Variable');
});

test('weather details, the next hours and days ahead, in Swedish with wind in km/h', async ({ page, request }) => {
	let asked = '';
	await page.route('**/api/data?url=*', (route) => {
		const target = decodeURIComponent(new URL(route.request().url()).searchParams.get('url')!);
		if (target.includes('geocoding-api')) return route.fulfill({ json: { results: [{ name: 'Göteborg', latitude: 57.7, longitude: 12 }] } });
		asked = target;
		const days = ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'];
		const hours = Array.from({ length: 24 }, (_, i) => `2026-10-01T${String(i).padStart(2, '0')}:00`);
		return route.fulfill({
			json: {
				current: { time: '2026-10-01T14:15', temperature_2m: 15.4, weather_code: 3, apparent_temperature: 13.2, relative_humidity_2m: 71, wind_speed_10m: 16 },
				daily: { time: days, weather_code: days.map(() => 3), temperature_2m_max: days.map(() => 17), temperature_2m_min: days.map(() => 11), precipitation_probability_max: days.map(() => 20), sunrise: ['2026-10-01T07:12'], sunset: ['2026-10-01T18:45'] },
				hourly: { time: hours, temperature_2m: hours.map(() => 15), weather_code: hours.map(() => 3) }
			}
		});
	});
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'wx', type: 'module', look: { header: false, background: 'surface', locked: false, hidePhone: false }, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template: 'weather', values: { place: 'Göteborg', unit: 'c', windUnit: 'kmh', locale: 'sv-SE', daysAhead: 3, hours: 4, feels: true, wind: true, sun: true } }, edited: false } });
	d.layouts.lg.push({ moduleId: 'wx', x: 20, y: 10, w: 14, h: 10 });
	await request.put('/api/dashboard', { data: d });
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/');
	const wx = page.locator('[data-module="wx"]');
	await expect(wx).toContainText('Göteborg · Molnigt');
	await expect(wx.locator('.details')).toHaveText(/Känns som 13°\s*Vind 16 km\/h\s*↑ 07:12 ↓ 18:45/);
	await expect(wx.locator('.hours .day')).toHaveCount(4);
	await expect(wx.locator('.hours .day').first()).toContainText('14');
	await expect(wx.locator('.days:not(.hours) .day')).toHaveCount(3);
	expect(asked).toContain('wind_speed_unit=kmh');
});

test('Special Characters: a click copies (clipboard, or the old way over http), Latest first and kept; NBSP; Clear in Modules', async ({ page }) => {
	// Record what is copied, both ways: the clipboard API, and the old way (a copy event from a hidden textarea).
	await page.addInitScript(() => {
		const w = window as unknown as { copied: string[] };
		w.copied = [];
		document.addEventListener('copy', (e) => w.copied.push((e.target as HTMLTextAreaElement).value));
		if (navigator.clipboard) navigator.clipboard.writeText = async (t) => void w.copied.push(t);
	});
	const copied = () => page.evaluate(() => (window as unknown as { copied: string[] }).copied);
	await paintAndCreate(page, 20, 20, 36, 32, 'Special Characters');
	await save(page);
	const mod = page.locator('[data-module]').filter({ has: page.getByRole('button', { name: 'En dash' }) });
	const latest = mod.locator('section').filter({ hasText: 'Latest' }).getByRole('button');
	await expect(mod.getByRole('heading', { name: 'Latest' })).toHaveCount(0);
	await expect(mod.getByRole('button', { name: 'Em dash' })).toHaveAttribute('title', 'Em dash');

	await mod.getByRole('button', { name: 'En dash' }).click();
	expect(await copied()).toEqual(['–']);
	await expect(latest).toHaveCount(1);

	// No clipboard API (plain http): the old way; the non-breaking space shows as NBSP but copies the real one.
	await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(new Error('not secure'))));
	const nbsp = mod.locator('section').filter({ hasText: 'Common' }).getByRole('button', { name: 'Non-breaking space' });
	await expect(nbsp).toHaveText('NBSP');
	await nbsp.click();
	expect(await copied()).toEqual(['–', ' ']);
	await expect(latest.first()).toHaveAttribute('aria-label', 'Non-breaking space');

	// Copied again: moves to the front, once. Kept after a reload.
	await mod.locator('section').filter({ hasText: 'Common' }).getByRole('button', { name: 'En dash' }).click();
	await expect(latest).toHaveCount(2);
	await expect(latest.first()).toHaveAttribute('aria-label', 'En dash');
	await page.reload();
	await expect(latest).toHaveCount(2);

	// Clear in Modules.
	await mod.getByRole('heading', { name: 'Latest' }).click({ button: 'right' });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const dialog = page.getByRole('dialog', { name: MODULES });
	await dialog.getByRole('button', { name: 'Clear' }).click();
	await expect(dialog.getByRole('button', { name: 'Clear' })).toBeDisabled();
	await save(page);
	await expect(latest).toHaveCount(0);
	await expect(mod.getByRole('button', { name: 'Right guillemet' })).toBeVisible();
});
