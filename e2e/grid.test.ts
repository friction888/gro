import { expect, test } from '@playwright/test';

// Modules glide and wobble into place after a drop; measure only once nothing is moving.
const settled = (page: import('@playwright/test').Page) => expect(page.locator('.module.moving')).toHaveCount(0);

// Every test starts from the default dashboard, and waits for it to load from the server.
test.beforeEach(async ({ request }) => {
	// A JSON type: SvelteKit 3 refuses a body-less DELETE from outside gro's page (see src/lib/send.ts).
	await request.delete('/api/dashboard', { headers: { 'content-type': 'application/json' } });
});
async function open(page: import('@playwright/test').Page) {
	await page.goto('/');
	await page.locator('.module').first().waitFor();
}

for (const width of [1920, 1280, 1024]) { // desktop widths (24 columns)
	test(`grid cells are square and fill the width at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await open(page);

		const grid = (await page.locator('.grid').boundingBox())!;
		const cell = grid.width / 24;

		// 'a' is one cell (2x2 half-cells), 'b' is 2x2 cells, 'c' is 3x1 cells at half-cell offset.
		const box = async (id: string) => (await page.locator(`[data-module="${id}"]`).boundingBox())!;
		const a = await box('a');
		const b = await box('b');
		const c = await box('c');

		expect(a.width).toBeCloseTo(cell, 1);
		expect(a.height).toBeCloseTo(cell, 1);
		expect(b.width).toBeCloseTo(b.height, 1);
		expect(c.x - grid.x).toBeCloseTo(5 * cell, 1);
		expect(c.y - grid.y).toBeCloseTo(1.5 * cell, 1);

		// A full-width module spans the row; one empty row sits below the lowest module.
		expect((await box('wide')).width).toBeCloseTo(grid.width, 1);
		expect(grid.height).toBeCloseTo(Math.max(4 * cell, 900), 1); // fills the 900px-tall screen

		// No horizontal scrollbar.
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	});
}

test('a module can be half a cell wide', async ({ page }) => {
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const half = (await page.locator('[data-module="half"]').boundingBox())!;
	expect(half.width).toBeCloseTo(grid.width / 48, 1);
	expect(half.height).toBeCloseTo(grid.width / 24, 1);
});

test('grid fills the screen and draws one shape per module', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	expect(grid.height).toBeGreaterThanOrEqual(900);
	expect(await page.locator('[data-shape]').count()).toBe(await page.locator('[data-module]').count());

	// The half-cell module's shape sits under it.
	const shape = (await page.locator('[data-shape="half"]').boundingBox())!;
	const mod = (await page.locator('[data-module="half"]').boundingBox())!;
	expect(shape.x).toBeGreaterThanOrEqual(mod.x);
	expect(shape.x + shape.width).toBeLessThanOrEqual(mod.x + mod.width);
});

test('dragging moves a module to a free spot and refuses an occupied one', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	const a = page.locator('[data-module="a"]');
	const center = async () => {
		const b = (await a.boundingBox())!;
		return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
	};
	const dragBy = async (dx: number, dy: number) => {
		const c = await center();
		await page.mouse.move(c.x, c.y);
		await page.mouse.down();
		await page.mouse.move(c.x + dx / 2, c.y + dy / 2);
		await page.mouse.move(c.x + dx, c.y + dy);
		await page.mouse.up();
		await settled(page);
	};

	// 'a' starts at (0, 2). Move it down 4 half-cells to an empty spot.
	await dragBy(0, 4 * unit);
	let box = (await a.boundingBox())!;
	expect(box.y - grid.y).toBeCloseTo(6 * unit, 1);

	// Try to drop it onto 'b' (x 2..6, y 2..6): refused, 'a' stays put.
	await dragBy(3 * unit, -3 * unit);
	box = (await a.boundingBox())!;
	expect(box.x - grid.x).toBeCloseTo(0, 1);
	expect(box.y - grid.y).toBeCloseTo(6 * unit, 1);
});

test('dragging the corner resizes a module', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	const c = page.locator('[data-module="c"]'); // 6 x 2 half-cells at (10, 3)
	await c.hover();
	const h = (await c.locator('.resize').boundingBox())!;
	const x = h.x + h.width / 2;
	const y = h.y + h.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + unit, y + unit);
	await page.mouse.move(x + 2 * unit, y + 3 * unit);
	await page.mouse.up();
		await settled(page);

	const box = (await c.boundingBox())!;
	expect(box.width).toBeCloseTo(8 * unit, 1);
	expect(box.height).toBeCloseTo(5 * unit, 1);
	expect(box.x - grid.x).toBeCloseTo(10 * unit, 1); // position unchanged
});

test.describe('dropping onto another module', () => {
	// Press on a module's centre, move the pointer to (ux, uy) in half-cell units, optionally rest, let go.
	async function dropAt(page: import('@playwright/test').Page, id: string, ux: number, uy: number, restMs: number) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		const b = (await page.locator(`[data-module="${id}"]`).boundingBox())!;
		await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		await page.mouse.down();
		await page.mouse.move(grid.x + ux * unit, grid.y + uy * unit, { steps: 8 });
		if (restMs) await page.waitForTimeout(restMs);
		return { grid, unit };
	}

	test('rest on the centre: the module falls into the folder', async ({ page }) => {
		await dropAt(page, 'c', 4, 4, 450); // folder 'b' covers x 2..6, y 2..6
		await expect(page.locator('[data-preview="folder"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		await expect(page.locator('[data-module="c"]')).toHaveCount(0);
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 2');
	});

	test('rest on an edge: the module merges next to it', async ({ page }) => {
		const { grid, unit } = await dropAt(page, 'a', 15.8, 4, 750); // right edge of 'c' (x 10..16, y 3..5)
		await expect(page.locator('[data-preview="merge"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		expect(a.x - grid.x).toBeCloseTo(16 * unit, 1);
		expect(a.y - grid.y).toBeCloseTo(3 * unit, 1);
	});

	test('merge follows the dragged module, not the cursor', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		// Grab 'a' (2 x 2 at 0, 2) near its right side, then push it so it half-covers the right end
		// of 'c' (x 10..16, y 3..5). The cursor ends up past 'c', over empty grid.
		await page.mouse.move(grid.x + 1.7 * unit, grid.y + 2.4 * unit); // not the resize corner
		await page.mouse.down();
		await page.mouse.move(grid.x + 16.3 * unit, grid.y + 3.4 * unit, { steps: 8 });
		await page.waitForTimeout(750);
		await expect(page.locator('[data-preview="merge"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		expect(a.x - grid.x).toBeCloseTo(16 * unit, 1);
		expect(a.y - grid.y).toBeCloseTo(3 * unit, 1);
	});

	test('a merged group moves together', async ({ page }) => {
		const { grid, unit } = await dropAt(page, 'a', 15.8, 4, 750); // merge 'a' onto the right of 'c'
		await page.mouse.up();
		await settled(page);
		// Drag 'c' down 4 half-cells: 'a' comes along.
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
		await page.mouse.down();
		await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + 4 * unit, { steps: 8 });
		await page.mouse.up();
		await settled(page);
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		const c2 = (await page.locator('[data-module="c"]').boundingBox())!;
		expect(c2.y - grid.y).toBeCloseTo(7 * unit, 1);
		expect(a.y - grid.y).toBeCloseTo(7 * unit, 1);
		expect(a.x - grid.x).toBeCloseTo(16 * unit, 1);
	});

	// Merge 'a' onto the right of 'c' (a group: c at x 10-16, a at 16-18, y 3-5), then drag the group by
	// c's middle to (x, y) in half-cells and rest there.
	async function dragGroupTo(page: import('@playwright/test').Page, x: number, y: number) {
		const { grid, unit } = await dropAt(page, 'a', 15.8, 4, 750);
		await page.mouse.up();
		await settled(page);
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
		await page.mouse.down();
		await page.mouse.move(grid.x + x * unit, grid.y + y * unit, { steps: 10 });
		await page.waitForTimeout(750);
		return { grid, unit };
	}

	test('a whole group rested on the edge of another module merges with it, keeping its shape', async ({ page }) => {
		const { grid, unit } = await dragGroupTo(page, 13, 2.4); // the group's top overlaps the header's bottom edge
		await expect(page.locator('[data-preview="merge"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		const c = (await page.locator('[data-module="c"]').boundingBox())!, a = (await page.locator('[data-module="a"]').boundingBox())!;
		expect(c.y - grid.y).toBeCloseTo(2 * unit, 1); // right under the header
		expect(a.y - grid.y).toBeCloseTo(2 * unit, 1);
		expect(a.x - c.x).toBeCloseTo(6 * unit, 1); // same shape
		// The header is in the group now: one group for all three.
		const group = await page.locator('[data-module="c"]').getAttribute('data-group');
		expect(group).toBeTruthy();
		await expect(page.locator('[data-module="wide"]')).toHaveAttribute('data-group', group!);
		await expect(page.locator('[data-module="a"]')).toHaveAttribute('data-group', group!);
	});

	test('a whole group rested on the middle of a folder goes into it and stays a group', async ({ page }) => {
		await dragGroupTo(page, 4, 4); // the middle of folder 'b' (x 2-6, y 2-6)
		await expect(page.locator('[data-preview="folder"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 3');
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog');
		const c = (await dialog.locator('[data-module="c"]').boundingBox())!, a = (await dialog.locator('[data-module="a"]').boundingBox())!;
		expect(a.x).toBeCloseTo(c.x + c.width, 0); // still side by side
		await expect(dialog.locator('[data-module="a"]')).toHaveAttribute('data-group', /./); // still a group
	});

	test('press and hold takes one module out of its group', async ({ page }) => {
		const { grid, unit } = await dropAt(page, 'a', 15.8, 4, 750); // merge 'a' onto the right of 'c'
		await page.mouse.up();
		await settled(page);
		// Hold 'a' still, then drag it down 4 half-cells: it moves alone.
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		await page.mouse.move(a.x + a.width / 2, a.y + a.height / 3);
		await page.mouse.down();
		await page.waitForTimeout(650);
		await page.mouse.move(a.x + a.width / 2, a.y + a.height / 3 + 4 * unit, { steps: 8 });
		await page.mouse.up();
		await settled(page);
		await page.waitForTimeout(500); // let the lift wobble finish
		expect((await page.locator('[data-module="a"]').boundingBox())!.y - grid.y).toBeCloseTo(7 * unit, 1);
		expect((await page.locator('[data-module="c"]').boundingBox())!.y - grid.y).toBeCloseTo(3 * unit, 1);
	});

	test('Edit group: a name shown as a tab, a background and corners for the whole group, and Ungroup all', async ({ page }) => {
		await dropAt(page, 'a', 15.8, 4, 750); // merge 'a' onto the right of 'c'
		await page.mouse.up();
		await settled(page);
		const tab = page.locator('[data-group-tab]');
		await page.locator('[data-module="c"]').hover();
		await expect(tab).toHaveCount(0); // no name, no tab
		await page.locator('[data-module="c"]').click({ button: 'right' });
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit group' }).click();
		const dialog = page.getByRole('dialog', { name: 'Group' });
		await dialog.getByLabel('Name').fill('Links');
		await dialog.getByRole('group', { name: 'Background' }).getByRole('button', { name: 'Yellow', exact: true }).click();
		await dialog.getByRole('group', { name: 'Tile shape' }).getByRole('button', { name: 'Square' }).click();
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog).toBeHidden();
		// Named: shown on the top-left member ('c', at x 10, y 3).
		await page.mouse.move(0, 0);
		await expect(tab).toHaveText('Links');
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		const t = (await tab.boundingBox())!;
		expect(t.x - grid.x).toBeCloseTo(10 * unit + 6, 0);
		expect(t.y + t.height / 2 - grid.y).toBeCloseTo(3 * unit, 0);
		// Both members drawn in the Primary colour.
		const fill = (id: string) => page.locator(`[data-shape="${id}"]`).getAttribute('fill');
		expect(await fill('c')).toBe(await fill('a'));
		expect(await fill('c')).toBe(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()));
		// Ungroup all: no group left, each member its own colour again.
		await page.locator('[data-module="c"]').click({ button: 'right' });
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit group' }).click();
		await dialog.getByRole('button', { name: 'Ungroup all' }).click();
		await expect(page.locator('[data-module="c"]')).not.toHaveAttribute('data-group', /./);
		await expect(page.locator('[data-module="a"]')).not.toHaveAttribute('data-group', /./);
		expect(await fill('c')).not.toBe(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()));
	});

	test('Edit group: one border around the group, a gap between members, locked, hidden on phone', async ({ page }) => {
		await dropAt(page, 'a', 15.8, 4, 750); // merge 'a' onto the right of 'c'
		await page.mouse.up();
		await settled(page);
		const shape = (id: string) => page.locator(`[data-shape="${id}"]`).evaluate((p) => p.getBoundingClientRect());
		expect((await shape('a')).left - (await shape('c')).right).toBeLessThan(1); // joined
		await page.locator('[data-module="c"]').click({ button: 'right' });
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit group' }).click();
		const dialog = page.getByRole('dialog', { name: 'Group' });
		await dialog.getByLabel('Border', { exact: true }).fill('4');
		await dialog.getByLabel('Solid', { exact: true }).fill('60');
		await dialog.getByLabel('Gap between members').check();
		await dialog.getByLabel('Lock in place').check();
		await dialog.getByLabel('Hide on phone').check();
		await dialog.getByRole('button', { name: 'Save' }).click();
		await expect(dialog).toBeHidden();
		// The border: an outline under each member, 8 px wide so 4 px shows outside.
		await expect(page.locator('.shapes path.halo')).toHaveCount(2);
		expect(await page.locator('.shapes path.halo').first().getAttribute('stroke-width')).toBe('8');
		// Solid for every member.
		for (const id of ['c', 'a']) expect(await page.locator(`[data-shape="${id}"]`).evaluate((p) => getComputedStyle(p.parentElement!).opacity)).toBe('0.6');
		// Apart: the dashboard's gap between them, still one group.
		expect((await shape('a')).left - (await shape('c')).right).toBeCloseTo(5, 0);
		await expect(page.locator('[data-module="a"]')).toHaveAttribute('data-group', (await page.locator('[data-module="c"]').getAttribute('data-group'))!);
		// Locked: a drag does not move it.
		const before = (await page.locator('[data-module="c"]').boundingBox())!;
		await page.mouse.move(before.x + before.width / 2, before.y + before.height / 3);
		await page.mouse.down();
		await page.mouse.move(before.x + before.width / 2 + 120, before.y + before.height / 3 + 80, { steps: 8 });
		await page.mouse.up();
		await settled(page);
		expect((await page.locator('[data-module="c"]').boundingBox())!.x).toBeCloseTo(before.x, 0);
		// Hidden on a phone-sized screen.
		await page.setViewportSize({ width: 500, height: 900 });
		await expect(page.locator('[data-module="c"]')).toHaveCount(0);
		await expect(page.locator('[data-module="a"]')).toHaveCount(0);
	});

	test('Group snap off: resting on an edge does not join a group', async ({ page, request }) => {
		const d = await (await request.get('/api/dashboard')).json();
		d.settings.look.groupSnap = false;
		await request.put('/api/dashboard', { data: d });
		await dropAt(page, 'a', 15.8, 4, 750); // where it would merge onto the right of 'c'
		await expect(page.locator('[data-preview="merge"]')).toHaveCount(0);
		await page.mouse.up();
		await settled(page);
		await expect(page.locator('[data-module="a"]')).not.toHaveAttribute('data-group', /./);
	});

	test("a grouped tile's own Solid is greyed out in Modules, with why", async ({ page }) => {
		await dropAt(page, 'a', 15.8, 4, 750); // merge 'a' onto the right of 'c'
		await page.mouse.up();
		await settled(page);
		await page.locator('[data-module="c"]').click({ button: 'right' });
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit', exact: true }).click();
		const dialog = page.getByRole('dialog', { name: /^(Bookmark|Module)$/ });
		await expect(dialog.getByLabel('Solid', { exact: true })).toBeDisabled();
		await expect(dialog.getByText(/share one Solid/)).toBeVisible();
	});

	test('let go before the wait: blocked, the module stays put', async ({ page }) => {
		const { grid, unit } = await dropAt(page, 'a', 4, 4, 0);
		await page.mouse.up();
		await settled(page);
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		expect(a.x - grid.x).toBeCloseTo(0, 1);
		expect(a.y - grid.y).toBeCloseTo(2 * unit, 1);
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 1');
	});
});

test.describe('folders', () => {
	test('clicking outside an open folder closes it; clicking inside does not', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog', { name: 'Work' });
		await dialog.locator('.grid').click({ position: { x: 200, y: 200 } });
		await expect(dialog).toBeVisible();
		await page.mouse.click(20, 880); // bottom-left corner, outside the folder
		await expect(dialog).toBeHidden();
	});

	test('click a folder to open it; its modules show on its own grid; Esc closes', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog', { name: 'Work' });
		await expect(dialog).toBeVisible();
		await expect(dialog.locator('[data-module="w1"]')).toContainText('GitHub');
		// 80% of the screen, 16 columns: a one-cell bookmark is one sixteenth of the folder, a bit bigger than outside.
		const ig = (await dialog.locator('.grid').boundingBox())!;
		const outside = (await page.locator('.grid').first().locator('[data-module="a"]').boundingBox())!;
		const inside = (await dialog.locator('[data-module="w1"]').boundingBox())!;
		expect(inside.width).toBeCloseTo(ig.width / 16, 0);
		expect(inside.width).toBeGreaterThan(outside.width);
		expect((await dialog.boundingBox())!.width).toBeCloseTo(1280 * 0.8, -1); // plus its 1 px border
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
	});

	test('a module dropped into a folder shows up inside it', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
		await page.mouse.down();
		await page.mouse.move(grid.x + 4 * unit, grid.y + 4 * unit, { steps: 8 });
		await page.waitForTimeout(750);
		await page.mouse.up();
		await settled(page);
		await page.locator('[data-module="b"]').click();
		await expect(page.getByRole('dialog').locator('[data-module="c"]')).toContainText('example.com');
	});

	test('dragging inside a folder rearranges it', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog');
		const grid = (await dialog.locator('.grid').boundingBox())!;
		const unit = grid.width / 32;
		const w1 = (await dialog.locator('[data-module="w1"]').boundingBox())!;
		await page.mouse.move(w1.x + w1.width / 2, w1.y + w1.height / 3);
		await page.mouse.down();
		await page.mouse.move(w1.x + w1.width / 2 + 6 * unit, w1.y + w1.height / 3 + 2 * unit, { steps: 8 });
		await page.mouse.up();
		await settled(page);
		const moved = (await dialog.locator('[data-module="w1"]').boundingBox())!;
		expect(moved.x - grid.x).toBeCloseTo(6 * unit, 1);
		expect(moved.y - grid.y).toBeCloseTo(2 * unit, 1);
		// Still there after closing and reopening.
		await page.keyboard.press('Escape');
		await page.locator('[data-module="b"]').click();
		const again = (await page.getByRole('dialog').locator('[data-module="w1"]').boundingBox())!;
		expect(again.x - grid.x).toBeCloseTo(6 * unit, 1);
	});

	test('drag a module out of a folder onto the dashboard', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const main = page.locator('.grid').first();
		const grid = (await main.boundingBox())!;
		const unit = grid.width / 48;
		await page.locator('[data-module="b"]').click();
		const w1 = (await page.getByRole('dialog').locator('[data-module="w1"]').boundingBox())!;
		await page.mouse.move(w1.x + w1.width / 2, w1.y + w1.height / 3);
		await page.mouse.down();
		// Out past the dialog's bottom-right, to an empty spot around (44, 30) on the dashboard.
		await page.mouse.move(grid.x + 44 * unit, grid.y + 30 * unit, { steps: 12 });
		await expect(page.locator('[data-preview="drop-in"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		await expect(page.getByRole('dialog')).toBeHidden();
		const out = (await main.locator('[data-module="w1"]').boundingBox())!;
		expect(out.x - grid.x).toBeCloseTo(43 * unit, 1);
		expect(out.y - grid.y).toBeCloseTo(29 * unit, 1);
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 0');
	});

	// Drag w1 (2 x 2) out of the Work folder and rest with the pointer at (x, y) on the dashboard (half-cells).
	async function restOutside(page: import('@playwright/test').Page, x: number, y: number) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const main = page.locator('.grid').first();
		const grid = (await main.boundingBox())!;
		const unit = grid.width / 48;
		await page.locator('[data-module="b"]').click();
		const w1 = (await page.getByRole('dialog').locator('[data-module="w1"]').boundingBox())!;
		await page.mouse.move(w1.x + w1.width / 2, w1.y + w1.height / 2);
		await page.mouse.down();
		await page.mouse.move(grid.x + x * unit, grid.y + y * unit, { steps: 12 });
		await page.waitForTimeout(750);
		return { main, grid, unit };
	}

	test('dragged out of a folder onto the edge of a dashboard module: it merges with it', async ({ page }) => {
		// Under 'a' (x 0-2, y 2-4), in the strip left of the folder window.
		const { main, grid, unit } = await restOutside(page, 1, 4.5);
		await expect(page.locator('[data-preview="merge"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		await expect(page.getByRole('dialog')).toBeHidden();
		const w1 = (await main.locator('[data-module="w1"]').boundingBox())!;
		expect(w1.x - grid.x).toBeCloseTo(0, 1); // against a's bottom edge
		expect(w1.y - grid.y).toBeCloseTo(4 * unit, 1);
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 0');
		await expect(page.locator('[data-module="w1"]')).toHaveAttribute('data-group', (await page.locator('[data-module="a"]').getAttribute('data-group'))!); // w1 and a are a group now
	});

	test('dragged out of a folder onto the middle of a dashboard module: both go into a new folder', async ({ page }) => {
		const { main } = await restOutside(page, 1, 3); // the middle of 'a' (x 0-2, y 2-4)
		await expect(page.locator('[data-preview="folder"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		await expect(page.getByRole('dialog')).toBeHidden();
		await expect(main.locator('[data-module="a"]')).toHaveCount(0);
		await expect(main.locator('[data-module="w1"]')).toHaveCount(0);
		await expect(main).toContainText('· 2'); // the new folder holds both
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 0');
	});

	test('dragging out onto a taken spot is blocked; the module stays in the folder', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').first().boundingBox())!;
		const unit = grid.width / 48;
		await page.locator('[data-module="b"]').click();
		const w1 = (await page.getByRole('dialog').locator('[data-module="w1"]').boundingBox())!;
		await page.mouse.move(w1.x + w1.width / 2, w1.y + w1.height / 3);
		await page.mouse.down();
		await page.mouse.move(grid.x + 20 * unit, grid.y + 1 * unit, { steps: 12 }); // over the header, above the dialog
		await page.mouse.up();
		await settled(page);
		await expect(page.getByRole('dialog').locator('[data-module="w1"]')).toBeVisible();
	});
});

test.describe('tablet and phone', () => {
	for (const [name, width, cols] of [['tablet', 800, 12], ['phone', 390, 6]] as const) {
		test(`${name}: ${cols} columns, layout generated from desktop; folder 80% (nearly full on a phone)`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await open(page);
			const grid = (await page.locator('.grid').first().boundingBox())!;
			const cell = grid.width / cols;
			// The full-width header is capped to the row; a 1-cell bookmark is one cell on a tablet, and on a phone a third
			// of the screen (Settings → Phone: one column, small ones three to a row, 2026-11-23).
			expect((await page.locator('[data-module="wide"]').boundingBox())!.width).toBeCloseTo(grid.width, 0);
			expect((await page.locator('[data-module="a"]').boundingBox())!.width).toBeCloseTo(name === 'phone' ? grid.width / 4 : cell, 0);
			// Nothing overlaps and nothing sticks out of the row.
			const boxes = await page.locator('.grid').first().locator('[data-module]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
			for (const b of boxes) expect(b.right).toBeLessThanOrEqual(grid.x + grid.width + 1);
			// Folder: 80% wide with 16 columns on a tablet; nearly full width with the dashboard's 6 columns on a phone.
			await page.locator('[data-module="b"]').click();
			const dialog = page.getByRole('dialog');
			const inner = (await dialog.locator('.grid').boundingBox())!;
			const inside = (await dialog.locator('[data-module="w1"]').boundingBox())!;
			if (name === 'tablet') {
				expect((await dialog.boundingBox())!.width).toBeCloseTo(width * 0.8, -1);
				expect(inside.width).toBeCloseTo(inner.width / 16, 0);
			} else {
				expect(inner.width).toBeGreaterThan(width * 0.8);
				expect(Math.abs(inside.width / cell - 1)).toBeLessThan(0.15); // about as big inside as outside
			}
		});
	}

	test('moving a module on tablet does not change desktop', async ({ page }) => {
		await page.setViewportSize({ width: 800, height: 800 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 24;
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		await page.mouse.move(a.x + a.width / 2, a.y + a.height / 3);
		await page.mouse.down();
		await page.mouse.move(a.x + a.width / 2 + 10 * unit, a.y + a.height / 3 + 10 * unit, { steps: 8 });
		await page.mouse.up();
		await settled(page);
		expect((await page.locator('[data-module="a"]').boundingBox())!.x - grid.x).toBeCloseTo(10 * unit, 0);
		// Back on desktop, 'a' is where it was (0, 2).
		await page.setViewportSize({ width: 1280, height: 800 });
		// The page switches to the desktop layout a moment after the window is resized.
		const left = async () => (await page.locator('[data-module="a"]').boundingBox())!.x - (await page.locator('.grid').boundingBox())!.x;
		await expect.poll(left).toBeCloseTo(0, 0);
		const g2 = (await page.locator('.grid').boundingBox())!;
		const a2 = (await page.locator('[data-module="a"]').boundingBox())!;
		expect(a2.y - g2.y).toBeCloseTo((2 * g2.width) / 48, 0);
	});
});

test('folders nest one level: a folder inside a folder cannot take another folder', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	// On the dashboard: put 'a' and 'c' together into a new folder (onto 'c').
	const drop = async (id: string, ux: number, uy: number) => {
		const m = (await page.locator(`.grid >> nth=0 >> [data-module="${id}"]`).boundingBox())!;
		await page.mouse.move(m.x + m.width / 2, m.y + m.height / 3);
		await page.mouse.down();
		await page.mouse.move(grid.x + ux * unit, grid.y + uy * unit, { steps: 8 });
		await page.waitForTimeout(750);
	};
	await drop('a', 13, 4); // centre of 'c' (x 10..16, y 3..5)
	await expect(page.locator('[data-preview="folder"]')).toBeVisible();
	await page.mouse.up();
	await settled(page);
	// Dashboard level: the new folder can go into 'Work' (2 levels deep is allowed).
	const newFolder = page.locator('.grid').first().locator('[data-module]').filter({ hasText: 'Folder' });
	const nf = (await newFolder.boundingBox())!;
	await page.mouse.move(nf.x + nf.width / 2, nf.y + nf.height / 3);
	await page.mouse.down();
	await page.mouse.move(grid.x + 4 * unit, grid.y + 4 * unit, { steps: 8 }); // centre of 'Work' (x 2..6, y 2..6)
	await page.waitForTimeout(750);
	await expect(page.locator('[data-preview="folder"]')).toBeVisible();
	await page.mouse.up();
	await settled(page);
	await expect(page.locator('[data-module="b"]')).toContainText('Work · 2');
	// Inside the inner folder (2 levels deep), two modules cannot be made into a folder.
	await page.locator('[data-module="b"]').click();
	const dialog = page.getByRole('dialog');
	await dialog.locator('[data-module]').filter({ hasText: 'Folder' }).click();
	await expect(page.getByRole('dialog', { name: 'Folder' })).toBeVisible();
	const items = dialog.locator('[data-module]');
	const first = (await items.nth(0).boundingBox())!, second = (await items.nth(1).boundingBox())!;
	await page.mouse.move(second.x + second.width / 2, second.y + second.height / 3);
	await page.mouse.down();
	await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 8 });
	await page.waitForTimeout(750);
	await expect(page.locator('[data-preview="folder"]')).toHaveCount(0);
	await page.mouse.up();
	await settled(page);
	await expect(dialog.locator('[data-module]')).toHaveCount(2); // blocked: still two modules, no new folder
});

test.describe('owner fixes: merge position, folder filling, big modules into folders', () => {
	async function start(page: import('@playwright/test').Page) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		return { grid, unit: grid.width / 48 };
	}
	async function dragTo(page: import('@playwright/test').Page, from: { x: number; y: number }, to: { x: number; y: number }) {
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 10 });
		await page.waitForTimeout(750);
	}

	test('merging onto the lower part of a taller module lines up there, not at its top', async ({ page }) => {
		const { grid, unit } = await start(page);
		// 'a' (2 x 2, grabbed at its centre) pushed onto the lower right of 'Work' (x 2..6, y 2..6).
		await dragTo(page, { x: grid.x + 1 * unit, y: grid.y + 3 * unit }, { x: grid.x + 6.2 * unit, y: grid.y + 5.2 * unit });
		await expect(page.locator('[data-preview="merge"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		const a = (await page.locator('[data-module="a"]').boundingBox())!;
		expect(a.x - grid.x).toBeCloseTo(6 * unit, 0);
		expect(a.y - grid.y).toBeCloseTo(4 * unit, 0);
	});

	test('modules put into a folder fill it left to right', async ({ page }) => {
		const { grid, unit } = await start(page);
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		await dragTo(page, { x: c.x + c.width / 2, y: c.y + c.height / 2 }, { x: grid.x + 4 * unit, y: grid.y + 4 * unit });
		await page.mouse.up();
		await settled(page);
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog');
		const ig = (await dialog.locator('.grid').boundingBox())!;
		const iu = ig.width / 32;
		const inC = (await dialog.locator('[data-module="c"]').boundingBox())!;
		expect(inC.x - ig.x).toBeCloseTo(2 * iu, 0); // right of GitHub (0, 0), same row
		expect(inC.y - ig.y).toBeCloseTo(0, 0);
	});

	test('a module bigger than a folder goes in when the pointer is on the folder, and is trimmed to fit', async ({ page }) => {
		const { grid, unit } = await start(page);
		// Grab the full-width header near its left end and point at the middle of 'Work'.
		await dragTo(page, { x: grid.x + 1 * unit, y: grid.y + 1 * unit }, { x: grid.x + 4 * unit, y: grid.y + 4.2 * unit });
		await expect(page.locator('[data-preview="folder"]')).toBeVisible();
		await page.mouse.up();
		await settled(page);
		await expect(page.locator('[data-module="b"]')).toContainText('Work · 2');
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog');
		const ig = (await dialog.locator('.grid').boundingBox())!;
		expect((await dialog.locator('[data-module="wide"]').boundingBox())!.width).toBeCloseTo(ig.width, 0);
	});
});

test('modules move and resize fluidly; only the dashed outline snaps', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	const c = page.locator('[data-module="c"]'); // 6 x 2 half-cells at (10, 3)
	const start = (await c.boundingBox())!;

	// Resize by 2.3 half-cells: the module is 2.3 wider right now, the outline 2 wider.
	await c.hover();
	const h = (await c.locator('.resize').boundingBox())!;
	await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
	await page.mouse.down();
	await page.mouse.move(h.x + h.width / 2 + 2.3 * unit, h.y + h.height / 2, { steps: 6 });
	expect((await c.boundingBox())!.width).toBeCloseTo(start.width + 2.3 * unit, 0);
	expect((await page.locator('.grid .ghost').boundingBox())!.width).toBeCloseTo(8 * unit, 0);
	await page.mouse.up();
	await settled(page);
	expect((await c.boundingBox())!.width).toBeCloseTo(8 * unit, 0);

	// Move by 3.3 half-cells: the module is 3.3 along right now, the outline 3.
	const m = (await c.boundingBox())!;
	await page.mouse.move(m.x + m.width / 2, m.y + m.height / 3);
	await page.mouse.down();
	await page.mouse.move(m.x + m.width / 2 + 3.3 * unit, m.y + m.height / 3, { steps: 6 });
	expect((await c.boundingBox())!.x - m.x).toBeCloseTo(3.3 * unit, 0);
	expect((await page.locator('.grid .ghost').boundingBox())!.x - grid.x).toBeCloseTo(13 * unit, 0);
	await page.mouse.up();
	await settled(page);
	expect((await c.boundingBox())!.x - grid.x).toBeCloseTo(13 * unit, 0);
});

test('changes are saved: a moved module is still there after a reload', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	const a = (await page.locator('[data-module="a"]').boundingBox())!;
	await page.mouse.move(a.x + a.width / 2, a.y + a.height / 3);
	await page.mouse.down();
	await page.mouse.move(a.x + a.width / 2 + 20 * unit, a.y + a.height / 3 + 10 * unit, { steps: 8 });
	await page.mouse.up();
	await settled(page);
	await page.waitForTimeout(600); // saved 300 ms after the change
	await page.reload();
	await page.locator('.module').first().waitFor();
	const b = (await page.locator('[data-module="a"]').boundingBox())!;
	expect(b.x - grid.x).toBeCloseTo(20 * unit, 0);
	expect(b.y - grid.y).toBeCloseTo(12 * unit, 0);
});

test.describe('folder zoom', () => {
	test.use({ reducedMotion: 'no-preference' });
	test('a folder grows out of its tile, and shrinks back into it when closed', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		// The zoom at a tenth of its speed (2.6 s), so a busy page's late frames cannot skip past what is measured.
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Animation.enable');
		await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.1 });
		const tile = (await page.locator('[data-module="b"]').boundingBox())!;
		await page.locator('[data-module="b"]').click();
		const dialog = page.getByRole('dialog');
		const early = await dialog.evaluate((d) => d.getBoundingClientRect());
		expect(early.width).toBeLessThan(600); // still small: growing out of the tile
		await dialog.evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished))); // grown
		const full = (await dialog.boundingBox())!;
		expect(full.width).toBeCloseTo(1024, -1); // 80% of 1280
		await page.keyboard.press('Escape');
		// Shrinking: wait for a frame where it is smaller but still open (the zoom starts on the next frame).
		const handle = await dialog.elementHandle();
		const closing = await (await page.waitForFunction(([d, w]) => {
			const r = d!.getBoundingClientRect();
			return d!.open && r.width > 0 && r.width < w - 1 && r.toJSON();
		}, [handle, full.width] as const)).jsonValue();
		expect(closing.width).toBeLessThan(full.width); // shrinking
		await expect(dialog).toBeHidden();
		// It shrinks toward the tile: its centre moved toward the tile's centre.
		expect(Math.abs(closing.x + closing.width / 2 - (tile.x + tile.width / 2))).toBeLessThan(Math.abs(full.x + full.width / 2 - (tile.x + tile.width / 2)));
	});
});

test.describe('touch', () => {
	// A finger: press at (x, y) on whatever is there, hold until the module is picked up (`hold`) or not at
	// all, move through `path`, let go. Waiting for `.picked`, not a time: a busy page runs its hold timer late.
	async function finger(page: import('@playwright/test').Page, x: number, y: number, hold: boolean, path: [number, number][]) {
		const ev = (type: string, px: number, py: number, onWindow: boolean) =>
			page.evaluate(
				([type, px, py, onWindow]) => {
					const e = new PointerEvent(type as string, { pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: px as number, clientY: py as number, bubbles: true });
					(onWindow ? window : document.elementFromPoint(px as number, py as number)!).dispatchEvent(e);
				},
				[type, px, py, onWindow] as const
			);
		await ev('pointerdown', x, y, false);
		if (hold) await expect(page.locator('.module.picked')).toHaveCount(1);
		for (const [px, py] of path) await ev('pointermove', px, py, true);
		const [ex, ey] = path.at(-1) ?? [x, y];
		await ev('pointerup', ex, ey, true);
	}

	test('hold, then drag: the module moves', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
		await finger(page, x, y, true, [1, 2, 3, 4, 5, 6].map((i) => [x, y + (i * 4 * unit) / 6]));
		await settled(page);
		expect((await page.locator('[data-module="c"]').boundingBox())!.y - grid.y).toBeCloseTo(7 * unit, 1);
		await expect(page.getByRole('region', { name: 'Module menu' })).toBeHidden();
	});

	test('a quick swipe does not move the module (the page scrolls instead)', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
		await finger(page, x, y, false, [1, 2, 3, 4, 5, 6].map((i) => [x, y + i * 15]));
		await settled(page);
		expect((await page.locator('[data-module="c"]').boundingBox())!.y).toBeCloseTo(c.y, 0);
	});

	test('hold and let go without moving opens the module menu', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		await finger(page, c.x + c.width / 2, c.y + c.height / 2, true, []);
		await expect(page.getByRole('region', { name: 'Module menu' })).toBeVisible();
	});

	test('hold an empty area, then draw: New module in that rectangle; a quick swipe draws nothing', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		const [x, y] = [grid.x + 30.5 * unit, grid.y + 20.5 * unit];
		const ev = (type: string, px: number, py: number) => page.evaluate(([type, px, py]) => (type === 'pointerdown' ? document.elementFromPoint(px as number, py as number)! : window).dispatchEvent(new PointerEvent(type as string, { pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: px as number, clientY: py as number, bubbles: true })), [type, px, py] as const);
		await ev('pointerdown', x, y);
		for (const i of [1, 2, 3]) await ev('pointermove', x, y + i * 10); // moved before the hold: a swipe
		await ev('pointerup', x, y + 30);
		await page.waitForTimeout(400);
		await expect(page.locator('.ghost.paint')).toHaveCount(0);
		await ev('pointerdown', x, y);
		await expect(page.locator('.ghost.paint')).toHaveCount(1);
		for (const i of [1, 2, 3, 4]) await ev('pointermove', x + i * unit, y + i * unit);
		await ev('pointerup', x + 4 * unit, y + 4 * unit);
		await page.locator('.ghost.paint').getByRole('button', { name: 'New module' }).click();
		await expect(page.getByRole('dialog', { name: 'New module' })).toBeVisible();
	});

	test('Resize in the module menu (touch only): a big handle that the finger drags at once', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const grid = (await page.locator('.grid').boundingBox())!;
		const unit = grid.width / 48;
		const tile = page.locator('[data-module="c"]');
		await tile.click({ button: 'right' }); // a mouse has the resize dot: no Resize
		await expect(page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Resize' })).toHaveCount(0);
		await page.keyboard.press('Escape');
		const c = (await tile.boundingBox())!;
		await finger(page, c.x + c.width / 2, c.y + c.height / 2, true, []);
		await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Resize' }).click();
		await expect(page.locator('.module.sizing')).toHaveCount(1);
		const h = (await tile.locator('.resize').boundingBox())!;
		expect(h.width).toBeGreaterThanOrEqual(44); // big enough for a finger
		const [hx, hy] = [h.x + h.width / 2, h.y + h.height / 2];
		const ev = (type: string, px: number, py: number) => page.evaluate(([type, px, py]) => (type === 'pointerdown' ? document.elementFromPoint(px as number, py as number)! : window).dispatchEvent(new PointerEvent(type as string, { pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: px as number, clientY: py as number, bubbles: true })), [type, px, py] as const);
		await ev('pointerdown', hx, hy);
		for (const i of [1, 2, 3, 4]) await ev('pointermove', hx + i * unit, hy + i * unit);
		await ev('pointerup', hx + 4 * unit, hy + 4 * unit);
		await settled(page);
		expect((await tile.boundingBox())!.width).toBeCloseTo(c.width + 4 * unit, 0);
		await expect(page.getByRole('region', { name: 'Module menu' })).toBeHidden(); // a resize is not a menu press
		await page.mouse.click(grid.x + 40 * unit, grid.y + 30 * unit); // a press anywhere else: done
		await expect(page.locator('.module.sizing')).toHaveCount(0);
	});
});

test('"Ungroup" in the module menu', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	const a = (await page.locator('[data-module="a"]').boundingBox())!;
	await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
	await page.mouse.down();
	await page.mouse.move(grid.x + 15.8 * unit, grid.y + 4 * unit, { steps: 8 }); // onto the right of 'c'
	await page.waitForTimeout(750);
	await page.mouse.up();
	await settled(page);
	await page.locator('[data-module="a"]').click({ button: 'right' });
	await page.getByRole('button', { name: 'Ungroup' }).click();
	await expect(page.locator('[data-module="a"]')).not.toHaveAttribute('data-group', /./);
});

test('keyboard: arrows move a focused module, Shift + arrows resize it, the menu key opens its menu', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const grid = (await page.locator('.grid').boundingBox())!;
	const unit = grid.width / 48;
	const c = page.locator('[data-module="c"]'); // x 10, y 3, 6 x 2
	await c.focus();
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowRight');
	await settled(page);
	let b = (await c.boundingBox())!;
	expect(b.y - grid.y).toBeCloseTo(5 * unit, 1);
	expect(b.x - grid.x).toBeCloseTo(11 * unit, 1);
	await page.keyboard.press('Shift+ArrowRight');
	await page.keyboard.press('Shift+ArrowDown');
	await settled(page);
	b = (await c.boundingBox())!;
	expect(b.width).toBeCloseTo(7 * unit, 1);
	expect(b.height).toBeCloseTo(3 * unit, 1);
	// Left: it stops against folder 'b' (x 2-6, down to y 6), which it now overlaps in height.
	for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowLeft');
	await settled(page);
	expect((await c.boundingBox())!.x - grid.x).toBeCloseTo(6 * unit, 1);
	await page.keyboard.press('Shift+F10');
	await expect(page.getByRole('region', { name: 'Module menu' })).toBeVisible();
});

test("a bookmark can be dragged by its icon picture (the browser's own picture drag stays off)", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const c = page.locator('[data-module="c"]'); // a bookmark, 6 x 2 half-cells
	// Tests never fetch icons, so put a picture where a real one goes.
	await c.locator('.icon').evaluate((el) => {
		el.textContent = '';
		const img = document.createElement('img');
		img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');
		el.append(img);
	});
	const icon = (await c.locator('.icon img').boundingBox())!;
	const start = (await c.boundingBox())!;
	const unit = (await page.locator('.grid').boundingBox())!.width / 48;
	await page.mouse.move(icon.x + icon.width / 2, icon.y + icon.height / 2);
	await page.mouse.down();
	await page.mouse.move(icon.x + icon.width / 2, icon.y + icon.height / 2 + 4 * unit, { steps: 8 });
	await page.mouse.up();
	await settled(page);
	expect((await c.boundingBox())!.y).toBeCloseTo(start.y + 4 * unit, -1);
});

test('Hover: Zoom grows the tile under the pointer by 2 px on each side', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	await page.evaluate(async () => {
		const d = await (await fetch('/api/dashboard')).json();
		d.settings.look.hover = 'zoom';
		await fetch('/api/dashboard', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
	});
	await page.reload();
	const c = page.locator('[data-module="c"]');
	const shape = page.locator('path[data-shape="c"]');
	const before = (await shape.boundingBox())!;
	await c.hover();
	await expect.poll(async () => (await shape.boundingBox())!.width - before.width).toBeCloseTo(4, 0);
	await expect(shape).not.toHaveClass(/ringed/);
});

test.describe('growing out of a small spot', () => {
	const look = { header: false, background: 'surface', locked: false, hidePhone: false };
	const mk = (id: string, template: string, values: Record<string, unknown>) => ({ id, type: 'module', look, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template, values }, edited: false } });
	async function setUp(page: import('@playwright/test').Page, request: import('@playwright/test').APIRequestContext) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const d = await (await request.get('/api/dashboard')).json();
		d.modules.push(mk('ms', 'search', { engine: 'brave' }), mk('pnote', 'note', { text: 'Ideas\nmore', size: 'medium', align: 'left' }));
		d.layouts.lg.push({ moduleId: 'ms', x: 20, y: 12, w: 2, h: 2 }, { moduleId: 'pnote', x: 24, y: 12, w: 6, h: 2 }); // a low Note: its first line
		await request.put('/api/dashboard', { data: d });
		await page.reload();
	}

	test('a small Search is a magnifier; a field grows out of it, and closes with Esc', async ({ page, request }) => {
		await setUp(page, request);
		await page.locator('[data-module="ms"]').getByRole('button', { name: 'Search' }).click();
		const grown = page.locator('.grow');
		await expect(grown).toBeVisible();
		await grown.getByRole('searchbox', { name: 'Search' }).fill('svel');
		await expect(page.getByRole('listbox', { name: 'Search results' }).getByRole('option').first()).toContainText('Svelte');
		await page.keyboard.press('Escape');
		await expect(grown).toHaveCount(0);
	});

	test('a small Note shows its first line; the note grows out of it to write in, and keeps what was written', async ({ page, request }) => {
		await setUp(page, request);
		const line = page.locator('[data-module="pnote"]').getByRole('button', { name: 'Ideas' });
		await line.click();
		const note = page.locator('.grow').getByRole('textbox', { name: 'Note' });
		await expect(note).toHaveValue('Ideas\nmore');
		await note.press('End');
		await note.pressSequentially('\nbread');
		await page.keyboard.press('Escape');
		await expect(page.locator('.grow')).toHaveCount(0);
		await page.waitForTimeout(500);
		const saved = await (await request.get('/api/dashboard')).json();
		expect(saved.modules.find((m: { id: string }) => m.id === 'pnote').config.simple.values.text).toBe('Ideas\nmore\nbread');
	});

	test('a small Search in a group grows out as a row of the group, drawn with it (one system, 2026-10-17)', async ({ page, request }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await open(page);
		const d = await (await request.get('/api/dashboard')).json();
		d.modules.push(mk('g1', 'bookmark', { url: 'https://svelte.dev' }), mk('gs', 'search', { engine: 'brave' }), mk('g2', 'bookmark', { url: 'https://example.com' }));
		d.layouts.lg.push({ moduleId: 'g1', x: 2, y: 14, w: 4, h: 4 }, { moduleId: 'gs', x: 6, y: 14, w: 4, h: 4 }, { moduleId: 'g2', x: 10, y: 14, w: 4, h: 4 });
		d.groups.push({ id: 'gg', memberIds: ['g1', 'gs', 'g2'] });
		await request.put('/api/dashboard', { data: d });
		await page.reload();
		await page.locator('[data-module="gs"]').getByRole('button', { name: 'Search' }).click();
		await expect(page.locator('.grow')).toBeVisible();
		// The grid draws it as one more tile of the group, in the group's layer: 4 cells wide, the tile's height, to the right.
		const part = page.locator('[data-shape="gs~grown"]');
		expect(await part.evaluate((p) => p.parentElement === document.querySelector('[data-shape="g1"]')!.parentElement)).toBe(true);
		const [own, row] = [(await page.locator('[data-module="gs"]').boundingBox())!, (await part.boundingBox())!];
		await expect.poll(async () => (await part.boundingBox())!.width).toBeGreaterThan(own.width * 1.9);
		expect(Math.abs(row.x - own.x)).toBeLessThan(8);
		await expect(page.locator('[data-module="g2"]')).toHaveClass(/covered/); // its content steps aside; its shape stays
		await page.keyboard.press('Escape');
		await expect(part).toHaveCount(0);
	});

	test.describe('with motion', () => {
		test.use({ reducedMotion: 'no-preference' });
		test('the grown part is revealed, the field fades in, and it all pulls back', async ({ page, request }) => {
			await setUp(page, request);
			await page.locator('[data-module="ms"]').getByRole('button', { name: 'Search' }).click();
			const grown = page.locator('.grow');
			await expect(grown).toBeVisible();
			expect(await page.locator('.shapes clipPath rect').first().evaluate((r) => r.getAnimations().length)).toBeGreaterThan(0); // the grid's part is being revealed
			await expect.poll(() => grown.locator('.content').evaluate((c) => getComputedStyle(c).opacity)).toBe('1');
			await page.keyboard.press('Escape');
			await expect(grown).toHaveCount(0);
		});
	});
});

test('a folder set to Flow packs itself; a bookmark dragged between two others takes its place there', async ({ page, request }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	const d = await (await request.get('/api/dashboard')).json();
	const look = { header: false, background: 'surface', locked: false, hidePhone: false };
	const mk = (id: string, template: string, values: Record<string, unknown>) => ({ id, type: 'module', look, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template, values }, edited: false } });
	const bm = (id: string) => mk(id, 'bookmark', { url: `https://${id}.example.com`, title: id });
	d.modules.push({
		id: 'fl', type: 'folder', look: { ...look, header: true },
		config: {
			title: 'Flowing', groups: [],
			modules: [mk('t1', 'header', { text: 'One' }), bm('b1'), bm('b2'), bm('b3'), mk('t2', 'header', { text: 'Two' }), bm('b4')],
			// Scattered on purpose: Flow tidies them.
			layouts: { lg: [{ moduleId: 't1', x: 0, y: 0, w: 32, h: 2 }, { moduleId: 'b1', x: 8, y: 6, w: 4, h: 4 }, { moduleId: 'b2', x: 20, y: 6, w: 4, h: 4 }, { moduleId: 'b3', x: 0, y: 14, w: 4, h: 4 }, { moduleId: 't2', x: 0, y: 30, w: 32, h: 2 }, { moduleId: 'b4', x: 12, y: 40, w: 4, h: 4 }], md: [], sm: [] }
		}
	});
	d.layouts.lg.push({ moduleId: 'fl', x: 30, y: 12, w: 4, h: 4 });
	await request.put('/api/dashboard', { data: d });
	await open(page);
	// Flow is picked in the folder's Edit (Arrange).
	await page.locator('[data-module="fl"]').click({ button: 'right', position: { x: 4, y: 4 } });
	await page.getByRole('region', { name: 'Module menu' }).getByRole('button', { name: 'Edit' }).click();
	const edit = page.getByRole('dialog', { name: 'Folder' });
	await edit.getByRole('group', { name: 'Arrange' }).getByRole('button', { name: 'Flow' }).click();
	await edit.getByRole('button', { name: 'Save' }).click();
	await expect(edit).toBeHidden();
	await page.locator('[data-module="fl"]').click();
	const folder = page.getByRole('dialog', { name: 'Flowing' });
	const grid = (await folder.locator('.grid').boundingBox())!;
	const unit = grid.width / 32;
	const spot = async (id: string) => {
		const b = (await folder.locator(`[data-module="${id}"]`).boundingBox())!;
		return [Math.round((b.x - grid.x) / unit), Math.round((b.y - grid.y) / unit)];
	};
	await expect.poll(() => spot('b2')).toEqual([4, 2]); // packed in a row under the first heading
	expect(await spot('b3')).toEqual([8, 2]);
	expect(await spot('t2')).toEqual([0, 7]); // next heading: below the row, a little space above
	expect(await spot('b4')).toEqual([0, 9]);
	// Drag b3 between b1 and b2: b2 moves along to make room.
	const b3 = (await folder.locator('[data-module="b3"]').boundingBox())!;
	await page.mouse.move(b3.x + b3.width / 2, b3.y + b3.height / 2);
	await page.mouse.down();
	await page.mouse.move(grid.x + 4.5 * unit, grid.y + 4 * unit, { steps: 10 });
	await expect.poll(() => spot('b2')).toEqual([8, 2]); // made room while dragging
	await page.mouse.up();
	await expect(folder.locator('.module.moving')).toHaveCount(0);
	expect(await spot('b3')).toEqual([4, 2]);
	expect(await spot('b2')).toEqual([8, 2]);
	await page.waitForTimeout(600); // saved
	const saved = (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === 'fl').config;
	expect(saved.arrange).toBe('flow');
	expect(saved.layouts.lg.find((p: { moduleId: string }) => p.moduleId === 'b3')).toMatchObject({ x: 4, y: 2 });
	// Still alive after the drag (stored order is no longer the reading order): a second drag works too.
	const b1 = (await folder.locator('[data-module="b1"]').boundingBox())!;
	await page.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2);
	await page.mouse.down();
	await page.mouse.move(grid.x + 11 * unit, grid.y + 4 * unit, { steps: 10 }); // after b2
	await page.mouse.up();
	await expect(folder.locator('.module.moving')).toHaveCount(0);
	expect([await spot('b3'), await spot('b2'), await spot('b1')]).toEqual([[0, 2], [4, 2], [8, 2]]);
	expect(errors).toEqual([]);
});

