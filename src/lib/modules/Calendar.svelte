<script lang="ts">
	// Calendar, drawn directly (owner's call, 2026-10-03; rules in calendar.ts). The month from Monday with
	// week numbers; today a filled Accent circle; a dot under days with events; ‹ › to other months, the title
	// back to this one. Upcoming (a switch in Edit, off unless chosen): the next events, beside the month on a
	// wide tile, under it on a tall one. Without it the month fills the tile.
	// Events come from gro's server (/api/calendar), which reads the calendar link, and from events added in
	// gro: click a day (or an event in Upcoming) for a small gro window grown out of the calendar (owner, 2026-10-19),
	// its events as cards (title, time, place, notes, link; the calendar's colour as a stripe when it gives one),
	// where your own can be added and deleted.
	import Icon from '#lib/Icon.svelte';
	import Modal from '#lib/Modal.svelte';
	import { toBody } from '#lib/portal.js';
	import { iconColourOn } from '#lib/theme.js';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import { addOwn, dayColours, dayKey, daysOf, onceEach, isoWeek, monthGrid, ownEvents, removeOwn, type CalEvent } from '#lib/modules/calendar.js';

	type CalendarConfig = { url?: string; sonarr?: string; radarr?: string; google?: boolean; showUpcoming?: boolean; weekNumbers?: boolean; locale?: string; own?: string };
	let { config, size, tile, setValue }: ModuleProps<CalendarConfig> = $props();
	const sv = $derived(config.locale === 'sv-SE');

	const locale = $derived(config.locale ?? 'en-GB');
	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(t);
	});
	const today = $derived(dayKey(now));

	let shift = $state(0); // months away from this one
	const shown = $derived(new Date(now.getFullYear(), now.getMonth() + shift, 1));
	const weeks = $derived(monthGrid(shown.getFullYear(), shown.getMonth()));
	const title = $derived(shown.toLocaleDateString(locale, { month: 'long', ...(shown.getFullYear() !== now.getFullYear() && { year: 'numeric' }) }));
	const weekdays = $derived(weeks[0]!.map((d) => d.toLocaleDateString(locale, { weekday: 'narrow' })));

	// Events for the weeks shown and the next two months (for Upcoming); every 15 minutes.
	let linked = $state<CalEvent[]>([]);
	let fromGoogle = $state<CalEvent[]>([]);
	let fromArr = $state<CalEvent[]>([]);
	let problem = $state('');
	const events = $derived([...onceEach([...fromGoogle, ...linked]), ...fromArr, ...ownEvents(config.own ?? '')].sort((a, b) => (new Date(a.allDay ? a.start + 'T00:00' : a.start) < new Date(b.allDay ? b.start + 'T00:00' : b.start) ? -1 : 1)));
	$effect(() => {
		const url = (config.url ?? '').trim();
		const google = !!config.google;
		const arrs = [config.sonarr, config.radarr].filter((c): c is string => !!c);
		if (!url) linked = [];
		if (!google) fromGoogle = [];
		if (!arrs.length) fromArr = [];
		if (!url && !google && !arrs.length) return void (problem = '');
		const from = weeks[0]![0]!;
		const last = weeks.at(-1)![6]!;
		const ahead = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 62);
		const to = new Date(Math.max(last.getTime() + 86_400_000, ahead.getTime()));
		const range = `from=${from.toISOString()}&to=${to.toISOString()}`;
		// The calendar link and Google Calendar (signed in, in Edit), each read on its own; either one's problem shows.
		const read = async (address: string, failed: string): Promise<CalEvent[] | string> => {
			const res = await fetch(address).catch(() => null);
			return res?.ok ? res.json() : ((await res?.json().catch(() => null))?.message ?? failed);
		};
		const load = async () => {
			const [a, b, ...c] = await Promise.all([
				url ? read(`/api/calendar?url=${encodeURIComponent(url)}&${range}`, 'The calendar could not be read.') : [],
				google ? read(`/api/google?${range}`, 'Google Calendar could not be read.') : [],
				...arrs.map((id) => read(`/api/arr?c=${encodeURIComponent(id)}&${range}`, 'Sonarr or Radarr could not be read.'))
			]);
			if (typeof a !== 'string') linked = a;
			if (typeof b !== 'string') fromGoogle = b;
			fromArr = c.flatMap((x) => (typeof x === 'string' ? [] : x));
			problem = [a, b, ...c].find((x) => typeof x === 'string') ?? '';
		};
		load();
		const t = setInterval(load, 15 * 60_000);
		return () => clearInterval(t);
	});
	const busy = $derived(dayColours(events));

	// Upcoming: events not over yet, nearest first.
	const next = $derived(events.filter((e) => (e.allDay ? e.end > today : new Date(e.end) > now)).slice(0, 8));
	const whenText = (e: CalEvent) => {
		const start = e.allDay ? new Date(e.start + 'T00:00') : new Date(e.start);
		const day = dayKey(start) === today ? (locale === 'sv-SE' ? 'Idag' : 'Today') : start.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
		return { day, time: e.allDay ? '' : start.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) };
	};

	// Wide tile: Upcoming beside the month; tall: under it, when there is room.
	const upcomingOn = $derived(!!config.showUpcoming);
	const wide = $derived(upcomingOn && size.width > size.height * 1.35);
	const cols = $derived(config.weekNumbers !== false ? 8 : 7);
	// Rows: the title, the weekday letters and the weeks (each a little shorter than wide).
	const rows = $derived(weeks.length * 0.86 + 2.2);
	const monthWidth = $derived(wide ? Math.min(size.height * 1.05, size.width * 0.55) : upcomingOn ? size.width : Math.min(size.width, (size.height / rows) * cols));
	const cell = $derived(monthWidth / cols);
	const listRoom = $derived(wide ? size.width - monthWidth : size.height - cell * rows);
	const showList = $derived(upcomingOn && (wide ? listRoom > 110 : listRoom > 44));
	const onAccent = $derived(tile ? iconColourOn(tile.accent) : '#fff');
	/** 1 × 1 (owner, 2026-10-16): today's weekday and date, a dot when something is on today; a click grows the whole
	 * calendar out (ModuleView). */
	const tiny = $derived(size.w <= 2 && size.h <= 2);

	// ---- A day's window: its events, and your own added or deleted ----
	let modal = $state<Modal>();
	let root = $state<HTMLElement>();
	let openDay = $state('');
	let newTime = $state('');
	let newTitle = $state('');
	const dayEvents = $derived(openDay ? events.filter((e) => daysOf(e).includes(openDay)) : []);
	const dayTitle = $derived(openDay ? new Date(openDay + 'T00:00').toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }) : '');
	function showDay(key: string) {
		openDay = key;
		[newTime, newTitle] = ['', ''];
		modal?.open();
	}
	function add(e: SubmitEvent) {
		e.preventDefault();
		if (!newTitle.trim()) return;
		setValue?.('own', addOwn(config.own ?? '', openDay, newTime, newTitle));
		[newTime, newTitle] = ['', ''];
	}
	/** When an event is, as a card says it: All day, 14:00–15:00, or its days when it runs over several. */
	function timeOf(e: CalEvent): string {
		const day = (d: Date) => d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
		const clock = (d: Date) => d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
		if (e.allDay) {
			const [a, b] = [new Date(e.start + 'T00:00'), new Date(new Date(e.end + 'T00:00').getTime() - 86_400_000)];
			return dayKey(a) >= dayKey(b) ? (sv ? 'Hela dagen' : 'All day') : `${day(a)} – ${day(b)}`;
		}
		const [a, b] = [new Date(e.start), new Date(e.end)];
		if (dayKey(a) !== dayKey(b) && b.getTime() - a.getTime() > 0) return `${day(a)} ${clock(a)} – ${day(b)} ${clock(b)}`;
		return +b > +a ? `${clock(a)}–${clock(b)}` : clock(a);
	}
	/** A day as an event in Upcoming starts it. */
	const startDay = (e: CalEvent) => (e.allDay ? e.start : dayKey(new Date(e.start)));
