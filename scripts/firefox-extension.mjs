// The browser extension for Firefox's add-on site (addons.mozilla.org), where Mozilla signs it: the
// same files with no address written in, so one signed copy serves every gro (it asks for the address
// once). Run on the dev machine: node scripts/firefox-extension.mjs → gro-extension-firefox.zip.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const out = resolve('gro-extension-firefox.zip');
const dir = mkdtempSync(join(tmpdir(), 'gro-ext-'));
cpSync('extension', dir, { recursive: true });
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
delete manifest.host_permissions; // the owner's address is asked for instead (optional_host_permissions)
delete manifest.background.service_worker; // Firefox runs `scripts`
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, '\t') + '\n');
rmSync(out, { force: true });
execFileSync('zip', ['-qr', out, '.'], { cwd: dir });
rmSync(dir, { recursive: true });
console.log('Made', out);