test('a Note as a Checklist ticks and clears; a note with a link shows it, and a click elsewhere writes', async ({ page, request }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	const d = await (await request.get('/api/dashboard')).json();
	const look = { header: false, background: 'surface', locked: false, hidePhone: false };
	const note = (id: string, values: Record<string, unknown>) => ({ id, type: 'module', look, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template: 'note', values: { size: 'medium', align: 'left', ...values } }, edited: false } });
	d.modules.push(note('nc', { text: 'milk\n[x] bread', showAs: 'checklist' }), note('nl', { text: 'read https://example.com now' }));
	d.layouts.lg.push({ moduleId: 'nc', x: 20, y: 12, w: 8, h: 8 }, { moduleId: 'nl', x: 30, y: 12, w: 8, h: 8 });
	await request.put('/api/dashboard', { data: d });
	await open(page);
	const saved = async (id: string) => (await (await request.get('/api/dashboard')).json()).modules.find((m: { id: string }) => m.id === id).config.simple.values.text;
	const list = page.locator('[data-module="nc"]');
	await expect(list.getByRole('checkbox')).toHaveCount(2);
	await list.getByRole('checkbox').first().check();
	await expect.poll(() => saved('nc')).toBe('[x] milk\n[x] bread');
	await list.getByRole('button', { name: 'Clear ticked' }).click();
	await expect.poll(() => saved('nc')).toBe('');
	// The link is a link; a click on the words opens the note for writing.
	const linked = page.locator('[data-module="nl"]');
	await expect(linked.getByRole('link', { name: 'https://example.com' })).toHaveAttribute('href', 'https://example.com');
	await linked.getByText('read').click();
	await expect(linked.getByRole('textbox', { name: 'Note' })).toBeFocused();
});

