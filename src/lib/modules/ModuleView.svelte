<script lang="ts">
	// A module. Set up in Simple (code never edited): drawn directly by its preset's component in `DIRECT`.
	// Edited in Advanced: its own code runs on the page behind a style wall (Advanced.svelte).
	// A module made in Simple gets drawn directly by adding its preset's component to `DIRECT`.
	import type { Component } from 'svelte';
	import type { ModuleProps } from '#lib/modules/contract.js';
	import type { ModuleConfig } from '#lib/modules/index.js';
	import { growsOf, type KindId } from '#lib/modules/simple.js';
	import Header from '#lib/modules/Header.svelte';
	import Bookmark from '#lib/modules/Bookmark.svelte';
	import Note from '#lib/modules/Note.svelte';
	import Clock from '#lib/modules/Clock.svelte';
	import Weather from '#lib/modules/Weather.svelte';
	import Search from '#lib/modules/Search.svelte';
	import SettingsButton from '#lib/modules/SettingsButton.svelte';
	import Picture from '#lib/modules/Picture.svelte';
	import TimePast from '#lib/modules/TimePast.svelte';
	import Timer from '#lib/modules/Timer.svelte';
	import Countdown from '#lib/modules/Countdown.svelte';
	import Calendar from '#lib/modules/Calendar.svelte';
	import Pihole from '#lib/modules/Pihole.svelte';
	import System from '#lib/modules/System.svelte';
	import Disks from '#lib/modules/Disks.svelte';
	import Network from '#lib/modules/Network.svelte';
	import Feed from '#lib/modules/Feed.svelte';
	import Docker from '#lib/modules/Docker.svelte';
	import Palettes from '#lib/modules/Palettes.svelte';
	import Sketch from '#lib/modules/Sketch.svelte';
	import StoryTile from '#lib/modules/StoryTile.svelte';
	import Passwords from '#lib/modules/Passwords.svelte';
	import Backups from '#lib/modules/Backups.svelte';
	import SpeedTest from '#lib/modules/SpeedTest.svelte';
	import GitHub from '#lib/modules/GitHub.svelte';
	import Motion from '#lib/modules/Motion.svelte';
	import Inspire from '#lib/modules/Inspire.svelte';
	import Packages from '#lib/modules/Packages.svelte';
	import Paint from '#lib/modules/Paint.svelte';
	import Board from '#lib/modules/Board.svelte';
	import Bills from '#lib/modules/Bills.svelte';
	import Qr from '#lib/modules/Qr.svelte';
	import Converter from '#lib/modules/Converter.svelte';
	import DesignTools from '#lib/modules/DesignTools.svelte';
	import SpecialChars from '#lib/modules/SpecialChars.svelte';
	import UptimeKuma from '#lib/modules/UptimeKuma.svelte';
	import HomeAssistant from '#lib/modules/HomeAssistant.svelte';
	import Nextcloud from '#lib/modules/Nextcloud.svelte';
	import Jellyfin from '#lib/modules/Jellyfin.svelte';
	import Downloads from '#lib/modules/Downloads.svelte';
	import Words from '#lib/modules/Words.svelte';
	import Immich from '#lib/modules/Immich.svelte';
	import Ports from '#lib/modules/Ports.svelte';
	import LanDrop from '#lib/modules/LanDrop.svelte';
	import Dashboards from '#lib/modules/Dashboards.svelte';
	import YouTube from '#lib/modules/YouTube.svelte';
	import Movies from '#lib/modules/Movies.svelte';
	import Spotify from '#lib/modules/Spotify.svelte';
	import ThemeSwitch from '#lib/modules/ThemeSwitch.svelte';
	import Dice from '#lib/modules/Dice.svelte';
	import Wikipedia from '#lib/modules/Wikipedia.svelte';
	import Ask from '#lib/modules/Ask.svelte';
	import Advanced from '#lib/modules/Advanced.svelte';
	import SealedModule from '#lib/modules/SealedModule.svelte';
	import Empty from '#lib/modules/Empty.svelte';
	import { getApp } from '#lib/app.js';
	import GrowOut from '#lib/modules/GrowOut.svelte';

	const DIRECT: Record<KindId, Component<ModuleProps<any>>> = { header: Header, bookmark: Bookmark, note: Note, clock: Clock, weather: Weather, search: Search, settings: SettingsButton, picture: Picture, timepast: TimePast, timer: Timer, calendar: Calendar, pihole: Pihole, system: System, disks: Disks, network: Network, feed: Feed, docker: Docker, palettes: Palettes, sketch: Sketch, story: StoryTile, motion: Motion, inspire: Inspire, packages: Packages, paint: Paint, board: Board, bills: Bills, qr: Qr, converter: Converter, designtools: DesignTools, chars: SpecialChars, uptimekuma: UptimeKuma, homeassistant: HomeAssistant, nextcloud: Nextcloud, jellyfin: Jellyfin, downloads: Downloads, immich: Immich, ports: Ports, landrop: LanDrop, dashboards: Dashboards, youtube: YouTube, movies: Movies, spotify: Spotify, themeswitch: ThemeSwitch, dice: Dice, passwords: Passwords, backups: Backups, speedtest: SpeedTest, github: GitHub, wikipedia: Wikipedia, words: Words, ask: Ask };

	let { config, size, tile, setValue, name }: ModuleProps<ModuleConfig> = $props();
	const app = getApp();
	const values = $derived((config.simple?.values ?? {}) as Record<string, unknown>);
	// A Timer counting down To a date shows Countdown's face (owner, 2026-11-16: one kind again).
	const Direct = $derived(!config.edited && config.simple ? (config.simple.template === 'timer' && values.counts === 'date' ? Countdown : DIRECT[config.simple.template as KindId]) : undefined);

	// One cell (owner, 2026-10-16): kinds with `grows` in KINDS (simple.ts) show a small face at 1 × 1, and a click
	// grows the whole module out of the tile, as Search's field does (GrowOut). Esc or a click outside pulls it back.
	const grows = $derived(Direct && config.simple && size.w <= 2 && size.h <= 2 ? growsOf(config.simple.template) : undefined);
	let face = $state<HTMLElement>();
	let grown = $state(false);
