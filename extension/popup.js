// The toolbar button: the dashboard and every folder; click one to save the page you are on there.
// With no address for gro yet (or Change), a field for it first.
import { groAddress, setGroAddress, places, save } from './gro.js';

const list = document.getElementById('list');
const foot = document.getElementById('foot');
const say = (text) => (list.innerHTML = '<p></p>', (list.firstChild.textContent = text));

function ask(current) {
	list.innerHTML = '<form><label for="at">gro\'s address</label><input id="at" placeholder="http://homeserver:4760" required /><button class="go">Save</button></form>';
	foot.textContent = '';
	const field = list.querySelector('input');
	field.value = current;
	field.focus();
	list.querySelector('form').onsubmit = (e) => {
		e.preventDefault();
		let origin;
		try {
			origin = new URL(/^https?:\/\//.test(field.value.trim()) ? field.value.trim() : 'http://' + field.value.trim()).origin;
		} catch {
			return field.setCustomValidity('Not an address'), field.reportValidity();
		}
		setGroAddress(origin).then(show, show);
	};
}

async function show() {
	const at = await groAddress();
	if (!at) return ask('');
	foot.innerHTML = '<button class="small"></button>';
	foot.firstChild.textContent = at.replace(/^https?:\/\//, '') + ' · Change';
	foot.firstChild.onclick = () => ask(at);
	try {
		const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
		const all = await places();
		list.innerHTML = '';
		for (const place of all) {
			const b = document.createElement('button');
			b.textContent = place.title;
			b.style.paddingLeft = 10 + place.depth * 14 + 'px';
			b.onclick = async () => {
				try {
					say('Saved as ' + (await save(tab.url, tab.title, place.path)) + ' in ' + place.title + '.');
					setTimeout(() => window.close(), 900);
				} catch (e) {
					say(e.message);
				}
			};
			list.append(b);
		}
	} catch {
		say('gro cannot be reached at ' + at + '. Is it running?');
	}
}

show();