test('a Clock in another time zone with its date, and an analogue one', async ({ page, request }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.clock.setFixedTime(new Date('2026-10-01T10:05:09Z')); // a Thursday
	const d = await (await request.get('/api/dashboard')).json();
	const look = { header: false, background: 'surface', locked: false, hidePhone: false };
	const clock = (id: string, values: Record<string, unknown>) => ({ id, type: 'module', look, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template: 'clock', values }, edited: false } });
	d.modules.push(clock('cd', { tz: 'America/New_York', date: true, dateFormat: 'short', h24: true }), clock('ca', { showAs: 'analogue', seconds: true, date: false }));
	d.layouts.lg.push({ moduleId: 'cd', x: 20, y: 12, w: 12, h: 6 }, { moduleId: 'ca', x: 34, y: 12, w: 6, h: 6 });
	await request.put('/api/dashboard', { data: d });
	await open(page);
	const digital = page.locator('[data-module="cd"]');
	await expect(digital.locator('.time')).toHaveText('06:05');
	await expect(digital.locator('.under')).toHaveText(/Thu 1 Oct · New York/i);
	// The line fits the tile: nothing cut off.
	expect(await digital.locator('.under').evaluate((u) => u.scrollWidth <= u.clientWidth + 1)).toBe(true);
	const analogue = page.locator('[data-module="ca"]');
	await expect(analogue.getByRole('img')).toBeVisible(); // a face, not digits
	await expect(analogue.locator('.time')).toHaveCount(0);
	await expect(analogue.locator('svg line')).toHaveCount(12 + 3); // 12 marks, hour, minute and seconds hands
});