</script>

{#if tiny}
	<div class="face-today" bind:this={root} aria-label={now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}>
		<span class="wd">{now.toLocaleDateString(locale, { weekday: 'short' })}</span>
		<span class="dn">{now.getDate()}</span>
		{#if busy.has(today)}<i class="on" title={sv ? 'Något idag' : 'Something today'}></i>{/if}
	</div>
{:else}
<div class="cal" class:wide bind:this={root} style:--cell="{cell}px" style:--on-accent={onAccent}>
	<div class="month" style:width="{monthWidth}px" style:font-size="{Math.max(10, Math.min(15, cell * 0.36))}px">
		<div class="head">
			<button class="nav" aria-label="Previous month" onclick={() => shift--}><Icon name="back" /></button>
			<button class="title" onclick={() => (shift = 0)} title={shift ? (locale === 'sv-SE' ? 'Tillbaka till idag' : 'Back to today') : undefined}>{title}</button>
			<button class="nav" aria-label="Next month" onclick={() => shift++}><Icon name="forward" /></button>
		</div>
		<div class="grid" style:grid-template-columns="repeat({cols}, 1fr)">
			{#if cols === 8}<span class="wk"></span>{/if}
			{#each weekdays as w, i (i)}<span class="dow" class:weekend={i > 4}>{w}</span>{/each}
			{#each weeks as week (dayKey(week[0]!))}
				{#if cols === 8}<span class="wk">{isoWeek(week[0]!)}</span>{/if}
				{#each week as d, i (dayKey(d))}
					{@const key = dayKey(d)}
					<button
						class="day"
						class:other={d.getMonth() !== shown.getMonth()}
						class:weekend={i > 4}
						class:today={key === today}
						class:busy={busy.has(key)}
						aria-current={key === today ? 'date' : undefined}
						aria-label={d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
						onclick={() => showDay(key)}
						>{d.getDate()}{#if busy.has(key)}<span class="dots">{#each busy.get(key)! as c, n (n)}<i style:background={c || null}></i>{/each}</span>{/if}</button
					>
				{/each}
			{/each}
		</div>
	</div>
	{#if showList}
		<ul class="next" style:font-size="{Math.max(11, Math.min(14, cell * 0.36))}px">
			{#if problem}
				<li class="note">{problem}</li>
			{:else if !config.url && !config.google && !next.length}
				<li class="note">{sv ? 'Klicka på en dag för att lägga till något, eller lägg till en kalenderlänk i Edit.' : 'Click a day to add an event, or add a calendar link in Edit.'}</li>
			{:else if !next.length}
				<li class="note">{locale === 'sv-SE' ? 'Inget planerat.' : 'Nothing coming up.'}</li>
			{:else}
				{#each next as e, i (i)}
					{@const w = whenText(e)}
					<li><button class="upcoming" onclick={() => showDay(startDay(e))}>{#if e.colour}<i class="dot" style:background={e.colour}></i>{/if}<span class="when">{w.day}</span><span class="what">{e.title}</span>{#if w.time}<span class="time">{w.time}</span>{/if}</button></li>
				{/each}
			{/if}
		</ul>
	{/if}
	<!-- Without Upcoming, a calendar that cannot be read (Google's sign-in run out after its 7 days) still says so. -->
	{#if problem && !showList}<p class="trouble" role="status">{problem}</p>{/if}
</div>

{/if}

<!-- A day's events: a small gro window grown out of the calendar. -->
<div use:toBody>
	<Modal bind:this={modal} small title={dayTitle} tile={() => root?.getBoundingClientRect()} onclosed={() => (openDay = '')}>
		<div class="dayview">
			{#each dayEvents as e, i (i)}
				<article class="card event" class:coloured={!!e.colour} style:--event={e.colour}>
					<div class="row">
						<h3>{e.title}</h3>
						{#if e.own !== undefined}
							<button class="del" aria-label="{sv ? 'Ta bort' : 'Delete'} {e.title}" title={sv ? 'Ta bort' : 'Delete'} onclick={() => setValue?.('own', removeOwn(config.own ?? '', e.own!))}><Icon name="trash" /></button>
						{/if}
					</div>
					<p class="at"><Icon name="clock" />{timeOf(e)}</p>
					{#if e.place}<p class="place"><Icon name="globe" />{e.place}</p>{/if}
					{#if e.notes}<p class="notes">{e.notes}</p>{/if}
					{#if e.link}<a class="link" href={e.link} target="_blank" rel="noreferrer"><Icon name="external" />{e.link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a>{/if}
				</article>
			{:else}
				<p class="none">{sv ? 'Inget den här dagen.' : 'Nothing this day.'}</p>
			{/each}
			<form class="card" onsubmit={add}>
				<h3>{sv ? 'Lägg till' : 'Add an event'}</h3>
				<div class="add">
					<input class="input time" type="time" aria-label={sv ? 'Tid (valfri)' : 'Time (optional)'} bind:value={newTime} />
					<input class="input" aria-label={sv ? 'Ny händelse' : 'New event'} placeholder={sv ? 'Ny händelse' : 'New event'} bind:value={newTitle} />
					<button class="btn primary small" disabled={!newTitle.trim()}>{sv ? 'Lägg till' : 'Add'}</button>
				</div>
			</form>
		</div>
	</Modal>
</div>

<style>
	.cal {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.6em;
		font-variant-numeric: tabular-nums;
		overflow: hidden;
	}

	.cal.wide {
		flex-direction: row;
		gap: 1.2em;
	}

	.month {
		flex: none;
	}

	.head {
		display: flex;
		align-items: center;
		margin-bottom: 0.3em;
	}

	/* The month's own buttons (arrows, title, days) and Delete in a day's window start plain; Add keeps the shared
	   look. Weakest of rules (:where), so the day, title and arrow styles below win. */
	:where(.month button) {
		all: unset;
		cursor: pointer;
		border-radius: var(--radius-sm);
	}

	.month button:focus-visible,
	.del:focus-visible {
		outline: 2px solid var(--tile-accent, var(--accent));
	}

	.title {
		flex: 1;
		text-align: center;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}

	.nav {
		display: grid;
		place-items: center;
		width: 1.8em;
		height: 1.8em;
		color: var(--muted);
	}

	.nav:hover {
		color: inherit;
		background: color-mix(in srgb, currentColor 10%, transparent);
	}

	.nav :global(svg) {
		width: 1.1em;
		height: 1.1em;
	}

	.grid {
		display: grid;
		grid-auto-rows: calc(var(--cell) * 0.86);
		align-items: center;
		justify-items: center;
	}

	.dow,
	.wk {
		color: var(--muted);
		font-size: max(10px, 0.75em); /* never under 10 px (UI review #8: 7.5 px was unreadable) */
		text-transform: uppercase;
	}

	.wk {
		opacity: 0.7;
	}

	.day {
		position: relative;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		text-align: center;
		width: min(2.2em, calc(var(--cell) * 0.8));
		aspect-ratio: 1;
		border-radius: 50%;
	}

	.day:hover:not(.today) {
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.weekend {
		color: var(--muted);
	}

	.other {
		opacity: 0.35;
	}

	.today {
		color: var(--on-accent);
		background: var(--tile-accent);
		font-weight: 800;
	}

	/* A day with events: a small dot under the number. */
	/* A day with events: a dot under the number for each of their colours (up to three; the Accent for none). */
	.dots {
		position: absolute;
		bottom: 8%;
		display: flex;
		gap: 0.12em;
	}

	.dots i {
		width: 0.28em;
		height: 0.28em;
		border-radius: 50%;
		background: var(--tile-accent-2, var(--tile-accent)); /* Mixed: the second accent (owner, 2026-11-18) */
	}

	.today .dots i {
		box-shadow: 0 0 0 1px var(--on-accent);
	}

	.today .dots i:not([style]) {
		background: var(--on-accent);
	}

	.next {
		flex: 1;
		align-self: stretch;
		min-width: 0;
		min-height: 0;
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.5em;
		overflow: hidden;
	}

	.next li {
		display: flex;
		align-items: baseline;
		gap: 0.7em;
		min-width: 0;
	}

	.when {
		flex: none;
		width: 4.6em;
		color: var(--tile-accent-2, var(--tile-accent));
		font-weight: 700;
		text-transform: uppercase;
		font-size: 0.8em;
		letter-spacing: 0.04em;
	}

	.what {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.time {
		color: var(--muted);
		font-size: 0.85em;
	}

	.note {
		color: var(--muted);
	}

	.trouble {
		margin: 0;
		max-width: 100%;
		font-size: 0.75em;
		line-height: 1.3;
		text-align: center;
		color: var(--muted);
	}

	/* Upcoming: each event a button opening its day. */
	.upcoming {
		all: unset;
		display: flex;
		align-items: baseline;
		gap: 0.7em;
		width: 100%;
		min-width: 0;
		cursor: pointer;
		border-radius: var(--radius-sm);
	}

	.upcoming:hover .what {
		text-decoration: underline;
	}

	.upcoming:focus-visible {
		outline: 2px solid var(--tile-accent, var(--accent));
	}

	.dot {
		flex: none;
		align-self: center;
		width: 0.5em;
		height: 0.5em;
		border-radius: 50%;
	}

	/* ---- A day's window: one column of cards, scrolling when long ---- */
	.dayview {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 0 16px 16px;
		font-size: calc(13px * var(--text-scale, 1));
	}

	.event {
		gap: 6px;
	}

	/* The calendar's own colour for the event, as a stripe down its left edge. */
	.event.coloured {
		box-shadow: inset 4px 0 0 var(--event);
		padding-left: 18px;
	}

	.row {
		display: flex;
		align-items: flex-start;
		gap: 10px;
	}

	.event h3 {
		flex: 1;
		min-width: 0;
		margin: 0;
		font-size: 1.15em;
		font-weight: 800;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}

	.event p {
		margin: 0;
	}

	.at,
	.place,
	.link {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--page-muted);
	}

	.at {
		color: var(--accent);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.at :global(svg),
	.place :global(svg),
	.link :global(svg) {
		flex: none;
		width: 14px;
		height: 14px;
	}

	.notes {
		margin-top: 4px !important;
		white-space: pre-line;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.link {
		width: fit-content;
		text-decoration: none;
	}

	.link:hover {
		color: var(--text);
		text-decoration: underline;
	}

	.del {
		all: unset;
		flex: none;
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: var(--radius-sm);
		color: var(--page-muted);
		cursor: pointer;
	}

	.del:hover {
		color: inherit;
		background: color-mix(in srgb, currentColor 12%, transparent);
	}

	.del :global(svg) {
		width: 15px;
		height: 15px;
	}

	.none {
		margin: 0;
		padding: 4px 2px;
		color: var(--page-muted);
	}

	form h3 {
		margin: 0;
		font-size: 0.85em;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--page-muted);
	}

	.add {
		display: flex;
		gap: 6px;
	}

	.add .input {
		flex: 1;
		min-width: 0;
	}

	.add .time {
		flex: none;
		width: 6.5em;
	}

	/* 1 × 1: today, as a tear-off calendar page. */
	.face-today {
		height: 100%;
		display: grid;
		place-content: center;
		justify-items: center;
		container-type: size;
		line-height: 1;
	}

	/* One cell fills the tile (UI review #2, 2026-11-23). */
	.wd {
		font-size: 21cqmin;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--tile-accent, currentColor);
	}

	.dn {
		font-size: 58cqmin;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.face-today .on {
		width: 7cqmin;
		height: 7cqmin;
		margin-top: 4cqmin;
		border-radius: 50%;
		background: var(--tile-accent, currentColor);
	}
</style>
