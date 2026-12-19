<script lang="ts">
	// The first addresses for another dashboard were "/d/<id>" (2026-10-12); dashboards now switch within one page
	// ("/?d=<id>", faster), so these go there.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	$effect(() => void goto(`/?d=${encodeURIComponent(page.params.id ?? 'home')}`, { replace: true }));
</script>