test('a Text fills in {name} from Settings and the new live words, wraps, and can be in capitals', async ({ page, request }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.clock.setFixedTime(new Date(2026, 9, 1, 9, 30)); // a Thursday morning, week 40
	const d = await (await request.get('/api/dashboard')).json();
	d.settings.look.yourName = 'Alex';
	d.modules.push({ id: 'tx', type: 'module', look: { header: false, background: 'surface', locked: false, hidePhone: false }, config: { name: '{greeting}, {name}! {day}, week {week}, {year}', code: { html: '', css: '', js: '' }, simple: { template: 'header', values: { text: '{greeting}, {name}! {day}, week {week}, {year}', showName: true, sizeMode: 'fixed', textSize: 20, wrap: true, case: 'upper', valign: 'top' } }, edited: false } });
	d.layouts.lg.push({ moduleId: 'tx', x: 20, y: 10, w: 8, h: 8 });
	await request.put('/api/dashboard', { data: d });
	await open(page);
	const text = page.locator('[data-module="tx"] .header');
	await expect(text).toHaveText('Good morning, Alex! Thursday, week 40, 2026'); // as typed; capitals are only how it looks
	expect(await text.evaluate((e) => getComputedStyle(e).textTransform)).toBe('uppercase');
	expect(await text.evaluate((e) => e.getBoundingClientRect().height > 40 && getComputedStyle(e).whiteSpace === 'pre-wrap')).toBe(true); // more than one line
});