</script>

{#if Direct && grows}
	<button class="face" class:away={grown} bind:this={face} aria-label="Open {config.name || config.simple?.template}" onclick={() => (grown = true)}><Direct config={values} {size} {tile} {setValue} /></button>
	{#if grown}
		<GrowOut anchor={face!} w={grows.w} h={grows.h} text={tile?.text ?? 'var(--text)'} onclose={() => (grown = false)}>
			{#snippet children(room)}
				<div class="grown"><Direct config={grows.all ? grows.all(values) : values} size={{ w: grows.w, h: grows.h, width: room.width - 16, height: room.height - 16 }} {tile} {setValue} /></div>
			{/snippet}
		</GrowOut>
	{/if}
{:else if Direct}
	<Direct config={values} {size} {tile} {setValue} {name} />
{:else if config.own}
	<!-- One of My modules (owner, 2026-10-27): its code as kept; one from a file runs sealed off. -->
	{@const mine = app?.ownModules().find((o) => o.id === config.own)}
	{#if !mine}
		<Empty icon="code" text="This module is no longer in My modules." />
	{:else if mine.imported}
		<SealedModule code={mine.code} {size} {values} {setValue} {tile} />
	{:else}
		<Advanced code={mine.code} {size} {values} {setValue} />
	{/if}
{:else if config.sealed}
	<!-- Code from someone else's export file: sealed off, as an imported My module. -->
	<SealedModule code={config.code} {size} {values} {setValue} {tile} />
{:else}
	<Advanced code={config.code} {size} {values} {setValue} />
{/if}

<style>
	/* A 1 × 1 face: the whole tile is its button. */
	.face {
		all: unset;
		display: block;
		width: 100%;
		height: 100%;
		cursor: pointer;
	}

	/* Grown: the grid draws the grown part over the tile, the content sits on it, so the small face steps aside. */
	.face.away {
		visibility: hidden;
	}

	.face:focus-visible {
		outline: 2px solid var(--tile-accent, currentColor);
		outline-offset: -2px;
		border-radius: inherit;
	}

	.grown {
		flex: 1;
		min-height: 0;
	}
</style>
