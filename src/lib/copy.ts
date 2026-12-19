// Copy text: the clipboard API where the page may use it (https, localhost), else the old way, through a
// hidden textarea (gro over plain http at home). Firefox and Chromium both still allow the old way on a click.
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const was = document.activeElement as HTMLElement | null;
		// Inside an open window (a modal dialog) everything else is inert, so the textarea goes in the window.
		const host = was?.closest('dialog') ?? document.body;
		const t = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
		t.style.cssText = 'position: fixed; top: 0; left: 0; opacity: 0';
		host.append(t);
		t.select();
		const ok = document.execCommand('copy');
		t.remove();
		was?.focus();
		return ok;
	}
}