test('Search: / jumps into it; what it searches and your own engine follow its settings', async ({ page, request, context }) => {
	await context.route('http://searx.test/**', (r) => r.fulfill({ body: 'ok' }));
	await page.setViewportSize({ width: 1280, height: 900 });
	const d = await (await request.get('/api/dashboard')).json();
	d.modules.push({ id: 'sx', type: 'module', look: { header: false, background: 'surface', locked: false, hidePhone: false }, config: { name: '', code: { html: '', css: '', js: '' }, simple: { template: 'search', values: { shortcut: true, findBookmarks: true, findModules: false, findWeb: true, count: 1, engine: 'own', ownUrl: 'http://searx.test/search?q=%s', openIn: 'new', placeholder: 'Find it', shape: 'square', textSize: 16 } }, edited: false } });
	d.layouts.lg.push({ moduleId: 'sx', x: 20, y: 10, w: 12, h: 2 });
	await request.put('/api/dashboard', { data: d });
	await open(page);
	const field = page.locator('[data-module="sx"]').getByRole('searchbox', { name: 'Search' });
	await expect(field).toHaveAttribute('placeholder', 'Find it');
	await page.keyboard.press('/');
	await expect(field).toBeFocused();
	await page.keyboard.type('s'); // matches several bookmarks and the header
	const results = page.getByRole('listbox', { name: 'Search results' });
	await expect(results.getByRole('option')).toHaveCount(2); // one bookmark (How many: 1), no modules, the web
	await expect(results.getByRole('option').last()).toContainText('Search searx.test for “s”');
	const [popup] = await Promise.all([page.waitForEvent('popup'), results.getByRole('option').last().click()]);
	expect(popup.url()).toBe('http://searx.test/search?q=s');
});

