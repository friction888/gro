// Right-click on a page → "gro bookmark" → the dashboard or one of its folders, or board's Landing board (last,
// after a line, when there is a board; gro lists it with the places). The menu is rebuilt from gro
// when the browser starts and every minute, so new folders show up by themselves.
import { groAddress, places, save } from './gro.js';

const ROOT = 'gro';

async function buildMenu() {
	await chrome.contextMenus.removeAll();
	chrome.contextMenus.create({ id: ROOT, title: 'gro bookmark', contexts: ['page'] });
	let list;
	try {
		list = await places();
	} catch {
		const title = (await groAddress()) ? 'gro cannot be reached' : "Set gro's address: click the gro button";
		chrome.contextMenus.create({ id: 'offline', parentId: ROOT, title, enabled: false, contexts: ['page'] });
		return;
	}
	// A folder that holds folders becomes a submenu: "Save here" first, then its folders.
	const add = (place, parentId) => {
		const id = JSON.stringify(place.path);
		const kids = list.filter((o) => o.path.length === place.path.length + 1 && place.path.every((p, i) => o.path[i] === p));
		if (!kids.length || !place.path.length) return chrome.contextMenus.create({ id, parentId, title: place.title, contexts: ['page'] });
		const sub = 'in:' + id;
		chrome.contextMenus.create({ id: sub, parentId, title: place.title, contexts: ['page'] });
		chrome.contextMenus.create({ id, parentId: sub, title: 'Save here', contexts: ['page'] });
		kids.forEach((k) => add(k, sub));
	};
	list.filter((o) => o.depth <= 1).forEach((o) => {
		if (o.path[0] === '#bord') chrome.contextMenus.create({ id: 'line', parentId: ROOT, type: 'separator', contexts: ['page'] });
		add(o, ROOT);
	});
}

// One rebuild at a time, so two never add the same items.
let building = Promise.resolve();
const rebuild = () => (building = building.then(buildMenu, buildMenu));
chrome.runtime.onInstalled.addListener(rebuild);
chrome.runtime.onStartup.addListener(rebuild);
chrome.alarms.create('menu', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(rebuild);
// gro's address set or changed in the popup, or the browser now lets the extension reach it.
chrome.storage.onChanged.addListener(rebuild);
chrome.permissions.onAdded.addListener(rebuild);

// A short mark on the toolbar icon says how it went.
function mark(text, colour) {
	chrome.action.setBadgeBackgroundColor({ color: colour });
	chrome.action.setBadgeText({ text });
	setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2000);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
	if (!String(info.menuItemId).startsWith('[') || !tab?.url) return;
	try {
		await save(tab.url, tab.title, JSON.parse(info.menuItemId));
		mark('✓', '#34c759');
	} catch {
		mark('!', '#ff3b30');
	}
});
