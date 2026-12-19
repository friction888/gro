# Making a module

You can write your own gro module in HTML, CSS and JavaScript (or TypeScript), right inside gro. No tools to install.

## 1. Start one

1. Right-click an empty area → **New module** → **Make module** (the last tile, under **My modules**). It opens Advanced with a small working example.
2. Write your module in the three boxes: **HTML**, **CSS** and **JS** (or **TS**: switch **Script in** to TypeScript).
3. Give it a Name, an icon and a line in the **Make module** card, then **Save**. The module runs at once; a mistake shows as ⚠ in the module, never breaks the page.

## 2. What your code gets

Your script is given a `gro` object:

| | What it does |
|---|---|
| `gro.values` | This module's saved settings (an object). |
| `gro.set(key, value)` | Save a setting (text, a number, true/false). It is kept with the dashboard. |
| `gro.fetch(url)` | Get something from the internet (an `https://` address), through gro's server. Gives back JSON as an object, anything else as text. Answers are kept 15 minutes; `gro.fetch(url, ms)` sets how long. |
| `gro.size` | The module's size: `width` and `height` in pixels, `w` and `h` in half-cells. |
| `addEventListener('gro:size', …)` | Called when the module is resized. |
| `addEventListener('gro:values', …)` | Called when its settings change. |

- **CSS** stays inside the module: `:host` is the module's own box, and nothing from the page leaks in or out. Its size is also in the CSS variables `--w` and `--h`. Leave the background alone: the tile's colour belongs to gro.
- `document.querySelector(…)` finds elements inside your module only.
- Timers (`setTimeout`, `setInterval`) and listeners stop by themselves when the module goes away.
- Pressing on a text field, or on anything with the class `gro-interactive`, stays in the module; pressing anywhere else drags it.
- Links open in a new tab.
- `gro.fetch` never reaches your home network (no local or private addresses), on purpose.

## 3. An example: the moon tonight

**HTML**

```html
<div class="moon"><b id="phase">…</b><small id="when"></small></div>
```

**CSS**

```css
.moon { height: 100%; display: grid; place-content: center; text-align: center; gap: 4px; }
b { font-size: calc(var(--h) / 6); }
small { opacity: 0.7; }
```

**JS**

```js
const phases = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
function show() {
	const days = (Date.now() / 86400000 - 6.86) % 29.53; // days since a new moon (7 January 1970)
	document.querySelector('#phase').textContent = phases[Math.round(days / 3.69) % 8];
	document.querySelector('#when').textContent = new Date().toLocaleDateString();
}
show();
setInterval(show, 60 * 60 * 1000);
```

## 4. Keep it: My modules

**Save** keeps it in **My modules** (or, on a module you started another way, **Save as my module** under the code in Advanced). It then shows in **New module** under **My modules**, to place as often as you like: every copy runs the one code, each with its own settings. A change to its code (Edit → Advanced → Save on any copy) reaches every copy.

On any copy, **Edit → Advanced** has a **My module** card: rename it, **Export** (a `.gro-module` file to give someone), **Delete from My modules**. To take in someone's file: **New module** → **Import module** (bottom left).

## 5. Modules from someone else

A module imported from a file **runs sealed off**: in a frame of its own that cannot see gro's page, your dashboards or your connection keys. It reaches gro only through `gro.values`, `gro.set`, `gro.fetch`, `gro.size` (with its `gro:size` and `gro:values` events) and `gro.open(url)` for a link. Its CSS is its own page's; gro's fonts may not reach it. It cannot load anything itself: pictures only as `data:` or `blob:` addresses (fetch one with `gro.fetch` and draw it), no outside fonts, scripts or requests.

Your own modules run as written in your gro, with full access to the page. Only run code you wrote or fully trust there; if a module freezes the dashboard, add `?safe` to the address (`http://localhost:4760/?safe`) to switch Advanced modules off and fix it.

## 6. For a built-in kind

To add a kind everyone gets in New module (like News or Movies), change gro itself: a Svelte 5 component in TypeScript (`src/lib/modules/`), its preset in its category's file in `src/lib/modules/simple/` (and in `templates.ts` there) with a row in `KINDS` (`simple/kinds.ts`), and a pull request on GitHub. See `docs/SPEC.md` and `CLAUDE.md` for how gro is built.