test('a Note dropped on board leaves the dashboard and lands on its Landing board, first in board', async ({ page, request }) => {
	const mod = (id: string, template: string, values = {}) => ({ id, type: 'module', look: { header: template === 'note' }, config: { name: '', edited: false, simple: { template, values } } });
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [mod('n', 'note', { text: 'Call mother' }), mod('bd', 'board', { boards: JSON.stringify([{ name: 'Ideas', pieces: [], marks: [] }]) })];
	d.layouts.lg = [{ moduleId: 'n', x: 0, y: 0, w: 6, h: 6 }, { moduleId: 'bd', x: 12, y: 0, w: 6, h: 6 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const n = (await page.locator('[data-module="n"]').boundingBox())!;
	await page.mouse.move(n.x + n.width / 2, n.y + 6); // its name band: a Note is dragged by it
	await page.mouse.down();
	const bd = (await page.locator('[data-module="bd"]').boundingBox())!;
	await page.mouse.move(bd.x + bd.width / 2, bd.y + 6, { steps: 8 }); // the Note right over board
	await page.waitForTimeout(450);
	await expect(page.locator('[data-preview="folder"]')).toBeVisible();
	await page.mouse.up();
	await settled(page);
	await expect(page.locator('[data-module="n"]')).toHaveCount(0);
	await expect(page.locator('[data-module="bd"]')).toHaveCount(1); // board itself stays as it was, no folder made

	await page.locator('[data-module="bd"]').getByRole('button', { name: 'board' }).click();
	const win = page.getByRole('dialog', { name: 'board' });
	await expect(win.getByRole('tab')).toHaveText(['Landing', 'Ideas']);
	await expect(win.getByRole('tab', { name: 'Landing' })).toHaveAttribute('aria-selected', 'true');
	await expect(win).toContainText('Call mother');
	await expect(win.getByRole('button', { name: 'Delete board Landing' })).toHaveCount(0); // never deleted
});

test('dragging near the bottom of the window scrolls the page, the module staying under the pointer', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 600 });
	await open(page);
	const a = (await page.locator('[data-module="a"]').boundingBox())!;
	await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
	await page.mouse.down();
	await page.mouse.move(a.x + a.width / 2, 590, { steps: 10 }); // into the bottom edge
	await expect.poll(() => page.evaluate(() => scrollY), { timeout: 4000 }).toBeGreaterThan(300);
	const held = (await page.locator('[data-module="a"]').boundingBox())!;
	expect(Math.abs(held.y + held.height / 2 - 590)).toBeLessThan(a.height); // still under the pointer
	await page.mouse.move(a.x + a.width / 2, 300, { steps: 4 }); // out of the edge: it stops
	const stopped = await page.evaluate(() => scrollY);
	await page.waitForTimeout(300);
	expect(await page.evaluate(() => scrollY)).toBe(stopped);
	await page.mouse.up();
	await settled(page);
	const landed = (await page.locator('[data-module="a"]').boundingBox())!;
	expect(landed.y + (await page.evaluate(() => scrollY))).toBeGreaterThan(a.y + 300); // it went down the page with it
});

