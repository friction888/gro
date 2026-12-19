// Refresh the list of Dashboard Icons (homarr-labs/dashboard-icons, Apache 2.0) that gro can offer:
// names and other names only; each picture is fetched when it is picked (src/routes/api/icons).
// Run on the dev machine: node scripts/dashboard-icons.mjs
import { writeFileSync } from 'node:fs';

const res = await fetch('https://raw.githubusercontent.com/homarr-labs/dashboard-icons/main/metadata.json');
if (!res.ok) throw new Error('Could not fetch the list: ' + res.status);
const all = await res.json();
// [name, 'svg' | 'png', other names]
const list = Object.entries(all).map(([name, m]) => [name, m.base === 'svg' ? 'svg' : 'png', m.aliases ?? []]);
writeFileSync('src/lib/server/dashboard-icons.json', JSON.stringify(list));
console.log(list.length, 'icons');