test('a Note: a click writes in it, where clicked; pressed and moved, it drags at once from anywhere on it; right-click is its menu', async ({ page, request }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'n', type: 'module', look: { header: false }, config: { name: '', edited: false, simple: { template: 'note', values: { text: 'Plain words' } } } }];
	d.layouts.lg = [{ moduleId: 'n', x: 0, y: 0, w: 8, h: 8 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const note = page.locator('[data-module="n"]');
	const words = note.getByRole('textbox', { name: 'Note' });
	const at = (await note.boundingBox())!;
	const [mx, my] = [at.x + at.width / 2, at.y + at.height / 2];

	// Right-click on its words: gro's menu for it.
	await page.mouse.click(mx, my, { button: 'right' });
	await expect(page.getByRole('region', { name: 'Module menu' })).toBeVisible();
	await page.keyboard.press('Escape');

	// A click: the cursor is in it, nothing moves.
	const first = (await words.boundingBox())!;
	await page.mouse.click(first.x + 3, first.y + 10); // on the first line, at its start
	await expect(words).toBeFocused();
	expect(await words.evaluate((e: HTMLTextAreaElement) => e.selectionStart)).toBeLessThan(3);
	expect((await note.boundingBox())!.x).toBe(at.x);

	// While written in, pressing and moving chooses words; it does not move the note.
	await page.mouse.move(first.x + 3, first.y + 10);
	await page.mouse.down();
	await page.mouse.move(first.x + 60, first.y + 10, { steps: 5 });
	await page.mouse.up();
	await settled(page);
	expect((await note.boundingBox())!.x).toBe(at.x);
	await words.blur();

	// Not being written in: pressed and moved, it follows the pointer at once.
	await page.mouse.move(mx, my);
	await page.mouse.down();
	await page.mouse.move(mx + 300, my + 100, { steps: 8 });
	await page.mouse.up();
	await settled(page);
	const moved = (await note.boundingBox())!;
	expect(moved.x - at.x).toBeGreaterThan(250);
	expect(moved.y - at.y).toBeGreaterThan(60);
	await expect(words).toHaveValue('Plain words');
});

test('board: a piece dragged onto another board\'s tab moves to that board', async ({ page, request }) => {
	const landing = { name: 'Landing', landing: true, marks: [], pieces: [{ id: 'p1', kind: 'postit', x: 0, y: 0, w: 180, h: 180, text: 'Call mother' }] };
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'bd', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'board', values: { boards: JSON.stringify([landing, { name: 'Ideas', pieces: [], marks: [] }]), at: '0' } } } }];
	d.layouts.lg = [{ moduleId: 'bd', x: 0, y: 0, w: 6, h: 6 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	await page.locator('[data-module="bd"]').getByRole('button', { name: 'board' }).click();
	const win = page.getByRole('dialog', { name: 'board' });
	const piece = win.locator('[data-piece="p1"]');
	await expect(piece).toBeVisible();
	const from = (await piece.boundingBox())!;
	const ideas = win.getByRole('tab', { name: 'Ideas' });
	const to = (await ideas.boundingBox())!;
	await page.mouse.move(from.x + 20, from.y + 20);
	await page.mouse.down();
	await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
	await expect(ideas).toHaveAttribute('data-drop', '');
	expect(await ideas.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(await win.getByRole('tab', { name: 'Landing' }).evaluate((e) => getComputedStyle(e).backgroundColor)); // lit up
	await page.mouse.up();
	await expect(win.locator('[data-piece]')).toHaveCount(0); // gone from Landing
	await ideas.click();
	await expect(win.locator('[data-piece="p1"]')).toContainText('Call mother');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(600);
	const boards = JSON.parse((await (await request.get('/api/boards')).json()).boards);
	expect(boards.map((b: { pieces: unknown[] }) => b.pieces.length)).toEqual([0, 1]);
});

test('one board: two board tiles show the same boards, what each kept before made one; the backup file has them', async ({ page, request }) => {
	const bord = (id: string, boards: object[]) => ({ id, type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'board', values: { boards: JSON.stringify(boards) } } } });
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [bord('b1', [{ name: 'Ideas', pieces: [{ id: 'p1', kind: 'note', x: 0, y: 0, w: 240, h: 150, text: 'From the first' }], marks: [] }]), bord('b2', [{ name: 'Ideas', pieces: [], marks: [] }, { name: 'Trip', pieces: [], marks: [] }])];
	d.layouts.lg = [{ moduleId: 'b1', x: 0, y: 0, w: 4, h: 4 }, { moduleId: 'b2', x: 8, y: 0, w: 4, h: 4 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const tabsIn = async (id: string) => {
		await page.locator(`[data-module="${id}"]`).getByRole('button', { name: 'board' }).click();
		const win = page.getByRole('dialog', { name: 'board' });
		const tabs = win.getByRole('tablist', { name: 'Boards' });
		await expect(tabs).toBeVisible();
		const names = await tabs.getByRole('tab').allTextContents();
		return { win, names };
	};
	const first = await tabsIn('b1');
	expect(first.names).toEqual(['Landing', 'Ideas', 'Ideas 2', 'Trip']);
	await first.win.getByRole('tab', { name: 'Ideas', exact: true }).click();
	await expect(first.win.locator('[data-piece="p1"]')).toContainText('From the first');
	await page.keyboard.press('Escape');
	await expect(first.win).toBeHidden();
	const second = await tabsIn('b2'); // the other tile: the same boards
	expect(second.names).toEqual(first.names);
	await second.win.getByRole('tab', { name: 'Ideas', exact: true }).click();
	await expect(second.win.locator('[data-piece="p1"]')).toContainText('From the first');
	await page.keyboard.press('Escape');
	const file = await (await request.get('/api/backup')).json();
	expect(JSON.parse(file.bord).map((b: { name: string }) => b.name)).toEqual(['Landing', 'Ideas', 'Ideas 2', 'Trip']);
});

test('board remembers its tab for each dashboard: Work opens on Work, Home on its own; something sent from Home opens Home on Landing', async ({ page, request }) => {
	const sheets = [{ name: 'Ideas', pieces: [], marks: [] }, { name: 'Work', pieces: [], marks: [] }];
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'bd', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'board', values: { boards: JSON.stringify(sheets) } } } }];
	d.layouts.lg = [{ moduleId: 'bd', x: 0, y: 0, w: 4, h: 4 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	const at = async (dash: string) => Number((await (await request.get(`/api/boards?d=${dash}`)).json()).at);
	expect(await at('home')).toBe(1); // nothing chosen yet: the board after Landing (Ideas)

	// Work's board was last on the Work tab (index 2); Home's stays its own.
	expect((await request.put('/api/boards', { data: { at: 2, dash: 'work' } })).ok()).toBe(true);
	expect(await at('work')).toBe(2);
	expect(await at('home')).toBe(1);

	// On Home, open board, go to Work and back to Ideas: Home remembers Ideas.
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	await page.locator('[data-module="bd"]').getByRole('button', { name: 'board' }).click();
	const win = page.getByRole('dialog', { name: 'board' });
	await expect(win.getByRole('tab', { name: 'Ideas' })).toHaveAttribute('aria-selected', 'true');
	await win.getByRole('tab', { name: 'Work' }).click();
	await page.keyboard.press('Escape');
	await expect(win).toBeHidden();
	await expect.poll(() => at('home')).toBe(2);
	expect(await at('work')).toBe(2);
	await page.locator('[data-module="bd"]').getByRole('button', { name: 'board' }).click();
	await expect(win.getByRole('tab', { name: 'Work' })).toHaveAttribute('aria-selected', 'true'); // as left
	await page.keyboard.press('Escape');

	// Something sent to board from Home: Home opens on Landing next, Work keeps its tab.
	expect((await request.post('/api/boards', { data: { pieces: [{ id: 'p', kind: 'postit', w: 180, h: 180, text: 'Hi' }], dash: 'home' } })).ok()).toBe(true);
	expect(await at('home')).toBe(0);
	expect(await at('work')).toBe(2);
});

test('Jellyfin: what plays now (who, where, how far, paused) and the latest added as posters, each opening in Jellyfin', async ({ page, request }) => {
	await page.route('**/api/jellyfin?*', (route) => {
		const q = new URL(route.request().url()).searchParams;
		if (q.has('img')) return route.fulfill({ status: 404, body: '' });
		return route.fulfill({
			json: {
				server: 'SERVER', serverId: 'srv', base: 'http://box:8096',
				playing: [{ id: 'ep1', title: 'Severance', detail: 'S01E01 · Pilot', user: 'Alex', device: 'Living room TV', progress: 0.25, paused: true, image: 'sev' }],
				latest: [{ id: 'm1', title: 'Past Lives', detail: '2023', image: 'm1' }, { id: 's1', title: 'The Bear', detail: '3 new episodes', image: 's1' }]
			}
		});
	});
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'jf', type: 'module', look: { header: true }, config: { name: '', edited: false, simple: { template: 'jellyfin', values: { connection: 'c1' } } } }];
	d.layouts.lg = [{ moduleId: 'jf', x: 0, y: 0, w: 12, h: 12 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const tile = page.locator('[data-module="jf"]');
	const playing = tile.getByRole('list', { name: 'Now playing' });
	await expect(playing).toContainText('Severance');
	await expect(playing).toContainText('S01E01 · Pilot');
	await expect(playing).toContainText('Alex · Living room TV');
	await expect(playing.getByLabel('25% watched')).toBeVisible();
	const latest = tile.getByRole('list', { name: 'Latest added' });
	await expect(latest.locator('b')).toHaveText(['Past Lives', 'The Bear']);
	await expect(latest.getByRole('link').first()).toHaveAttribute('href', 'http://box:8096/web/#/details?id=m1&serverId=srv');
	await expect(tile.locator('.poster img')).toHaveCount(0); // posters that do not come leave the shade, not a broken picture
});

test('Calendar: Sonarr episodes and Radarr films on their days, from their connections', async ({ page, request }) => {
	const at = (days: number, hour = 20) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };
	const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	const asked: string[] = [];
	await page.route('**/api/arr?*', (route) => {
		const c = new URL(route.request().url()).searchParams.get('c')!;
		asked.push(c);
		if (c === 'son') return route.fulfill({ json: [{ title: 'Severance S02E05', start: at(1).toISOString(), end: at(1, 21).toISOString(), allDay: false, notes: 'Woe’s Hollow', place: 'Sonarr', link: 'http://box:8989/series/severance' }] });
		return route.fulfill({ json: [{ title: 'Dune: Part Three (in cinemas)', start: day(at(2)), end: day(at(3)), allDay: true, place: 'Radarr' }] });
	});
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'cal', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'calendar', values: { sonarr: 'son', radarr: 'rad', showUpcoming: true } } } }];
	d.layouts.lg = [{ moduleId: 'cal', x: 0, y: 0, w: 16, h: 8 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const tile = page.locator('[data-module="cal"]');
	await expect(tile).toContainText('Severance S02E05');
	await expect(tile).toContainText('Dune: Part Three (in cinemas)');
	expect(asked.sort()).toEqual(['rad', 'son']);
});

test('Immich: photos from an album one at a time, the next after Change every, when and where in a corner, opening in Immich', async ({ page, request }) => {
	const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
	const asked: string[] = [];
	await page.route('**/api/immich?*', (route) => {
		const q = new URL(route.request().url()).searchParams;
		if (q.has('img')) return route.fulfill({ contentType: 'image/png', body: png });
		asked.push(q.get('album') ?? '');
		return route.fulfill({ json: { base: 'http://box:2283', album: 'Summer', photos: [{ id: 'aaaaaaaa-1', taken: '2026-07-01T12:00:00Z', place: 'Göteborg, Sweden' }, { id: 'bbbbbbbb-2', taken: '2026-07-02T12:00:00Z', place: '' }] } });
	});
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'im', type: 'module', look: {}, config: { name: '', edited: false, simple: { template: 'immich', values: { connection: 'c1', album: 'Summer', every: 5 } } } }];
	d.layouts.lg = [{ moduleId: 'im', x: 0, y: 0, w: 8, h: 8 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const tile = page.locator('[data-module="im"]');
	const photo = tile.locator('img.photo');
	await expect(photo).toHaveCount(1);
	const first = await photo.getAttribute('src');
	expect(first).toMatch(/img=(aaaaaaaa-1|bbbbbbbb-2)/);
	await expect(tile.getByRole('link', { name: 'Open the photo in Immich' })).toHaveAttribute('href', /^http:\/\/box:2283\/photos\/(aaaaaaaa-1|bbbbbbbb-2)$/);
	await expect.poll(() => photo.getAttribute('src'), { timeout: 9000 }).not.toBe(first); // the next one, after 5 seconds
	await expect(tile.locator('.when')).toHaveText(/July 2026/);
	expect(asked).toEqual(['Summer']);
});

test('Downloads: speeds, each one with how far and time left, unfinished only; pause one and Pause all', async ({ page, request }) => {
	const sent: unknown[] = [];
	await page.route('**/api/downloads*', (route) => {
		if (route.request().method() === 'POST') return sent.push(route.request().postDataJSON()), route.fulfill({ json: { ok: true } });
		return route.fulfill({
			json: {
				app: 'qBittorrent', down: 2_000_000, up: 50_000, paused: false,
				items: [
					{ id: 'b', name: 'Big film', progress: 0.42, down: 2_000_000, up: 0, eta: 754, state: 'downloading', size: 4e9 },
					{ id: 'c', name: 'Later', progress: 0.1, down: 0, up: 0, eta: null, state: 'paused', size: 1 },
					{ id: 'a', name: 'Done thing', progress: 1, down: 0, up: 50_000, eta: null, state: 'seeding', size: 10 }
				]
			}
		});
	});
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'dl', type: 'module', look: { header: true }, config: { name: '', edited: false, simple: { template: 'downloads', values: { connection: 'c1' } } } }];
	d.layouts.lg = [{ moduleId: 'dl', x: 0, y: 0, w: 10, h: 10 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const tile = page.locator('[data-module="dl"]');
	await expect(tile.getByLabel('Total speed')).toHaveText('↓ 2 MB/s↑ 50 KB/s');
	const list = tile.getByRole('list', { name: 'Downloads' });
	await expect(list.locator('b')).toHaveText(['Big film', 'Later']); // seeding is finished: left out
	await expect(list.locator('small')).toHaveText(['42% · 2 MB/s · 13 min left', '10% · Paused']);
	await tile.getByRole('button', { name: 'Resume Later' }).click();
	await tile.getByRole('button', { name: 'Pause Big film' }).click();
	await tile.getByRole('button', { name: 'Pause all' }).click();
	await expect.poll(() => sent).toEqual([{ c: 'c1', action: 'resume', id: 'c' }, { c: 'c1', action: 'pause', id: 'b' }, { c: 'c1', action: 'pause' }]);
});

test('ultrawide: off, a wide screen keeps the desktop layout; on, 32 columns from 2400 px, the desktop layout as it is with room on the right; a move there stays there', async ({ page, request }) => {
	await page.setViewportSize({ width: 2560, height: 1200 });
	await open(page);
	const wide = async () => {
		const grid = (await page.locator('.grid').first().boundingBox())!;
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		return (c.x - grid.x) / grid.width;
	};
	const stretched = await wide();
	await page.setViewportSize({ width: 1280, height: 900 });
	await settled(page);
	await expect.poll(wide).toBeCloseTo(stretched, 2); // the same place, filling the width
	const d = await (await request.get('/api/dashboard')).json();
	d.settings.look = { ...d.settings.look, ultrawide: true };
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await open(page);
	const at = async () => {
		const grid = (await page.locator('.grid').first().boundingBox())!;
		const c = (await page.locator('[data-module="c"]').boundingBox())!;
		return { unit: grid.width, x: (c.x - grid.x) / grid.width, w: c.width / grid.width };
	};
	const desk = await at();
	await page.setViewportSize({ width: 2560, height: 1200 });
	await settled(page);
	await expect.poll(async () => (await at()).x * 64).toBeCloseTo(desk.x * 48, 1); // same half-cell, out of more
	expect((await at()).w * 64).toBeCloseTo(desk.w * 48, 1);
	const c = page.locator('[data-module="c"]');
	await c.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => ((await (await request.get('/api/dashboard')).json()).layouts.xl ?? []).length).toBeGreaterThan(0);
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect.poll(async () => (await at()).x * 48).toBeCloseTo(desk.x * 48, 1); // the desktop did not move
});

test('Timer: Stop in one tab stops it in the other at once', async ({ page, request, context }) => {
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'tm', type: 'module', look: { header: true }, config: { name: '', edited: false, simple: { template: 'timer', values: { sound: false, endsAt: Date.now() - 1000 } } } }];
	d.layouts.lg = [{ moduleId: 'tm', x: 0, y: 0, w: 8, h: 8 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await open(page);
	const other = await context.newPage();
	await open(other);
	await expect(page.locator('[data-module="tm"] .timer.done')).toHaveCount(1);
	await expect(other.locator('[data-module="tm"] .timer.done')).toHaveCount(1);
	await page.locator('[data-module="tm"]').getByRole('button', { name: 'Stop' }).click();
	await expect(other.locator('[data-module="tm"] .timer.done')).toHaveCount(0); // without being reloaded or focused
	await expect(page.locator('[data-module="tm"] .timer.done')).toHaveCount(0);
});

test('Words: one search, the parts as tabs or all at once; a synonym looks itself up; the languages swap', async ({ page, request }) => {
	const asked: string[] = [];
	await page.route('**/api/data?url=*', (route) => {
		const url = decodeURIComponent(new URL(route.request().url()).searchParams.get('url') ?? '');
		asked.push(url);
		if (url.includes('mymemory')) return route.fulfill({ json: { responseStatus: 200, responseData: { translatedText: url.includes('glad') ? 'happy' : 'glad' } } });
		if (url.includes('/page/definition/')) return route.fulfill({ json: { en: [{ partOfSpeech: 'Adjective', definitions: [{ definition: 'Having a feeling of <b>joy</b>' }] }] } });
		if (url.includes('rel_syn')) return route.fulfill({ json: [{ word: 'glad' }, { word: 'content' }] });
		if (url.includes('rel_rhy')) return route.fulfill({ json: [{ word: 'snappy' }] });
		if (url.includes('wikipedia.org')) return route.fulfill({ json: { title: 'Happiness', extract: 'A mental state.', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Happiness' } } } });
		if (url.includes('prop=sections')) return route.fulfill({ json: { parse: { sections: [{ toclevel: 1, line: 'English', index: '1' }] } } });
		if (url.includes('prop=wikitext')) return route.fulfill({ json: { parse: { wikitext: '==English==\n===Etymology===\nFrom happ.\n===Adjective===\n{{en-adj}}' } } });
		return route.fulfill({ json: { parse: { text: '<div class="mw-heading"><h3 id="Etymology">Etymology</h3></div><p>From Middle English <i>happy</i>.</p><div class="mw-heading"><h3>Adjective</h3></div><p><span class="headword-line"><strong>happy</strong> (comparative happier)</span> </p>' } } });
	});
	const d = await (await request.get('/api/dashboard')).json();
	d.modules = [{ id: 'w', type: 'module', look: { header: true }, config: { name: '', edited: false, simple: { template: 'words', values: { lang: 'en', to: 'sv' } } } }];
	d.layouts.lg = [{ moduleId: 'w', x: 0, y: 0, w: 14, h: 14 }];
	expect((await request.put('/api/dashboard', { data: d })).ok()).toBe(true);
	await page.setViewportSize({ width: 1280, height: 900 });
	await open(page);
	const tile = page.locator('[data-module="w"]');
	await tile.getByLabel('Word').fill('happy');
	await tile.getByLabel('Word').press('Enter');
	await expect(tile.locator('.translation')).toHaveText('glad');
	expect(asked.some((u) => u.includes('rel_rhy'))).toBe(false); // tabs: only the open one is asked for
	await tile.getByRole('tab', { name: 'Dictionary' }).click();
	await expect(tile.locator('ol li')).toHaveText('Having a feeling of joy');
	await tile.getByRole('tab', { name: 'Word facts' }).click();
	await expect(tile.getByText('happy (comparative happier)')).toBeVisible();
	await tile.getByRole('tab', { name: 'Synonyms' }).click();
	await tile.getByRole('button', { name: 'content' }).click(); // looks itself up
	await expect(tile.getByLabel('Word')).toHaveValue('content');
	await tile.getByRole('button', { name: /English to Swedish: swap/ }).click();
	await expect(tile.getByRole('button', { name: /Swedish to English: swap/ })).toBeVisible();
	await expect.poll(async () => (await (await request.get('/api/dashboard')).json()).modules[0].config.simple.values).toMatchObject({ lang: 'sv', to: 'en', word: 'content' });
});
