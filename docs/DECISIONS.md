# gro: Decisions

One line per decision: what, why. Date is 2026-09-21 unless noted. Add new decisions at the bottom of their section.

## Decided


### Stop motion (owner, 2026-11-01)
- Owner: in motion, as a layer kind (not a mode of its own), so it sits with text and shapes and can still move with keyframes; frames from the camera, drawn, photos and Send to….
- Claude: a frame is a draw Free drawing (a photo underneath, strokes over it), so camera frames and photos can be drawn on too; each frame holds 1–12 steps at 6, 8, 12 or 24 frames a second, looping for the whole animation. Onion skin is the frame before, see-through on top (in Draw) or over the camera. The camera needs https or localhost (browsers' rule): on gro's plain-http address over the LAN it says so. Send to… → "motion, as a frame" goes to the top stop-motion layer. In Lottie each frame is a picture in a composition played again and again.

### Send to… (owner, 2026-10-30, built 2026-11-01)
- Owner: one Send to… menu in every tool, listing where what you made can go; you stay in the tool you are in.
- Claude: it lists the tools on this dashboard (folders included) that can take it, each by its name or number when there are several, and board (one for every tile, its Landing board). A tool takes it as it is where it can (a Free drawing into motion, story or draw; a lettering or weave picture into motion; palette's colours into draw, letter and weave), else as a picture (a PNG kept in gro's picture store: print's Poster, board, story's frame, draw's Free as a photo to draw on). Taken things are copies, added at the end (a story's frame after its last, a motion layer on top, draw's blank first drawing taken over), shown there next time the tool opens. letter and weave are recoloured only once made. style and board send nothing yet. A Send to… in draw's Free inside a story's frame sends that drawing.
- Owner (2026-11-01): Send to… in Inspiration too. Claude: a round button in its corner beside Reload, sending the picture or its colours (two headings in one list); the list is a popover in the top layer, so the tile does not cut it off, and pressing in it never drags the tile.
- Owner (2026-11-01): could not find how to make a keyframe in motion. Claude: an **Add keyframe** button beside Play (the picked layer's values at the playhead, held there); a click on a layer's row in the timeline moves the playhead there, a double click adds a keyframe.
- Open in… (owner, 2026-11-02): not a second menu. Once sent, **Open …** stays beside the note for 8 seconds: the window closes as Esc does, the target's folders open, its tile is clicked. Send to… alone still keeps you where you are. Then (owner's pick, 2026-11-02): an arrow beside each place in the list sends and opens at once; the name alone sends and you stay.

### Ultrawide only when asked (owner, 2026-11-11)
- Owner: a 2560 × 1600 laptop (at 100 % scaling, or zoomed out) passed the 2400 px line and got the ultrawide grid, a quarter empty on the right. Now a switch, Ultrawide, in Settings → General, off to start; off, the desktop layout fills any width.

### tune: drum machine and synth (owner, 2026-11-08)
- Owner: named tune; drums, bass synth and lead synth; plays in its window only (play, pause, stop), no background music from the tile; MIDI or WAV or one WAV per sound; later perhaps three added MIDI tracks making a little song, so plan for that.
- Owner: three different sounds for each track; all the suggested tracks; a new tune starts empty with a + in a circle opening a window of sounds, the + then under the last track; projects to choose between, the last one opening again.
- Owner, patterns in a row: same tracks with own notes; the song a row of blocks; Play and the files follow Pattern or Song.
- Claude's calls on patterns: bars per pattern, tempo and swing per tune; a new pattern or copy joins the song's end; up to 8 patterns and 64 blocks; the grid stays on the pattern shown while the song plays.
- Claude's picks: each kind's three sounds; Keys added too (mentioned as a sixth); tracks deletable; the ▶ beside each sound to hear it first; Chords' quality picked per note (New notes) and Arp's Way per track; the sampler's sounds in the picture store (now takes `audio/`), 6 a track, 10 s from the microphone.
- Claude's calls: tracks and notes stored as MIDI has them (any number of tracks, a step, pitch, length and how hard), drums by General MIDI's notes; sounds from Web Audio, the same voices live and in files; no pattern list yet (TODO); MIDI per track as well, since the owner said files; a WAV loops cleanly (the ring-out goes back to the start).

### Readability, and no more nudged tiles (owner, 2026-11-05)
- Owner: a setting for how much gro helps (gro helps / Only words / None); where a colour must change, change the small thing (text, an accent) to another palette colour or a nudged one, not the tile.
- Claude's calls: words are text of any kind (on tiles, the page, buttons, red error text), graphics are the accent's rings, dots and highlights and the focus ring; the order is the colour wanted, the palette's others, then the nearest nudged 5 % at a time; at None the better of Text and Background still goes on a tile (it is the owner's colour); warnings show at every level and say what gro does.

### Palette names: Background and Tile (owner, 2026-11-05)
- Owner: Base and Surface renamed Background and Tile, as gro calls them elsewhere. Only the names shown (Settings' own palette, palette's Set in gro); stored and in the code they stay `base` and `surface`, so saved palettes and themes need nothing.

### One look for warnings (owner, 2026-11-05)
- Owner: every warning looks the same and does not follow the theme, so it is always seen: black, white text, a red triangle; the accent warning right under the palette's colours, before Load a saved palette.
- Claude's calls: one component (`Warning.svelte`) for the Advanced warning, Modules' errors, a hard-to-read tile colour and "Not saved"; the accent warning only when one is under 3:1 (the fine ones no longer listed); a module's own small "could not read" lines on its tile stay as they are (they are the module's content, not warnings).

### The accent is the colour chosen (owner, 2026-11-05)
- Owner: a dark red Primary hardly ever showed (gro used it only from 3:1, then tried 2:1); instead use the chosen colour and warn under the palette, with the ratio.
- Claude's call, agreed: the chosen colour wherever it can be seen at all, swapped only under 1.3:1 (a colour on itself, rings on a Primary tile); Settings → Colours shows Primary and Secondary on the page and on the tiles, warning under 3:1 (the usual minimum for graphics).

### Windows follow the theme (owner, 2026-11-05)
- Owner: windows (Settings, Edit…) did not follow the theme's background and tiles. Picked: like the dashboard, the window its background (colour and picture), each card like a tile; all windows but the creative tools.
- Claude's calls: one rule for every card in a window (no module changed), the card's colours as CSS variables worked out from the tile look (`tileLook` with the default background), and the theme's names (`--text`, `--well`, `--accent`…) set again inside a card so every control reads on it; the window's picture fixed to the screen, so it lines up with the page's; the article in News, Wikipedia and Movies on a card, so long text never sits on the picture; tile textures (paper, chalk) are a module's own, so cards have none.

### GitHub (owner, 2026-11-02)
- Owner: all three, Repos, Notifications and Activity; a token, not a username alone.
- Claude's calls: a classic token (fine-grained ones cannot read notifications; repo is broader than reading, said in Setting up); one tile with the three as a segmented picker, the one picked kept; Notifications called **Inbox** on the tile (as GitHub calls it; it did not fit); open pull requests counted with one search and taken from open issues; Activity is GitHub's received events (watched repos, your own included); nothing is marked read or changed on GitHub.

### Speed test (owner, 2026-11-02)
- Owner: read from Speedtest Tracker (not gro testing by itself from the browser).
- Claude's calls: its v1 API (`/api/v1/results/latest` and `/api/v1/results`, a Bearer token); bits a second from `download_bits`, else `download` × 8; a history of a day, week or month; the chart only on a tall tile.

### Backups (owner, 2026-11-02)
- Owner: check-ins (each backup job tells gro when it is done), not gro reading Borg or restic repos itself; late per job, a day unless said.
- Claude's calls: one check-in address for any tool (GET works, so the shortest curl does); a key of gro's own in it, since a faked "OK" would hide a broken backup; the key and check-ins stay out of the export file (a new gro, new lines to paste); the last 50 check-ins a job; the same green / red / amber dots as Since and Uptime Kuma. Not done: a failed check-in as an event in Since you last looked; Duplicati and Kopia read directly.

### brand: a brand kit (owner, 2026-11-02)
- Owner: its own tool, brand (not a card in style); on the page: logo, colours, fonts, tone of voice; out as PDF, PNG and CSS variables.
- Claude's calls: several brands in one tile (one per project, picked at the top, like story's stories); the page is printed matter, white paper and ink whatever the theme (as story's PDFs); colours start from the dashboard's palette; voice is up to 5 fixed words plus Do and Don't lines; fonts are the Google fonts gro already lists; Send to… brand takes colours as its colours and any picture as its logo.

### motion: animation (owner, 2026-10-30)
- Owner: named motion; Animation and Lottie one tool; in the first version letter's lettering, draw's drawings, weave's pictures and own text, shapes and photos; saved as video (WebM), GIF, animated SVG and Lottie. GIF through `gifenc` (owner chose it knowing it is a download).
- Claude: layers are copies of what the other tools made (taken from this dashboard with Add → From draw, letter or weave), so changing a drawing later does not change an animation. Changing a value at the playhead keys it there (no separate Key button); every keyframe holds every keyed value, so a value keyed once holds still until keyed again. Eases are CSS's cubic-beziers, the same in Lottie. Video is recorded as it plays (as long as the animation); GIF at most 600 px and 20 frames a second. Animated SVG draws a picture that never changes once and the rest frame by frame. Lottie keeps own shapes and Free drawings as shapes (erasers and pressure left out); everything else is a picture that moves, its own settings not moving. Without a ground, video and GIF take the dashboard's base colour.
- Lottie opening (owner, 2026-11-02): **lottie-web** (owner OK'd the download), its light build: SVG only, no expressions, so a file from elsewhere runs no code. A Lottie file is a layer like any other (keyed, placed), not a separate editor; Claude's calls: its colours are the file's flat ones (fills, strokes, solids; gradients and text colours stay), its timing is Speed and Starts at, always looping; the file lives in the picture store (JSON allowed there), not in the dashboard.

### The creative tools: the whole screen, settings on the left (owner, 2026-10-30)
- Owner: the creative tools open on the whole screen (only they; Settings, Modules and the rest stay windows), so they feel like a part of gro of their own. Solid, the dashboard not showing through.
- Owner's sketch: settings in a column on the left, the work big on the right, saving at the top right. letter first; then all the others (owner: "left-column is right. Do the others.").
- Claude: one shared layout (`Studio.svelte`) instead of each tool's own CSS; a tool inside another joins the same column (one column, never two); style lists its cards on the left, since it has no picture to show.
- Owner: **Send to…** in every tool (not an Animate strip in each): one menu listing where what you are making can go (board, story, print, draw, animate, palette's colours…), different per tool. You stay in the tool you are in (a note says where it went).

### letter: lettering (owner, 2026-10-30)
- Owner: its own tool, named letter (not a tab of print or a card in style); all of it in the first version: the four effects on TODO, fill styles, warp and ready-made looks.
- Claude: each letter is placed on its own (measured in its font on the page), so curves and warps keep the spacing; a warp stretches letters up and down only, it does not bend their outlines (that would need the fonts' shapes). Fonts are style's Google fonts through gro; the SVG file carries its font inside, so it looks the same anywhere. Looks are worked out from the dashboard's palette, not fixed colours. The fill (gradient, stripes, dots) is seen through the letters as a mask, so it runs across the whole word.

### story: a storyboard (owner, 2026-10-30)
- Owner: its own module, named story (not a tab of print).
- Claude: a frame's picture is draw's Free (one drawing, `single`: no row of drawings, a photo covers the frame), so sketching, photos and colours work as in draw. The PDF is drawn on a canvas a sheet at a time and written by hand like Poster's, now with any number of pages (`pdfPages`).
- **Kinds: Movie, Comic, Plot** (owner, 2026-10-30). Claude suggested a split by medium; Novel and Play folded into one text-first kind, named **Plot** by the owner (not "Outline"), with pictures kept small ("just in case someone wants to make notes or sketches"). Each story keeps all three kinds' parts, so switching kind loses nothing.
- Claude: Comic's bubbles are drawn as outlines (stroked first, then filled, so the tail joins the body without a line), the same path data on screen (SVG) and in the PDF (`Path2D`). Plot's acts sit side by side as columns, like cards on a wall.
### Scope and runtime
- **Local, self-hosted, single user.** A hosted pay tier is far off and does not influence the design.
- **Name: gro** (Swedish for "grow").
- **Term is "module"**, not widget. User-made and editable, so "widget" would wrongly imply prebuilt.

### Grid (step 2)
- **24 columns** on desktop. 36 gives 53px cells at 1920px, too small for an icon plus label. 64 only halves cleanly.
- **12 and 6 columns** for tablet and phone (halving chain), with separate placements per breakpoint. Mobile is not scaled desktop.
- **Half-cell units for x, y, w, h,** 48 per desktop row. Changing units later means migrating every snapshot.
- **Vertical scroll, unlimited rows,** one empty row always at the bottom. A fit-to-screen dashboard would lose modules on short screens, and the empty row is a guaranteed right-click target.
- **Free placement, no compaction.** Modules sit at any `x`, `y` and gaps are allowed. Nothing moves unless the user moves it.
- **Touching is not overlapping.** Modules that share only an edge or corner do not collide. Groups need members to touch, so touching must be allowed.
- **Collision detection now, drop behavior later.** `src/lib/layout.ts` reports overlaps; push, swap or block is decided in step 7.
- **Breakpoint conversion keeps module size.** Tablet and phone layouts keep each module's `w` and `h` in half-cell units (width capped to the row) and reflow them in desktop reading order. Order never changes; the layout is packed from the top. Free placement applies to what the user places, not to auto-generated layouts.
- **Grid component** (`src/lib/Grid.svelte`) measures its own container and takes placements, row units and a snippet to draw each module. It knows nothing about the page, so the folder modal can reuse it.
- **Temporary cell guides** (faint lines) on the grid until the design pass decides empty-area indicators. The page follows the system light or dark setting (`color-scheme`) until themes are decided.
- **Minimum module size is 1 half-cell** (owner's call). Half-cell-wide or half-cell-tall modules are allowed; modules adapt their content to the size they get.
- **Grid fills its container** (at least the visible screen on the page) and grows past it when modules sit lower.
- **Shape layer** (`src/lib/shapes.ts`): a renderer is a pure function from placements and groups to SVG paths in half-cell units; the grid scales them to pixels. `rectangles` is the first renderer. A temporary inset of 0.06 half-cells keeps touching modules visibly separate until the design pass sets the real gap.
- **Dragging refuses occupied spots for now.** A drop that overlaps another module is cancelled and the ghost turns red. Push, swap or block is still decided in step 7. The grid only reports a move (`onplace`); the owner of the placements saves it, so the grid stays reusable.
- **Resize from the bottom-right corner** (handle shows on hover). Snaps to half-cells, minimum 1 half-cell, refuses overlaps like moving does. Moving and resizing report through one callback (`onplace`) with the new placement.
- **Dropping on another module** (owner's call, step 7): no push or swap. Rest the dragged module **partly over** another to merge on that side, or with its **centre over the other's middle** to put it in a folder; the dragged module decides, not the cursor (owner found cursor-based aiming unintuitive). A module only sitting next to another is a normal move. Both arm after resting on the same spot for **300 ms** (owner-tuned); letting go earlier, or anywhere that overlaps, is a **block**. Previews: the edge lights up for merge, the target glows and shrinks slightly for folder, the outline turns red for block.
- **Merge** puts the module against that edge, where it was dragged along it (snapped), kept within the side so the two still share an edge (owner found top/left alignment wrong). If that spot is taken or off the grid, merge is not offered there. Group members are drawn as one joined area (no gap where they touch). A member that no longer touches any other member leaves the group; a group needs two members.
- **A group moves together** (owner's call): dragging any member moves the whole group, keeping its shape; it stops as one at the row edge and is blocked if any member would overlap another module. Resizing still changes one module. Merge and folder drops work for single modules only for now.
- **Whole groups merge and go into folders** (owner's call): a dragged group is aimed by its outline, with the same wait and previews. On an edge it lands against that module keeping its shape (at least one member must touch it) and they all become one group; on the middle it goes into the folder, or into a new folder with that module, keeping its shape and staying a group inside. A group wider than a folder (12 columns) cannot go into one. The group does not shrink while a folder drop is armed (the folder's glow shows it).
- **Group members resize alone** (owner's call). A member that stops touching the rest after a resize leaves the group.
- **Group title** (owner's call): a small tab half above the top edge of the group's top-most, then left-most, member, so it works for any shape and never covers module content (inside the edge when the group is at the top of the grid). It moves with the group. Double-click the tab to edit; Enter saves, Esc cancels, an empty name removes it. Untitled groups show a faint "+ Name" tab only while hovered, rather than double-clicking modules (a bookmark opens on the first click).
- **Folder nesting: two levels** (owner's call). The dashboard holds folders, a folder may hold folders, and a folder inside a folder may not. A drop that would nest deeper (including a folder that already holds folders) shows no folder preview and is a block. Rule in `src/lib/board.ts` (`MAX_DEPTH`, `canNest`).
- **Detach by press and hold** (owner's call): holding a group member still for 500 ms takes it out of its group right away (a gap opens, it wobbles); it can then be dragged alone. Moving before 500 ms drags the whole group. Works on touch too.
- **Snapping is always half-cells** (owner's call): no whole-cell mode and no key to switch. Modules move and resize fluidly with the pointer, unsnapped; only the dashed outline snaps, showing where the module will land or what size it will be. On release the module glides there (180 ms).
- **Dragged modules follow the pointer** (step 7, needed for goo): the module and its shape move with the pointer, unsnapped; the dashed outline shows where it will snap. On release it glides into place (180 ms). A blocked drop glides back.
- **Gooey Max removed** (owner's call, after trying it in the app): it felt like too much. What remains is called **Gooey** (owner's name): the jelly wobble on release, softened to about 3%, switched on or off; `settings.goo` is a boolean. The strings code is gone from `src/` (git history has it); `spikes/goo/` keeps the prototype.
- **(Superseded by the line above) Goo in the app** (`src/lib/goo.ts`, rewritten from the spike, never imported): Gooey Max draws strings from a moving module to every module it touches or comes near, with drips on snapping, a magnet that reconnects, and rounded corners where it overlaps others; after a drop, strings that did not snap fade out. Gooey Light only wobbles on release; Off is plain. Spike values are converted at 40 px per half-cell. Modules of any size: strings attach inside the span two modules share, toward its top or left.
- **Module colour is solid** (`--module-bg` mixed with the page colour). Added for goo; kept because it reads cleaner over the grid lines.
- **Folder modal** (step 7): clicking a folder opens a dialog with the folder's own board: half the page width and 12 columns, so cells are the same size as on the dashboard. Everything works inside (move, resize, merge, folder, detach). Folders inside folders open in the same dialog with a Back button; Esc closes. Uses the native `<dialog>` element.
- **Folders zoom from their tile** (owner's call): opening grows the folder out of its tile, visible from the start (only the first moment fades in), closing (Close, Esc, click outside, dragging a module out) shrinks it back into the tile while fading out; ease in and out, 260 ms. A folder inside a folder zooms its board from its tile, and Back shrinks it back. Follows the system's reduce-motion setting (no zoom); browser tests run that way, plus one test with the zoom.
- **Clicking outside an open folder closes it** (owner's call). Press and release must both be outside, so letting go after dragging a module out does not close it by accident.
- **Drag out of a folder:** dragging a module past the edge of the folder dialog fades the dialog and shows where it would land on the dashboard (centred on the pointer, snapped). Dropping on a free spot moves it to the dashboard and closes the dialog; a taken spot is a block and it stays in the folder. Always lands on the top-level dashboard, even from a nested folder. Merge and folder drops work on the way out too, with the same 300 ms wait and previews as on the dashboard.
- **Boards** (`src/lib/board.ts`): the dashboard and the inside of every folder are the same thing, a board (modules, placements, groups), edited by the same pure rules. Edits inside nested folders are written back up through every level. Folder config now also stores its groups.
- **Folder drop:** onto a folder, the module goes into its first free spot, left to right then row by row (owner's call). Onto any other module, both go into a new folder, side by side, that takes the target's place. Anything wider than a folder (12 columns) is trimmed to fit.
- **Big modules into folders:** a dragged module bigger than the module under the pointer goes into it when the pointer is over its middle, since the big module's own centre is hard to aim. While a folder drop is armed the module shrinks toward the folder's size.
- **Breakpoints** (owner's OK on the proposed defaults): phone below 640 px wide (6 columns), tablet from 640 to 1023 px (12), desktop from 1024 px (24). In `src/lib/layout.ts` (`BREAKPOINTS`).
- **Groups stay together on tablet and phone:** a generated layout moves each group as one block keeping its shape, in reading order; only a group wider than the row is laid out module by module.
- **Tablet and phone layouts are generated until edited:** an empty tablet or phone layout is generated from desktop each time it is shown. The first edit on that screen size stores it, and from then on it is kept. A module added or removed (folder drops, dragging out) is added to or removed from every stored layout; on a layout other than the one being edited it goes below everything else. Groups are checked against the desktop layout only.
- **(Superseded by "Folders are 80% of the screen") Folder modal by screen size:** same cell size as the dashboard everywhere. Desktop: half the width, 12 columns. Tablet: nearly full width, 12 columns (the folder's desktop layout). Phone: nearly full width, 6 columns (the folder's phone layout, generated like the dashboard's).
- **Folders are 80% of the screen** (owner's call): 80% wide and 80% tall with 16 columns on desktop and tablet (the folder's desktop layout is 32 half-cells wide; cells are about 1.2 times the dashboard's on desktop), content scrolls inside. Phones: nearly full screen, 6 columns. Folders made before keep their layout, with 4 more columns of room.
- **Header is a normal module.** No special case in the grid.
- **Cell size from container width,** not `100vw`, to avoid scrollbar overflow.

### Data model (step 3)
- **Modules and placements are separate,** so each breakpoint has its own layout.
- **Bookmark, header and folder are module types.**
- **A folder holds its own mini-dashboard** (modules plus layout), so any module can go in a folder and be rearranged there. Folder opens as a modal, because expanding in place would push the whole grid around.
- **Groups live in `groups[]`,** derived shape, members must touch.
- **Snapshot = full copy with `schemaVersion`.**

### Rendering (step 4)
- **Three layers:** shape, content, interaction.
- **Modules never paint their own backgrounds.** Retrofitting goo later is expensive otherwise.
- **Shape renderer behind an interface,** so rectangles, group outlines and goo are interchangeable.
- **Goo filter can stay on all the time** (spike result, pending the owner's check in their own browser). Headless Chromium held 60 fps with 400 tiles, borders and shadows on, while a tile animated. Turning the filter on only during animations is not needed, and would make shapes visibly jump when it switches.
- **Goo only on movement** (owner's direction, spike v2). Modules that sit next to each other never goo at rest. While a module moves away, a thin slime string stretches between it and its neighbour, anchored toward a corner, thins and snaps. Works side to side, up and down, and corner to corner. The tiles themselves are never filtered, only the string, so borders, gradients and translucency on tiles are no longer affected by goo.
- **Goo string values** (owner-tuned in `spikes/goo/`, 80 px cells): thickness 21 px (about 85% of the slider), anchored 70% of the way toward a corner, softness (blur) 4.5, speed about 20% of the slider. The string grows out of the tiles over the first half cell of distance and shrinks back over the last half cell. If pulled past 0.8 cells it snaps, and the leftover blobs sink back into their tiles within 300 ms.
- **Three goo levels** (owner's call): **Gooey Max** (strings between tiles while moving, magnetic reconnect, rounded corners where a dragged tile overlaps others, plus the jelly wobble on landing), **Gooey Light** (only the jelly wobble when a tile lands), and **Off**. Prototyped in `spikes/goo/`. Stored as `settings.goo`: `'max' | 'light' | 'off'` (SPEC section 4 and the schema).
- **Goo does not force a flat design** (spike result). Flat fills and gradients work; translucency works by fading the whole group; borders and shadows work as a separate pass on the merged outline. Details in `docs/DESIGN.md`.

### Module contract (step 6)
- **Contract** (`src/lib/modules/contract.ts`): each module type declares type, name, version, sizes (minimum and default, optional maximum), a Zod config schema and a Svelte component. Built-ins use the same contract, so the module maker can be a UI over it.
- **A module receives its config and its size** (half-cell units plus pixels) and nothing else. It never paints a background.
- **Data access: config only, for now.** Modules that fetch outside data (weather, feeds) will need a rule for it; decided when the first such module comes.
- **Lifecycle: mounted while visible.** A module inside a closed folder is not mounted at all, so it is paused by definition, with no extra pause API.
- **Registry and validation** (`src/lib/modules/index.ts`): stored modules are checked against their type's config schema when loaded. An unknown type or bad config shows an error in place of the module instead of breaking the page.
- **Built-ins:** header (text that scales with height), bookmark (icon plus title; icon only below one full cell; opens in a new tab), folder (title and count; the modal comes in step 7).
- **Resize respects each module's minimum size** from its manifest.
- **Click versus drag:** a press only becomes a drag after 4 px of movement, and the click after a drag is swallowed. So a click opens a bookmark and a drag never does.

### Module maker (step 8)
- **Two tabs** (owner's call): **Simple**, a form for a ready-made type that writes the module's code, and **Advanced**, where that code can be read and edited. Every user-made module is code, run the same way in a sandbox; the Simple form is a code generator.
- **Editing in Advanced locks the Simple form** (owner's call): it shows "edited in Advanced" with a "Start over from Simple" button that discards the code edits.
- **First Simple types** (owner's call): Note, Link list, Clock, Web embed.
- **(Superseded by "Modules editor", 2026-09-24) The maker is a separate full page** (owner's call, as SPEC says), with a large preview at several sizes.
- **No AI for now** (owner's call). It can be added later on top of the Advanced tab; it needs an API key or a local model.
- **Saving comes first** (owner's call): the maker is built after dashboards are stored, so made modules are not lost on reload.
- **(Superseded by "Just modules") Custom modules hold their own code.**
- **(Superseded by "Advanced runs on the page") Sandbox** (`src/lib/modules/sandbox.ts`, `Custom.svelte`): the code runs in an iframe with `allow-scripts` only: no same-origin, so it cannot reach the dashboard, its storage or cookies. It gets its size as CSS variables `--w`, `--h` and a `gro:size` event. Its background is forced transparent (modules never paint backgrounds).
- **Modules are used directly** (owner's call; replaces an earlier cover-and-forward approach and a double-click "interact mode"): the wheel scrolls inside, text fields take typing, buttons and links work with one click (links are opened by the dashboard in a new tab, only web addresses). A press anywhere else is handed to the dashboard and drags the module. Anything marked `.gro-interactive` in a module's code also stays in the module. Web embeds keep a thin grab strip along the top, because presses inside another site's page never reach the dashboard. On touch, drags that start inside a module go to the module (touch design is still open).
- **Painting inside a folder** works like on the dashboard: the maker gets the folder's place (`in=` folder ids) and saves the new module into it; Save, Cancel and "Edit…" from a folder all return to that folder open (`/?folder=`).
- **(Superseded by "Modules editor", 2026-09-24) Ways into the maker:** paint a rectangle on an empty area of the dashboard and choose "Create module here", or the ✎ button that shows on hover over a custom module. The maker page has a Name, Simple and Advanced tabs, previews at one cell, the real size and wider, and Save or Cancel.

### Saving (step 9)
- **One dashboard, stored whole** as a JSON document in a `dashboards` table (`src/lib/server/dashboards.ts`), served at `/api/dashboard` (GET loads, PUT saves). Checked against the shared schema on the way in and out: invalid data is refused with nothing written, and stored data that fails the check is reported, never silently replaced.
- **Saved automatically** 300 ms after every change, and right away when the page is hidden or closed. If saving fails, a red notice says the last change is only on this page.
- **Starting dashboard** for a new install lives in `src/lib/server/defaults.ts`: since 2026-11-24 the owner's START dashboard (`start.json`) without its Dashboards tile, in the gro theme.
- **Browser tests use their own database** (`data/e2e.db`) and reset it before every test; the reset address only works when `GRO_TEST=1`.

### Just modules (owner's call, after step 9)
- **No built-in versus user-made modules:** every module is the same kind (`type: "module"`, name and code) and folders are the other kind. Header and Bookmark became Simple presets next to Note, Link list, Clock and Web embed; any module opens in the maker ("Edit…" in its menu).
- **Fast path:** a Header or Bookmark whose code was never edited is drawn directly, not in a sandbox, so hundreds of bookmarks stay light. Once edited in Advanced it runs in the sandbox like any module.
- **Simple has no frames, Advanced does** (owner's call): every module set up in the Simple tab (Header, Bookmark, Note, Link list, Clock) is part of the app and drawn directly; a module whose code is edited in Advanced runs in a frame, since that code can be anything. Frames also drag badly in Brave. **Direction:** put as many modules and settings as possible into Simple; Advanced is the escape hatch.
- **Dragged modules are slightly see-through** (owner's call, 85%, to be tuned by eye): content and shape together, while dragged (not resized); solid again over the 180 ms glide.
- **Advanced runs on the page, no frame** (owner's call, replaces the frame for Advanced): its code can reach everything gro can, so the Advanced tab shows a clear warning. Mistakes stay in the module: a style wall (shadow DOM) keeps its CSS in and the page's out; its code runs in its own function (own names; `document.querySelector` looks inside the module); errors at start and in its timers show in the module; its timers and window listeners stop when it goes away. An endless loop can still freeze the page: `?safe` at the end of the address switches Advanced modules off. Code: `src/lib/modules/Advanced.svelte`. If modules are ever shared, shared ones get a frame again. Each preset has a component in `ModuleView`'s `DIRECT`; more modules not made in the maker will be added the same way (owner's plan). In modules on the page, presses in text fields type instead of dragging, and they keep their own right-click menu.
- **Schema version 2** with a migration (`src/lib/migrate.ts`): stored dashboards and snapshots from version 1 are converted on load (header and bookmark into their presets, custom into module), folders included. Checked against a copy of the owner's real data.
- **Modules can save their own values** (`gro.set(key, value)` in module code; `gro.values` and a `gro:values` event to read them). They are kept with the module's preset values and saved like any change. Only text, numbers and yes/no, up to 100 000 characters.
- **Notes are written in directly:** the Note preset is a text area; its text is a saved value, not part of its code, so typing never reloads it. A thin edge stays free for dragging.
- **Presets stay current:** a module that was never edited in Advanced always runs its preset's current code, so improvements to a preset reach modules made earlier (the owner's first notes became typable without being remade).
- **(Superseded: no module has a frame any more) A module with a frame does not move while dragged** (owner's call): its content waits hidden where it was, only its plain shape follows the pointer, and the content shows again at the new spot once it has landed. Brave could not move a frame smoothly (it flickered between the old and new spot); modules drawn directly (Header, Bookmark, folders) move with their content as before. Resizing is unchanged. Replaces giving frames their own drawing layer, which did not help.
- **The ✎ edit button is gone:** on every module it sat where a drag would start; "Edit…" is in the module menu.
- **Web embed preset removed** (owner's call): it stayed buggy while dragged and is not needed. Modules made with it earlier keep working from their saved code.
- **(Superseded by "Modules editor", 2026-09-24) Module menu** shows the module's preset name ("Bookmark", "Clock", or "Module" once hand-edited), its preset's text fields, its name, "Edit…", and Remove. A folder's menu has its title and Remove.

### Keyboard
- **Tab focuses a module** (outline only for keyboard focus). Arrows move it half a cell, its whole group with it; Shift + arrows resize it (not below its minimum); the menu key or Shift+F10 opens its menu. A move onto another module or out of the row is refused. Merge and folder are not on the keyboard. Default picked by Claude.

### Touch (owner's call)
- **A swipe scrolls, a hold picks up:** a quick swipe over a module scrolls the page. Holding still for 0.3 s picks it up (a small lift, 85% see-through); then it drags with the finger (the page stops scrolling), or, let go without moving, its menu opens. Mouse is unchanged.
- **"Take out of group" is in the module menu** (for group members, labelled "Ungroup" since 2026-09-24), since holding on touch opens the menu; with a mouse, holding still still takes it out too.
- **No painting on touch** for now: a swipe on an empty area scrolls. A long press on an empty area still opens the dashboard menu.
- Resizing on touch is not done (the corner handle shows on hover only).

### Menus and snapshots (step 9)
- **(Superseded by "One window for everything", 2026-09-24: the menu is now Add new module / Settings, and all of this lives in the Settings window) Dashboard menu** on right-click on an empty area, or a 500 ms long press on touch: Settings (Gooey), "Snapshot this dashboard" with a name, and the list of earlier snapshots (newest first; click to restore, after a confirmation). It closes on a press outside it or Esc. The temporary Gooey switch is gone.
- **(Superseded by "Modules editor", 2026-09-24) Module menu** on right-click on a module, also inside folders: its fields (header text; bookmark title, web address, icon; folder title; custom module name and "Edit in the maker…"), saved as you type when valid for that module type (otherwise a note, nothing saved), and Remove after a confirmation (a folder says how many modules go with it). The menu has a second copy inside the folder dialog, because a modal dialog makes the rest of the page unclickable.
- **Snapshots** (`src/lib/server/snapshots.ts`, `/api/snapshots`): full copies of the dashboard as sent by the page (so unsaved changes are included), checked against the schema. **Restoring first snapshots the current dashboard** ("Before restoring …"), so a restore can always be undone.
- **Snapshots can be renamed and deleted** (in Settings): ✎ renames in place (Enter saves, Esc cancels), ✕ deletes after a confirmation. Deleting cannot be undone.
- **Browser tests run one at a time** (they share one server and database).

### Module and dashboard settings (owner's calls, 2026-09-23)
- **Per module** (module menu; everything says "follow the dashboard" until changed): **header** on/off with your own text (it doubles as the drag handle, so a note or folder always has something to grab); **background colour** (Surface, Primary, Secondary, none, or your own); **border** size (0–10 px) and colour; **corner radius** (0–40 px); **lock** (cannot be moved or resized by accident); **hide on phone**.
- **Dashboard-wide only** (Look settings), deliberately not per module, to keep the choices few: inner space (0–40 px), shadow or glow, accent colour, see-through (100–0%), and what is there already (palette, own colours, font, tile shape, gooey).
- **Text colour is always automatic** (owner's call): whichever of the palette's **Base** (darkest) or **Text** (brightest) reads better on that module's background. No manual text colour; add one only if a real case looks wrong.
- **A module's radius overrides the dashboard's tile shape** for that module; a single slider cannot express the leaf shape (different corners per side).
- **Folders and notes start with a header strip** (owner's call): they fill their tile, so they need something to grab. (Superseded 2026-09-29: the hint that said how to move a module without its strip is gone; every module moves by its edge.) The folder's accent stripe is gone (it no longer sat at the very top once the frame gave modules their space).
- **Built as one shared frame** (`src/lib/modules/Frame.svelte`, `ModuleLook` in the schema, `tileLook` in `src/lib/theme.ts`): every module gets these settings, and a new module type gets them for free. Only the per-type extras (a bookmark's shape, a clock's seconds) are added type by type. Content keeps clear of the gap between tiles and of rounded corners, so nothing spills over the shape.
- **Then:** go through the settings each module type needs of its own (Bookmark first).
- **(Superseded by "Modules editor", 2026-09-24) Per-module Look lived in the module menu.**

### Modules editor (owner's call, 2026-09-24)
- **One place for a module's settings, not three.** Content fields, per-module Look (header, background, border, corners, lock, hide on phone) and code (Advanced) used to be split across the module menu's quick-edit fields, the module menu's "This module" block, and the maker page. All of it now lives in one editor: the Simple tab has the preset's fields followed by "This module"; Advanced is unchanged. Cancel discards everything; nothing saves until Save.
- **Renamed "the maker" to "Modules":** it is reached the same way whether painting a new module ("Create module here") or editing one ("Edit"), so it needed one name regardless of entry point. "Modules" (plural) because the first thing you see when adding one is the Type list to choose from, not because you are looking at a single module. "Module" stays the term for one (`docs/DECISIONS.md`, Scope and runtime); "Widget" was considered and dropped again, same reasoning as before.
- **Modules is a modal, not a route** (owner's call): same shell as the folder modal (since the same day literally the same component, `src/lib/Modal.svelte`; see "One window for everything") — 80% × 80% of the screen, zooming from the module's tile when editing; a new module has no tile yet, so it just appears. No more navigating away and back (the `?folder=` reopen trick is gone with it).
- **Module menu trimmed to actions:** Edit, Ungroup (group members only), Delete. A folder's menu keeps its title field (folders have no Modules editor) and Delete.
- **A bad web address blocks Save** (was: blocked as you typed, in the old quick-edit menu) with the same message, checked against every `url`-kind field on Save.
- **Two columns, no preview** (owner's call, 2026-09-24): the preset's fields sit beside "This module", so a bookmark's settings are all on one screen without scrolling; the three size previews (one cell, this size, wider) are gone. Advanced gets the full width for its code. Below 800 px the columns stack.
- **A bookmark's letter is the first letter of its name** (owner's call): the "Letter or emoji" field is gone. Letters or emoji saved earlier still show — nothing on an existing dashboard changes — there is just no longer a field to set them.
- **Per-module tile shape:** Follow / Square / Circle (owner's call). Square is the dashboard's own 3 px, so it is a shortcut for the corner slider under it; the slider stays for anything in between. **Circle** is not a pixel radius, so it is stored as `radius: "circle"` and asks the shape layer for more corner than any tile has — that layer already cuts every corner to half the tile, so a square tile comes out a circle and a long one a pill, at any size. The corner slider hides while Circle is chosen, having nothing to say about it, and `Frame` caps the room it keeps for corners so a circular tile does not eat its own content.

### Bookmark icons (owner's call, 2026-09-23)
- **Simple Icons first, then the site's own, then the letter.** Simple Icons is free for any use (CC0), about 3,300 brand logos, one colour, so a logo takes the tile's text colour and suits every palette. The brand name is guessed from the address (`kit.svelte.dev` → `svelte`). When there is no logo, gro reads the site's page for the icon it declares (the dark-background one when the tile is dark), else `/favicon.ico`.
- **Noun Project and Flaticon were left out:** both need an account and a key, and their licences want visible attribution beside each icon.
- **Fetched once and kept** in the same SQLite file as the dashboard (`icons` table, `src/lib/server/icons.ts`), served from `/api/icon`, asked again at most once a week, behind the kept copy (2026-10-28: the owner saw folders wait up to 5 seconds for icons, the week-old ones being fetched again before answering; now the kept icon answers at once, and several tiles asking for one icon cause one look-up). So icons appear at once, work offline, and nothing about the bookmarks leaves the machine except asking those sites.
- **Asked once per site in the browser too** (`iconUrl` in `src/lib/modules/icons.ts`): a picture that fails to load would re-render a module in the middle of a drag, which made drags flaky in the browser tests.
- **Browser tests never fetch icons** (`GRO_TEST=1` makes `/api/icon` answer "none"), so they stay offline and the letter is drawn.
- **A bookmark's own settings:** icon (the site's own or a letter), icon shape (like the tile, circle, pad), icon size (10–60% of the tile), show the name, and open in a new tab or this one.

### Outside data (owner's call, 2026-09-23)
- **Modules never fetch the internet themselves; gro's server fetches for them** (`src/lib/server/fetcher.ts`, `/api/data?url=…&ttl=…`). Reasons: many sites refuse requests coming from a page, keys stay off the page, and several modules share one answer.
- **Rules:** https only, no username or password in the address, no local or private addresses (this machine, the home network, link-local, `.local`), at most one fetch per address per 60 s (cached), 8 s and 512 KB limits. An older answer is served when the site is unreachable. Known gap (`ponytail:`): a name that resolves to a private address still gets through (DNS rebinding); fix that before gro is ever exposed to other people.
- **In Simple:** the Weather preset (Open-Meteo: free, no key, no sign-up), drawn directly. In Advanced: `gro.fetch(url, ttl)` returns the parsed answer.
- **Keys** (for services that need one) are not built yet: they will be a setting on the server side, never in module code.

### One window for everything (owner's call, 2026-09-24)
- **One `Modal` shell** (`src/lib/Modal.svelte`), used by the folder's board, Modules and Settings. It owns the size (80% x 80%, nearly full on phones), the panel look, the grow-out-of-its-tile animation (`src/lib/zoom.ts`) and the ways out: the close button, Esc, a click outside. The size and the feel are now set once and every window follows; before this they only matched because all three were plain `dialog` elements in one file, which meant they could not be told apart either.
- **What each window passes in:** its title, the tile it belongs to (left out when there is none to grow from, so the window simply appears), whether it is dimmed (the folder, while a module is dragged out of it), and anything extra for the title row (the folder's Back button).
- **Settings is a window, not a menu** (owner's call): the dashboard's look and its snapshots moved out of the right-click menu into `src/lib/Settings.svelte`, in two columns. The palette and the snapshot list were cramped in a 300 px popover.
- **The menu on an empty area is two choices:** "Add new module" and "Settings". It is the way in, not the place the work happens — same as a module's menu (Edit / Ungroup / Delete).
- **"Add new module"** puts a default-sized module (2 x 2 cells) where the menu was opened, or straight down from there when a whole module does not fit (`freeSpot` in `src/lib/layout.ts`, tested). Painting a rectangle is still there for choosing the size by hand.
- **The menu works inside a folder too** now, so a module can be added to a folder without painting. It was only ever wired to a module before.

### Name and header are one field (owner's call, 2026-09-28)
- **One Name field** in Modules, shown in the header strip. Header text was a second field doing the same job; it is gone. Name may be left empty: the placeholder shows the automatic name (a bookmark's title, a note's text, a header's text, or the kind). Stored modules keep working: an old header text becomes the Name when the module is next edited, and a name that was only the kind ("Note", filled in automatically before) counts as empty. Rule in `moduleName` (`src/lib/modules/index.ts`).
- **A tile's own background is set in Modules** (owner's call), not in Settings.

### Look details (owner's calls, 2026-09-28)
- **Three more palettes:** Matador, Brandy, Boudoir.
- **Text size** in Settings, 80 to 150 %, stored as `look.text`. Every fixed text size follows it (`--text-scale`); text that grows with its tile (clock, note, header) already sizes itself.
- **"Depth" is called "Depth Shadow"** in Settings.
- **Colour swatches are circles** everywhere (palette previews, own colours, colour pickers), one size (`--swatch`, 22 px) in both windows; the own-colour pickers in Settings are bigger.
- **Background choices show their colour** under Tile, Primary and Secondary in Modules.
- **Bookmark icons never have a background** (owner's call, 2026-09-28): the tile is the icon's background. Icon shape is gone.
- **Folder tiles show icons:** a bookmark inside a folder shows its site's icon in the folder's preview, instead of its letter. (Claude's reading of "let folder tiles have icons"; the other reading, a chosen icon for the folder itself, was not built.)

### Settings: a Tiles section; border is dashboard-wide (owner's call, 2026-09-28)
- **Settings has two parts:** Look (palette, own colours, font, text size, accent, blur, Gooey) and **Tiles** (tile shape, depth shadow, inner space, border, solid).
- **Border moved from Modules to Settings:** one border size and colour for every tile (`look.border`, `look.borderColour`). Borders set on single modules before are dropped when loaded.

### Modules window tidy (owner's calls, 2026-09-28)
- **A bookmark's Name is its title:** the separate Title field is gone. Old titles become the Name when the bookmark is next edited.
- **Controls follow DESIGN.md "Controls":** on/off is a switch, two or three short choices are a segmented picker (Icon, Open in, Degrees, Text size, Align, Show as, Language), colours are circles. One shared segmented picker, so Settings and Modules match in size.
- **Background is picked from the colours themselves:** a row of circles (Tile, Primary, Secondary, None, Own), the chosen one ringed and its word in bold.

### One Show switch (owner's call, 2026-09-28)
- **"Show" sits right after the Name** in Modules and means "show the name on the tile". A bookmark shows it under its icon; any other module shows it in a header strip along its top. The separate "Header strip" and "Show the name" switches are gone.
- The header strip is not needed to move a module: any module can be moved by pressing its edge (or holding it on touch). It only shows the name.

### Settings and Modules, sorted (owner's call, 2026-09-28)
- **No per-module overrides** for depth, inner space, see-through, accent or border: those are the dashboard's, set in Settings. A module sets only its own content, name, background, tile shape and corners, lock and hide on phone.
- **Accent stays** (owner's call).

### Accent has two jobs (owner's pick, 2026-09-28)
- **"You're touching this" on the dashboard:** a ring in the Accent colour around the tile under the pointer or with keyboard focus (drawn on the tile's own outline, so circles and groups ring correctly), and the drop outline, merge and folder previews.
- **"Chosen / on" in windows:** switches when on, slider fill, the ring around the chosen Background and palette. Chosen words stay bold, so it never shows by colour alone.
- One rule works it out (`accentOn` in `theme.ts`): the colour Accent asks for (Auto: Primary, else Secondary) when it reaches 3:1 on what it sits on, else the text colour. Not picked: a highlight inside each module (suggestion B).

### Hover and icon dragging (owner's calls, 2026-09-28)
- **Settings → Tiles → Hover: Outline or Zoom.** Outline rings the tile under the pointer in the Accent colour; Zoom grows it 2 px on each side instead. Only tiles that do something when clicked react (owner's call): bookmarks and folders, so far. Keyboard focus always rings, on any tile. A clickable group member rings even on Zoom, because grown alone it would break the group's joined outline.
- **A bookmark can be dragged by its icon:** pictures inside modules no longer start the browser's own picture drag, which had been cancelling the move.

### Link list removed (owner's call, 2026-09-28)
- **No Link list preset:** links go in a folder, or bookmark tiles joined into a group. Link lists made before keep working as hand-made (Advanced) modules, since every module keeps its own code.

### No decorative lines (owner's call, 2026-09-28)
- **Gone:** the outline around windows and menus, the line under window titles, dividers between sections, outlines around segmented pickers, tabs and colour circles, and the automatic thin edge on tiles that hardly stand out from the page (Matador). A tile gets a line only from the Border setting.
- **Kept:** text fields and outline buttons (Cancel), which need an edge to look like something to type in or press; the divider in the right-click menu.
- **Trade-off:** a colour circle the same colour as the window (Matador's Tile) is hard to see.

### Shades instead of lines; Modules in one column (owner's calls, 2026-09-28)
- **Tonal layers** (`layers` in `theme.ts`): page, window a step lighter, section cards slightly darker than the window (owner's call), or slightly lighter when the window is too dark for darker to show (Matador, Séance; any own palette that dark too; `SHADE_STEP`), wells (fields, pickers, type buttons) darker again. Buttons are tinted fills, fields are wells: no outlines anywhere.
- **Colour circles are beads** (`--bead`): a faint light rim and a small shadow, so a colour never vanishes into the shade behind it, whatever the palette.
- **Palette previews:** all five colours as bead circles (a pill in the palette's own Base was tried: it hid the Base colour).
- **Modules window:** one column, half as wide as Settings (40% of the screen, at least 480 px) and only as tall as it needs. Cards in order: Type (icons); Name and Show with the type's own settings (named once the type is chosen, owner's call); Tile (was "This module"). Cancel and Save at the bottom; a small Advanced button bottom left replaces the Simple / Advanced tabs.
- **Settings:** Look, Tiles and Snapshots as cards.

### Bookmark settings, round 2 (owner's calls, 2026-09-28)
- **Icon colour:** Auto or your own. Auto is white while white reads on the tile (3:1), else almost black (`iconColourOn` in `theme.ts`). Used for brand logos and letters; a site's own picture and your own picture keep their colours.
- **Your own icon:** Icon → Picture, from a web address (gro's server fetches it, `/api/picture`, same rules as all outside fetches) or a file. It is shrunk to at most 128 px and kept in the module, so it is never fetched again and works offline. An icon set comes later.
- **Name:** under the icon, centred (already so); other module types decide their own later.
- **Web address:** shown under the icon only when the Name is empty (already so); no separate address line.

### Greyed, not hidden; windows named after the kind (owner's calls, 2026-09-28)
- **Icon choices:** Site's / File / URL (owner's call; Letter removed, though a site with no icon still shows its letter). Choosing File opens the computer's file picker at once (choose File again to change the picture); the address box with Get always shows, usable only for URL. Icon colour is greyed out while File or URL is chosen. Old bookmarks set to Letter open as Site's. A setting that does not apply right now is greyed out rather than hidden (`active` on a field in `simple.ts`).
- **The Modules window's title is the kind in it:** Header, Bookmark, Note, Clock, Weather, or Module once its code is hand-edited.

### Status dots and name size (owner's calls, 2026-09-28)
- **Settings → Tiles → "Status dots"** (was "Show bookmark status dots on hover") (off by default). Pointing at a bookmark makes gro's server check its site (`/api/status`, a HEAD request, any answer below 500 counts as up), at most once a minute per address; only yes or no comes back. A green or red dot shows in the tile's upper left while the pointer is on it; its tooltip says it in words.
- **The dot's green and red are fixed colours** in `theme.ts`, the one exception to "colours come from the palette": they mean up and down whatever the palette.
- **Home-network and plain http addresses stay refused** for every fetch gro's server makes, status dots and icons included (owner's call, 2026-09-28): such bookmarks get no dot and show a letter. Opening them is not affected (the browser does that). Loosening it for yes/no status and icons only was offered and declined for now; revisit if needed once gro runs at home.
- **Name size:** a px slider (8 to 24, default 11) in Bookmark > Edit, greyed out while Show is off. It follows the Text size setting too.

### Browser extension (owner's call, 2026-09-29)
- **A small Brave (Chrome) extension, in `extension/`:** right-click a page → **gro bookmark** → Dashboard or a folder (a folder holding folders becomes a submenu with "Save here" first); and its toolbar button lists the same places. The bookmark goes in the first free spot there (`addAt` in `board.ts`), named with the page's title.
- **Installed "unpacked", no store** (owner's pick for now; the Chrome Web Store would allow a one-click Install button, for a $5 fee and a review per update, worth it once others use gro). Settings → Browser extension has **Download extension** and three steps. A web page may not install an extension or open `brave://extensions`, so this is as short as it gets without the store.
- **gro's address is written into the download** (`/api/extension?origin=`, from the address the browser uses), so the extension needs no setting up; if gro moves, download it again. It is allowed to reach only that address.
- **New routes:** `/api/places` (the dashboard and every folder), `/api/bookmark` (save one), `/api/extension` (the zip, made by `src/lib/server/zip.ts`, no library). Another website cannot call `/api/bookmark`: the browser refuses a JSON request from elsewhere unless gro allows it, and it does not.
- **The open gro page picks up outside changes** when its tab is shown or focused again, unless it has an unsaved change or a window open.
- The menu refreshes from gro every minute and when the browser starts, so new folders show up by themselves.
- **Owner confirmed it works in Brave** (2026-09-29), loaded from `~/gro-extension`.

### More icons (owner's calls, 2026-09-29)
- **Four sets to pick a bookmark's icon from** (Icon → **Icon**, beside Site's / File / URL): **Lucide** (about 2,100 line icons, ISC), **Phosphor** (about 1,500 in six styles: thin, light, regular, bold, fill, duotone; MIT), **brand logos** (Simple Icons, about 3,400, CC0) and **app icons** (Dashboard Icons, 3,358, Apache 2.0).
- **Lucide, Phosphor and brand logos are installed** (npm packages, about 73 MB in `node_modules`, kept in the Docker image). **App icons are not:** gro keeps only their names (`src/lib/server/dashboard-icons.json`, refreshed with `node scripts/dashboard-icons.mjs`), and each picture is fetched from jsDelivr when shown or picked (owner's pick: all of them, fetched when picked, rather than a stored subset). Browsing app icons needs the internet.
- **A picked icon is stored inside the bookmark** (SVG as it is; an app's PNG shrunk to 128 px), so it works offline and survives a set's update. One-colour icons (Lucide, Phosphor, brand logos) are painted in the icon colour; app icons keep their own colours.
- **Search** runs on gro's server over names and tags, exact names first (`src/lib/server/iconsets.ts`, `/api/icons`). The picker has a set filter and a Phosphor style.
- **Segmented pickers now take up to four short choices** (DESIGN, Controls), for Site's / Icon / File / URL.

### Panel, and app modules (owner's calls, 2026-09-29)
- **Panel** (planned; SPEC changed with the owner's OK): a module that holds other modules as parts in one shared tile, so a "header" is built from parts (a title, Search, Settings…) and any part also works alone. Named Panel because it suggests no shape (a bar, a square, a column). **Flow**: parts in a row that wraps, dragged into any order, aligned left / centre / right / spread; resizing the Panel rearranges them. **Any module can go in except a Panel.** Parts take the Panel's tile. Every module gets a compact form (types without one shrink). Search and Note grow out of the Panel's outline, an SVG morph of about 250 ms (none with reduce motion); nothing else moves while one is open. Groups versus Panels: to decide later.
- **Built (2026-09-29):** a Panel is made in Modules (Type → Panel; "Parts sit": Left / Centre / Right / Spread). A module dropped on its middle (resting, as for a folder) becomes its last part; a whole group goes in together. Parts are dragged to another place in the row, or out onto the board (a tile again, with its own settings, first free spot from where it was let go). Sizes: a slot is 4 half-cells or the Panel's height if less; Clock and Weather want two slots; Header, Search and Note grow into the room left. A Panel is a module with the Panel preset, its parts kept in its config (`parts`), not a new `type` (less new code: naming, look, Edit and saving already work). A Panel stays a Panel when edited, and a module cannot become one (its parts would be lost). Not yet: folders in a Panel, editing a part in place (take it out, edit, put it back), dragging parts on touch, parts in Search results.
- **Compact forms and growing out (2026-09-29):** a Note under 90 px wide or 60 px tall shows its first line; Search under 140 px wide is a magnifier. Clicked, they grow out (`GrowOut.svelte`): an SVG rounded rectangle in the tile's own colour morphs from the small spot to the full size (250 ms, ease in and out; the content fades in over the last part), to the right and down unless the screen ends. It floats over everything, so nothing moves; Esc or a click outside pulls it back. With reduce motion it just appears. The animation is finished by the clock if the browser holds it back (a tab in the background), so the note or field is always usable. Bookmark, Settings, Clock and Header already adapted to small spots.
- **Header's own settings (done, 2026-09-29):** its text is the Name (the Text field is gone; old texts become the Name when next edited), and Show shows or hides it (no header strip on a Header). Text size Auto (fills the height, as before) or Fixed (10 to 120 px, follows Text size). Align Left / Centre / Right. Weight Regular / Bold / Black. Text colour Auto (the tile's text colour) or own. Font: As dashboard or any bundled font. Live words: {greeting} (Good morning / afternoon / evening / night), {date} (Monday 29 September), {time} (14:05), kept up to date (`src/lib/livetext.ts`).
- **Order:** Search and Settings as modules (done); the Panel with flow, adding and taking out (done); compact forms and growing out (done); reordering inside, compact forms and the grow animation; then Header's own settings (text is the Name, size, align, weight, colour, own font, live text such as {greeting} and {date}), agreed 2026-09-29.
- **Search** (done): bookmarks first, then modules, then the web (Brave by default; DuckDuckGo, Google or Startpage in its settings). Enter takes the first match, arrow keys move. A bookmark opens; a module is shown (its folders opened, a ring flashes in the Accent colour); a folder opens. Search and Settings themselves are never found. On a small tile it is a magnifier that opens the same box.
- **Settings as a module** (done): a button that opens the Settings window.
- **App modules:** Search and Settings get the whole dashboard and a few page actions (`src/lib/app.ts`), unlike other modules, which see only their own settings.

### Saving a big dashboard (bug, 2026-09-29)
- **Saves over 64 KB failed** with "Not saved: the server cannot be reached": the browser refuses `keepalive` requests over 64 KB, and a dashboard with a few picture icons passes that. Now only saves under 60 KB ask for `keepalive` (which lets a save finish while the page closes); bigger ones are ordinary requests. A browser test covers it.
- Pictures kept inside bookmarks make the dashboard grow (one was 38 KB). If it gets heavy, keep pictures separately (TODO).

### Header is now Text (owner's call, 2026-09-29)
- **The Header module is called Text** now: with Panels, a Panel is what makes a header, and Text is the big-text building block (alone or in a Panel). Its settings and live words stay. Its id stays `header`, so stored modules need no change.

### Blur and Gooey are sliders (owner's call, 2026-09-30)
- **Blur** 0 to 20 px (was on/off; on was 8 px) and **Gooey** 0 to 30 % in steps of 1 (owner's call: 30 is the most; was on/off, on is now 20; 50 is the 3% stretch Gooey always had, so 30 is 1.8%). In Settings → Look, named just Blur and Gooey, each with a small line under it ("Blur behind menus and folders", "Wobble when a module is let go"). Saved on/off values become 8 / 0 and 50 / 0 when loaded, so no migration.
- Every slider in Settings is one width (170 px), so they line up.
- **Settings, right column:** Browser extension, then Snapshots, then a small **About** button that opens a card with gro's version, what it is, and credits (owner's call; the button is Claude's placement, under Snapshots).
- **Scrollbars** everywhere: 6 px, a rounded thumb in faded text colour, no track, no arrows.

### Growing out as an arm; icons in a thin Panel (owner's calls, 2026-09-30)
- **A small Search grows out as an arm of its tile:** as thick as a Search field (54 px: the 38 px field and 8 px around it, less on a lower tile), level with the magnifier, starting from the tile's left edge (the Panel's, for a part) and at least 320 px long. It was as tall as the part's slot (about 145 px in a tall Panel).
- **Nothing that grows out has a shadow** (Search and Note): it is the tile growing, in the tile's own colour, so where it overlaps the tile it simply joins it.
- **The Settings icon is 80% as tall as a Search field** (30 of 38 px, less on a lower or narrower tile) when the word Settings does not show, so a thin Panel no longer shrinks it (38 felt too big).
- **The joint curves into the tile:** where the arm leaves the tile, a small inward curve (10 px) above and below it, faded in as the arm grows; only where the tile reaches past the arm.
- **Thin targets are all middle:** dropping onto a module or Panel, "the middle" is the middle half of each side but never less than a whole cell of it, so a Panel one cell tall takes a module wherever the pointer is on it (before, only a band about 33 px tall did, and elsewhere became a merge). Targets 2 cells and bigger are unchanged. Rule in `dropIntent` (`src/lib/layout.ts`, tested).

### Panel zones (owner's calls, 2026-09-30)
- **Three zones along the Panel's long side:** start, middle, end (left / middle / right on a wide Panel, top / middle / bottom on a tall one: taller than wide). Where a part is dropped decides its zone (the Panel's thirds), from the board or dragged inside; while a part is dragged the thirds show faintly, the one it would land in in the Accent colour. The middle is truly centred (both sides take equal room when it has parts). Example: one part left, two in the middle, one right.
- **"Parts sit" (Left / Centre / Right / Spread) is gone;** one picker remains, **Short side:** Top · Left / Middle / Bottom · Right, placing parts across the Panel (Middle by default). Old Panels keep their look: Left, Centre, Right put every part in that zone; Spread puts the first part at the start, the last at the end, the rest in the middle. Zones are kept per part in the Panel's config (`zones`).
- **Slots follow the short side:** a slot is a square as thick as the Panel (1 to 2 cells), so a tall narrow Panel no longer gets slots 2 cells tall. In a tall Panel every part is one slot and only a Note stretches (down); Text and Search do not.
- **A zone is at least as long as its parts** (each part's slot length is its minimum), so parts no longer squeeze into one another or wrap off the Panel.

### Panels removed (owner's call, 2026-10-01)
- **No Panels any more:** they did not turn out the way the owner thought they would. The Panel preset, its drawing, its parts and zones are gone from the code (git history has them, up to commit f3b9eba).
- **Nothing on a dashboard is lost:** when a dashboard or snapshot is loaded, each Panel is taken apart and its parts become tiles of their own (2 x 2 cells) at the Panel's spot, or the first free spot straight down from there, folders included (`unpackPanels` in `src/lib/migrate.ts`, tested). An empty tablet or phone layout stays empty (generated from desktop).
- **Kept, since they work on any tile:** a small Search or Note growing out (Search as a field-thick arm, no shadow; the curved joint shows where a tile reaches past the arm), the Settings icon sized to a Search field, and thin drop targets being all middle.
- Superseded by this: the Panel entries above ("Panel, and app modules", "Panel zones", the Panel parts of "Growing out as an arm"), and the open questions about Panels.

### Gap, saved palettes, Folder in Modules, grouped Search (owner's calls, 2026-10-01)
- **Gap** in Settings → Tiles: the space between tiles, 0 to 20 px (5 by default, as before), on the dashboard and in folders alike (one setting; `look.gap`).
- **Saved palettes** in Settings → Look, under Own colours: the colours in use (a built-in palette or own colours) are saved under a name; a dropdown loads one (as own colours) and shows which saved one is in use; a bin beside it deletes it after a confirmation. Saving under a name that exists replaces it. Kept with the dashboard (`settings.palettes`).
- **Folder is a Type in Modules** when adding a new module (not when editing, and not inside a folder that is itself in a folder, the nesting limit). It has a Name and the Tile settings; Save makes an empty folder where the module would have gone. Dropping modules onto one another still makes folders too.
- **A small Search in a group** grows out where its row of joined tiles ends, so the curved joint is at the group's edge, not at the Search's own. Tiles count as joined when they touch (so with Gap 0, tiles that merely touch count too, which is how they look). No curve when the bar ends inside the group.

### Edit group; no "+ Name" tab; curves that fit (owner's calls, 2026-10-01)
- **Edit group** in a grouped module's menu (Edit / Edit group / Ungroup / Delete) opens a window titled Group: **Name** (shown as the tab on the group's top edge; empty for none), **Background** for the whole group (Each own, Tile, Primary, Secondary, None, Own) and **Tile shape / Corners** (Follow, Square, Circle, 0–40 px) over each member's own; **Ungroup all** bottom left. Nothing changes until Save. Stored on the group (`look`); members keep their own look underneath and get it back when ungrouped.
- **The faint "+ Name" tab on hovered untitled groups is gone** (it only worked on a double-click). A named group still shows its tab; double-clicking it still renames.
- **Modules and Edit group share one piece for a tile's colour and shape** (`src/lib/modules/TileFields.svelte`); the colour circles' styles are shared (`+layout.svelte`).
- **The curves where a small Search grows out fit the room:** each is up to 14 px, less when the tile has less room beside the bar (drawn from 3 px), and the bar gets thinner on a short tile (down to 40 px) to leave room. Before, a curve needing 10 px was left out entirely when the tile had 8.
- **Also in Edit group** (owner said yes to all four): **Border** (0–10 px and a colour, worked out from the tiles until one is picked) as one line around the whole group: each member's outline is drawn twice as wide under every tile, so only the outside shows and nothing between members; it replaces the dashboard's border on those tiles. **Gap between members:** drawn as separate tiles with the dashboard's Gap, still one group that moves together. **Lock in place** and **Hide on phone** for every member (on top of each one's own).
- The on/off switch style is shared now (`+layout.svelte`), not copied into each window.

### Corners, background picture, grid dots, folder room (owner's calls, 2026-10-01)
- **Tile shape is one Corners slider** (Settings → Tiles, 0 to 40 px, `look.corners`). A stored shape becomes its corners when loaded: Square 3, Rounded 12, Round 24, Leaf 18 (Leaf's two sizes are gone). A module's own Follow / Square / Circle stays.
- **Background picture** (Settings → Look): Choose file (shrunk in the browser to at most 2560 px wide, JPEG) or a web address (fetched by gro's server, same rules as every outside fetch, up to 10 MB). Kept in the SQLite file (`pictures` table, `/api/background`), not in the dashboard, so saves stay small; the dashboard keeps only when it was set (`look.picture`), which also makes the browser fetch a new one fresh. **Dim** (0 to 90 %, 30 by default) lays the Base colour over it so text stays readable. The bin removes it. Snapshots keep the setting but not the picture itself (one picture at a time).
- **Grid dots** on or off (Settings → Look, `look.dots`, on by default), on the page and in folders.
- **The folder window's board has 12 px of room on the left, right and bottom**, like the title row above.

### Solid per tile and group; every window grows out (owner's calls, 2026-10-01)
- **Solid in Modules and Edit group** (0 to 100 %, under Corners; "as set" follows Settings until moved, **As set** puts it back). A group's Solid applies to every member. Members drawn joined always share one Solid (the group's, else the dashboard's): each tile is now its own see-through layer, and joined members overlap a hair where they meet, which would show as a darker line if each were see-through alone, so a joined group is one layer. In Modules, a grouped tile's own Solid is greyed out with why whenever its group decides (joined, or the group's Solid set); owner kept it shared rather than one Solid per member.
- **Every window grows out of where it was opened from** (owner's rule, written into DESIGN, Motion): Edit group from the group, Settings from the Settings module's tile or the menu item pressed, a new module from the menu item pressed. `Modal.svelte` remembers the last press and uses it when it is given no tile, so a new window does this without being told.

### Automatic snapshots (owner's call, 2026-10-01)
- **Settings → Snapshots → Automatic: Off, Daily, Weekly or Monthly** (Weekly by default, owner's call; `settings.autoSnapshots`). Named "Automatic, 1 October 2026". Only the newest 7 automatic ones are kept; snapshots made by hand are never removed (automatic ones are marked in the database, column `auto`).
- **No timer:** taken when the dashboard is opened or saved and one is due (1, 7 or 30 days since the last automatic one), of what was stored before. While gro is not used nothing changes, so nothing is missed. Not taken under `GRO_TEST` (the browser tests count snapshots); unit tests cover it.
- **Export vs snapshots** (explained to the owner): snapshots live inside gro's database file and go with it; an export is a file kept elsewhere and loaded into any gro.
- **Export and import** (built, owner's call): Settings → Snapshots → Backup file: **Export** downloads `gro-YYYY-MM-DD.json` with the dashboard, every snapshot (automatic ones still marked) and the background picture; **Import** loads one after a confirmation: the current dashboard is snapshotted first ("Before importing a file"), the file's snapshots are added (ones already here are left alone, damaged ones skipped), its picture is used. Not a gro export: refused, nothing changed (`src/lib/server/backup.ts`, `/api/backup`).
- **Requests up to 40 MB** (`BODY_SIZE_LIMIT=40M` in `pnpm start` and the Dockerfile): the production server refuses bodies over 512 KB by default, which a backup file or a background picture can pass. `pnpm dev` has no such limit.
- Browser tests take `E2E_PORT` when port 3000 is busy (default 3000).

### Group snap switch (owner's call, 2026-10-01)
- **Settings → Tiles → Group snap** (on by default, `look.groupSnap`): off, a module rested on another's edge never joins it in a group (no merge preview; overlapping is a block, touching is a plain move), on the dashboard and when dragging out of a folder. Folders by dropping on a middle still work. Groups made before stay groups.

### Duplicate (owner's call, 2026-10-01)
- **Right-click → Duplicate**, just above Delete (modules and folders): a copy right beside it, or the first free spot straight down from there, on the same board; not in the original's group. A folder is copied with everything in it, under new ids. No "copy into a folder": the copy is dragged in. Rule: `duplicate` in `board.ts` (tested).
- Module menu: **Edit / Edit group / Ungroup / Duplicate / Delete**.

### Flow folders (owner's call, 2026-10-01)
- **Arrange: Free / Flow** in the folder window's title row (`arrange` on the folder; Free by default). In **Flow** the tiles arrange themselves: in reading order they fill rows left to right and wrap; a **Text** tile (a section heading) starts a new row, takes the whole row, and gets one half-cell of space above it. A short row stays short, so the next heading starts below it. Sizes are kept.
- **Dragging in a Flow folder:** the tile goes where its centre is in the order (after every row above it, after tiles on its row whose middle is left of it) and the others glide to their new places while dragging (180 ms, like a dropped tile; owner's call); let go and it stays there. No groups and no folder drops inside a Flow folder (tiles move under the pointer). Dragging out onto the dashboard works as before.
- **Kept packed:** anything that changes a Flow folder (adding, Duplicate, deleting, resizing, a module dropped in) is packed again and stored packed. (Bug, fixed the same day: the check compared the stored list with the packed one in order; after a drag the orders differ, so it stored again and again and froze the page. It now compares tile by tile.) The dashboard stays free placement.
- **Not built:** sections side by side (every heading takes the full row); a Text that is not meant as a heading still starts a new row.
- Rule: `flow` in `layout.ts` (tested).

### Note's own settings (owner's calls, 2026-10-01)
- **Show as: Text / Checklist.** Checklist: each line with something on it is an item with a tick box; a ticked item is kept in the text as "[x] " at its start and shown struck through; **Clear ticked** removes the ticked lines. Click an item's words to write the whole list as text.
- **The look Text has:** Text size one slider, 8 to 34 px, 16 by default (owner's call: Small / Medium / Large, which followed the tile, are gone; old notes show at 16 px); Align; Weight; Text colour (Auto or own); Font.
- **A Note's Name is centred on a band** a little brighter than the tile (white at 9 % over it), inside the tile's edge and under its top corners (owner's call). Content shading, like a field; the tile itself is still drawn by the shape layer. A 2 px line under the band in the tile's Accent colour (owner's call: an exception to "no decorative lines").
- **A Note's Name in its header strip is 18 px** (other types keep 11 px; `nameSize` on `Frame`). Sliders in Modules are a little longer (up to 300 px).
- **Line spacing** Tight / Normal / Loose, and **Spellcheck** on or off.
- **Links and bold (while not writing)**, on by default: a note with a web address or `**words**` in it shows them as links and bold until clicked; a click on a link opens it, a click anywhere else writes. A note with neither is written in straight away, as before. The text is escaped first, so nothing typed in a note can run (`src/lib/modules/notetext.ts`, tested).

### Clock's own settings (owner's calls, 2026-10-01)
- **Show as: Digital / Analogue.** Analogue: a round face with 12 marks and hands in the tile's text colour, the seconds hand (when Show seconds is on) in the tile's Accent colour; as big as the tile allows over the line under it.
- **Time zone:** Local (this computer) or any of the browser's time zones; when one is set its place name shows under the time ("New York").
- **Date:** Long (Thursday 1 October) / Short (Thu 1 Oct) / Numeric (2026-10-01), greyed out while Show date is off. Date and place share one line under the time, joined by " · "; that line shrinks to fit the tile's width rather than being cut off. (A Week number setting was built and removed the same day, owner's call.)
- **The look Text has:** Text size Auto (fills the tile, as before) or Fixed (10 to 120 px), Align, Weight, Text colour, Font. 24-hour, size and weight are greyed out for Analogue.
- Rules in `src/lib/modules/clocktime.ts` (tested).

### Weather's own settings (owner's calls, 2026-10-01)
- **Details**, each a switch (off by default): Feels like, Wind speed, Rain chance (today's highest), Humidity, Sunrise and sunset; shown small under the place, in the faded colour.
- **Days ahead** 0 to 7 (4 by default; the old on/off became 4 or 0) and **Hours** 0 to 12 (the next hours from the current one, a row above the days); as many as the tile has room for.
- **Language** English / Swedish (the weather's words, day names, details) and **Wind** in m/s, km/h or mph.
- **Look:** Icon size (10 to 60 % of the tile, 28 as before), Align, Text colour, Font.
- One request still covers all of it (Open-Meteo, through gro's server, kept 15 minutes); `src/lib/modules/weather.ts` (tested).

### Text, round 2 (owner's calls, 2026-10-01)
- **Wrap onto more lines** (a switch; off: one line ending in "…", as before) and **Vertical**: Top / Middle / Bottom.
- **Case:** As typed / CAPITALS / lower (only how it looks; the Name stays as typed), and **Letter spacing** -10 to 40 % of the size (-3 as before).
- **More live words:** {day} (Thursday), {week} (ISO week, 40), {year} (2026) and {name}, from **Your name** in Settings → Look (`look.yourName`; reaches Text through `app.ts`). The hint under the Name lists them all.

### Search's own settings (owner's calls, 2026-10-01)
- **Shortcut:** / or Ctrl+K jumps into the field (a small Search grows out), unless you are typing somewhere else or a window is open; on by default. With several Searches, the first one put on the page with Shortcut on takes it.
- **What it searches:** Find bookmarks / Find modules / Search the web, each a switch, and **How many of each** (1 to 12, 6 as before).
- **Own address** as a search engine (e.g. a home SearXNG): %s is where the words go, or `?q=` is added; anything but an http(s) address falls back to Brave. **Web results open in** a new tab or this one.
- **Look:** Placeholder (Search), Shape Round / Square, Text size 10 to 24 px.

### SPEC kept in sync (owner's standing OK, 2026-10-02)
- SPEC.md is updated with each change it describes, without asking each time; the summary names the edit. Asking first only when a change goes against what SPEC says.

### Fonts
- **Bundled fonts** (owner's picks, 2026-09-29): JetBrains Mono (now bundled, so it no longer depends on the computer), clean sans (Inter, Geist, DM Sans, Manrope, Space Grotesk) and more monospace (Geist Mono, IBM Plex Mono, Fira Code, Space Mono). From Fontsource on npm (OFL), loaded in `src/routes/+layout.svelte`; a browser downloads only the font in use. System, Serif and Monospace stay as the computer's own.
- **The font stack names the Nerd Font build too** (2026-09-24): `'JetBrains Mono'` alone never matched on this machine, because what is installed is `JetBrainsMono Nerd Font` (no space) — so the whole site quietly rendered in the system's default mono (`fc-match monospace` → Noto Sans Mono). The stack now asks for `'JetBrains Mono', 'JetBrainsMono Nerd Font', 'JetBrainsMono NF'` before falling back. Bundling the font (TODO 6) is still what makes it certain on a machine that has neither.

### Design (owner's calls, 2026-09-22)
- **One base style, many palettes:** every palette uses the same style (layout, sizes, spacing, shapes, motion); only colours change. Prototype: `spikes/design/index.html`.
- **A palette is 5 colours** (Base, Surface, Primary, Secondary, Text). Every other colour is derived by fixed rules so text stays readable (4.5:1): tile text is Text or Base, whichever reads on Surface; a tile that still cannot reach 4.5 is nudged darker or lighter; tiles get an edge only when they barely stand out from the page; secondary text is faded only as far as it stays readable. So users can make their own palette.
- **Palettes offered:** Nocturne, Lily Pad, Marigold, Séance, Mustard Flamingo (Matador dropped). More may come.
- **Default font: JetBrains Mono**, one family for everything.
- **Look settings (planned):** palette or own palette, font, depth (none, shadow, glow), blur behind floating things, tile shape (square, rounded, round, leaf), bookmark shape (tile, circle, pad), and later borders, radius and more.
- Icons: Lucide line icons instead of emoji.
- **Built** (`src/lib/theme.ts`): the five palettes, own colours, font, depth (none, shadow, glow), blur and tile shape are under Look (in the Settings window since 2026-09-24), saved with the dashboard (`settings.look`; older data gets the default). The look is also kept in the browser so a visit starts in the right colours. The shape layer draws rounded, leaf or square tiles with a 5 px gap; corners where group members join stay square and the members overlap a hair so no seam shows.
- **Since built** (2026-09-23/24): per-module tile colour (including none, so a header can go without a tile), border, corners and circle, and the bookmark's icon shape. Still to do: bundling the fonts (a download) for a machine that lacks them.

### Stack and tooling
- **TypeScript.** The project is nearly all browser work (DOM, SVG, CSS). Rust would only enter through WASM and add complexity with no speed benefit. Backend in TypeScript too, so client and server share one schema.
- **Svelte 5, runes only,** pinned version. Risk: AI tools sometimes write Svelte 4 syntax, so `CLAUDE.md` forbids it.
- **SvelteKit, `adapter-node`, SSR off.** One process serves frontend and API.
- **Node, not Bun,** because `better-sqlite3` is more mature than `bun:sqlite`.
- **SQLite via `better-sqlite3`, no ORM.** Dashboards and snapshots are JSON documents, so there is nothing to map.
- **Zod** as the shared schema library, for types plus runtime validation, needed to load old snapshots after a `schemaVersion` change. Chosen over Valibot because it is more widely used; Valibot's smaller bundle matters little for a self-hosted app. Lives in `src/lib/schema.ts`.
- **Pointer events** for drag and resize. The HTML5 drag-and-drop API cannot do live preview, half-cell snapping or merge-versus-folder targets.
- **Custom grid engine,** not Gridstack. Half-cell units, groups, folders and reuse in any container will not fit an existing library. Layout logic is pure TypeScript.
- **Vitest and Playwright.** Layout bugs are hard to see by eye and the tests give Claude Code something to verify against.
- **pnpm,** single app to start.
- **Docker, one container,** with `data/` mounted as a volume.
- **TypeScript 6, not 7.** `svelte-check` crashes on TypeScript 7. Revisit when `svelte-check` supports it.
- **pnpm `allowBuilds` for `better-sqlite3`** (in `pnpm-workspace.yaml`). pnpm 11 blocks install scripts by default, and `better-sqlite3` must compile its native part.
- **Database path from `DATABASE_PATH`,** default `data/gro.db`. The Docker image sets it to the mounted volume.
- **Schema checks shape only.** Rules that span several fields (group members must touch, placements must point at existing modules) belong to the layout engine, not the schema. Per-type module config schemas come with the module contract (step 6).
- **pnpm version pinned** (`packageManager` in `package.json`), so Docker uses the same pnpm as the dev machine. The Docker build stage installs `python3`, `make` and `g++` to compile `better-sqlite3`.

### Repo
- **Docs:** `CLAUDE.md`, `README.md`, `TODO.md` (features and roadmap merged into one), `docs/SPEC.md`, `docs/DESIGN.md`, `docs/DECISIONS.md`, `docs/TOKEN-AUDIT.md` (a procedure, only when the owner asks).
- **`data/`** for SQLite, gitignored and a Docker volume.
- **`spikes/`** for throwaway prototypes, kept out of `src/`.

### Undo (owner's pick, 2026-10-02)
- **Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redoes**, for the board: moving, resizing, deleting, grouping, folders, Duplicate, and saves from Modules and Edit group. Settings (the look) are not part of it. Defaults picked by Claude.
- Changes less than a second apart are one step (typing in a note, a Flow folder packing itself). The last 50 steps, kept on the open page only (a reload starts fresh).
- Not while typing in a field (it keeps its own undo) or while Modules, Edit group or Settings is open. Forgotten when the page picks up a change from elsewhere (a bookmark from the browser extension) or a snapshot is restored, so undo never deletes those.
- Delete still asks first; its question now says Ctrl+Z brings it back.

### Folders: Edit and a calmer tile (owner's calls, 2026-10-02)
- **Edit for folders:** the folder's menu has Edit (Modules window, titled Folder, no Type card), replacing the title field in the menu. Name + Show, then the name's place, align, size and colour, then Tile shows, Icon shape, Icon, Icon colour and size, then the Tile card. Kept in the folder's `cover`.
- **Tile shows:** Icons (default) / Icons + count / Icon (was Own icon; a Folder choice was dropped, owner's call: the folder symbol is only the fallback for a tiny or empty folder). **Icon shape:** Square or Round. Free/Flow stays in the folder window; how many icons follows the tile (no setting).
- **The tile was messy** (name twice, letters in boxes, a +N pill, the count squeezed in): now only the icons and the name once; name and count are still read out to screen readers and shown on hover.
- 3×3 from 120 px on screen, else 2×2 (picked by Claude: below that the icons stop reading).
- **Its name, its own** (owner's calls, same day): a folder draws its name like a bookmark does, no header strip. Name place Above / Below, Align Left / Centre / Right, Name size, Name colour; Icon size for an Own icon. A folder that had its header strip off starts with Show off.
- **Defaults are the owner's NYTTO folder:** Icons, Round, icon size 78%, name Below, Centre, 16 px. NYTTO's name colour was set to white by hand; instead Auto became the tile's text colour (white on dark tiles), so no colour is hardcoded.

### Text hierarchy in windows (owner's call, 2026-10-02)
- Settings' names were grey capitals (captions) while switch names, snapshot names and instructions were white, so "Blur" read as less important than "Unzip the downloaded file". Now: card title; group caption (grey capitals: Palette, Own colours, Type, Background); a setting's name in the text colour at body size, the same for sliders, pickers and switches; its value and helper line grey.

### Card titles and groups as cards (owner's calls, 2026-10-02)
- **Card titles:** capitals.
- **Setting names:** capitals, 2 px under the window's body size; values as written. Helper lines stay 11 px (Claude: 9 px would stop reading).
- **Groups as cards:** small grey group captions did not read as groups. Look is split into General (Your name, Blur, Gooey), Colours (palettes, own colours, Accent), Background (picture, Dim, Grid dots) and Text (Font, Text size), in that order, then Tiles. Chosen over wells inside one card, or more space between groups.
- **Titles back to the left, no underline** (owner, same day, after seeing it).

### Docker, tested (2026-10-02)
- First real run: the image builds (543 MB) and everything works in it (page, saving, snapshots and the automatic one, icon sets, bundled fonts, extension download, data kept across a restart).
- **Runs as the image's `node` user (uid 1000), not root** (picked by Claude): as root, the database files it wrote on the host belonged to root and needed sudo to back up or move.
- **`.dockerignore` leaves out every `.json` in the repo root** except `package.json` and `tsconfig.json`: the owner keeps private exports there, which the build would otherwise have copied in. Also leaves out `e2e/` and `docs/`.
- Not done: no favicon yet (TODO 17), no health check.

### New tab and app (owner's calls, 2026-10-02)
- **New tab:** no code. Brave has no "new tab address", but shows the Homepage in new tabs when told to; the two settings are spelled out in Settings → Browser (the card was "Browser extension"). An extension overriding the new tab was the alternative: more to maintain, and Brave asks about it.
- **Icon: a placeholder, not gro's logo** (owner, 2026-10-02). Lucide's sprout, light on the dark Nocturne square, until the owner makes the logo: then replace `static/icon.svg` and run `node scripts/app-icons.mjs` for the PNGs.
- **How the owner uses gro:** as the start screen in new tabs. The app (own window) stays for others who want it, and for testing.
- **Offline:** a service worker (SvelteKit's `src/service-worker.ts`): gro's own files kept per version; every other read goes to the server first and falls back to its last copy. Downloads (backup, extension) are never kept. Browser tests block it, or it would answer before their stubs.
- **https needed on the home server:** Brave only installs apps and runs service workers on https or localhost. Over plain http on the home network gro works as now, just without Install and offline. Open: put gro behind https (Caddy, or Tailscale's https) when it moves to the server.

### Four new modules (owner's calls, 2026-10-03)
- **Calendar:** from a calendar link, read on gro's server with ical.js (owner OK'd the package: repeats and time zones come out right). Month view plus Upcoming. Picked by Claude: weeks from Monday, week numbers on, today a filled Accent circle, events as dots, ‹ › months.
- **Timer and Countdown in one module.** Timer: set a length, the numbers count down inside a ring that slowly fills (owner: "not set to a clock"). The chime is made in the page (no sound file). Because gro is the new-tab page, many gro tabs are open: the end is saved so all show it, and a Web Lock makes only one tab chime. Countdown: several dates in one module (owner's pick), typed one per line.
- **Time past:** Bars and Rings, chosen in Edit (owner). One colour (the Accent unless set), each ring a step lighter; every graphic has its percent beside it (ui-ux-pro-max: never the graphic alone).
- **Picture:** photo or icon. A photo is kept at up to 1200 px as WebP (icons stay at 128 px); a picture from an address may be up to 10 MB before it is shrunk. Fill goes past the Inner space to the tile's edges.
- **Each kind starts at its own size** with Add new module (`size` on the preset); a calendar at 2 × 2 cells had no room for its events.
- Design: ui-ux-pro-max's rules used (minimal, one accent, labels beside graphics, tabular figures, locale-aware dates, reduced motion respected); the design skill is for logos and banners and had nothing for this.
- **After the owner tried them (same day):** Calendar: click a day for a small window with its events, and add your own there (kept in the module; owner's pick over a view-only window). Timer: the length is typed on the tile, not set with a slider; the ring sized from the tile's inner space (it reached past the tile). Countdown: one date per tile (owner's pick: two in one tile looked bad), with a Date field and Every year; the Name is the words under the days. Time past: Rings by default, and Text on the rings (the words along each ring, in a second colour where it is filled, masked to the filled part).
- **Then (owner, same day):** Upcoming in the Calendar is a switch in Edit, off by default (clicking a day shows its events; "someone might like it"); the count slider went, the list shows what fits; a Calendar starts square (4 × 4 cells). **Countdown is a module of its own**, not a kind of Timer; Timers set to Countdown are turned into Countdowns when the dashboard loads (`src/lib/migrate.ts`).
- **Picture Frame** (owner, 2026-10-04): 0–40 px, 0 is none. **Frame colour** (owner, same day): Auto is the Accent, else a colour of its own; the frame is the photo's own border (the photo reaches the tile's edges), still not the tile's background. (It was briefly the tile's colour showing around the photo.)
- **The chime rings once** (owner, 2026-10-04), not every 3 s for a minute.
- **Timer Shape: Circle or Square** (owner, 2026-10-04): the square is a rounded frame along the tile's inner space, so it follows any tile shape; its corners are the tile's, a little tighter.
- **Countdown follows its tile's shape** (owner, same day): stacked, beside, or one line, by the tile's own aspect (CSS container queries, no code), each sized by the side that limits it.
- Not done: a calendar on the home network (the address rules refuse local addresses), pausing a timer, editing an own event (delete and add again).

### Connections and Pi-hole (owner's calls, 2026-10-04)
- **Home server modules go through Connections:** the owner adds a service once (address and key) in Settings; modules pick one in Edit. Keys stay on gro's server (own table, never sent to the page). Module fetches still refuse home-network addresses (so pasted Advanced code cannot snoop the network); a connection may use them because the owner added it. Owner asked why gro "can't reach my programs": this is the answer, and it now can.
- **System, Disk and Network Monitor read gro's own machine** (Claude, after the owner explained gro will run on the server, reached over Tailscale): no Glances or other extra software. Until gro moves, they show the dev machine.
- **Docker: look only** (owner's pick): no start or stop buttons.
- **Pi-hole first**, as the proof of Connections. Versions 6 and 5 both read; which one is found out the first time. Look only (blocking is not switched from gro). Laid out by the tile's shape like Countdown.
- Connections go into the export file with their keys (the owner's own file; without them a restore would lose them).
- Not done: gro has no login. Fine while only reachable at home and over Tailscale; needed before it is ever reachable by others.

### Group snap waits longer (owner, 2026-10-04)
- Resting against another module's edge now waits **600 ms** before the group preview arms (was 300 ms, the same as folders). Going into a folder stays at 300 ms. The same on the dashboard, in a folder, and when dragging out of a folder.

### System, Disk and Network Monitor (owner's pick, 2026-10-05)
- Read straight from Linux (/proc, /sys, statfs), on gro's server: no Glances, nothing to install. In Docker the host's root is mounted read-only at /host (HOST_ROOT), and its network numbers come from the host's first process (/proc/1/net/dev), so they are the server's, not the container's.
- Picked by Claude: a drive counts once (btrfs mounts it in many places); /boot left out; virtual connections (Docker, bridges, Tailscale, VPNs) left out of the network, or traffic would count twice; sizes in powers of 1000 (as disks are sold); System as Rings by default, Disk as Bars. Bars put the label and value on one line and the bar under them (the value pushed the bar to a stub on a small tile). A shared Meters component draws both looks for both modules.
- Not done: naming a disk (it shows its path's last part, "System" for /); history beyond three minutes; other machines.

### Circles, Bars and Rings (owner, 2026-10-05)
- The monitors' side-by-side rings are now called **Circles**; **Rings** is rings inside rings with the words along them, as in Time past (one shared piece, `NestedRings.svelte`). Stored as 'circles' / 'bars' / 'nested'; a module saved as 'rings' before keeps showing Circles.

### Network Monitor looks (owner, 2026-10-05, from two pictures)
- **Spiral** (the radial burst) and **Waves** (the ribbons of lines), beside Graph. Their colours come from the palette (Accent, Primary, Secondary, text) rather than a fixed rainbow, so they follow the theme. Waves glide with a CSS transition between readings: no animation running all the time. History kept six minutes (was three).
- **Made readable** (owner: hard to tell which end is now; the waves moved without meaning): Waves run on Graph's clock (now at the right, everything moving left, a burst a swell that leaves after six minutes; their twist belongs to each moment, not to the place on the tile, so it scrolls instead of drifting), fading to the left. Spiral fades towards the middle and marks the newest spike "now". "6 min ago … now" under Graph and Waves.

### Public IP (owner's pick, 2026-10-05)
- **From ipwho.is** (picked by Claude): free, no key, https, and one answer has the address, the place and the provider. ipify gives the address only. Fetched by gro's server like all outside data, so the address is the machine gro runs on (the home, once on the server), not the browser's.
- **Picked by Claude:** the address big in the Accent (like Countdown's number) with Place and Internet provider under it, both on; click to copy with "Copied" in the details' place (no new element, so nothing jumps); **Blur until pointed at** (off) for sharing the screen; every 10 minutes; starts 4 × 2 cells. No header strip by default: the address says what it is.
- Design: ui-ux-pro-max's rules used (long addresses wrap instead of overflowing, feedback where the action happened, announced to screen readers, reduced motion respected); /design had nothing for a data tile (it is for logos, banners and generated icons).

### RSS Feed (owner's calls, 2026-10-05)
- **The problem it solves** (owner): a topic like "Manchester United" brought every headline with Manchester or United. Measured: even a quoted Google News search returns about a third (English) to half (Swedish) of headlines without the phrase. So gro matches itself: **the whole phrase in the headline**, plus **Also called** names and **Leave out** words per topic (owner's pick over "headline only" and "trust the search"). Accents are ignored, words must be whole. A topic with no headline this week says so in Modules, with what to try.
- **Several topics: one list, newest first,** each headline with its topic's label (owner's pick over tabs or one topic per tile).
- **Show as is a choice in Edit** (owner): List, Front page, One at a time.
- **Countries, several per tile** (owner: music from Sweden, the US and the UK; someone else might want the UK and India). Google News editions, each in its own language; Sweden, UK and US by default (Claude).
- **Picked by Claude:** Google News's RSS search (free, no key, every country); a feed address in the same box gives a site's own feed; the last 7 days; refreshed every 15 minutes; up to 60 headlines; the same headline once; topic label is the shortest name (Man Utd); topic colours from the palette by turns, Primary last (Accent is often Primary); live counts in Modules a moment after each change; One at a time turns every 8 s, held while pointed at, never by itself with reduced motion; starts 4 × 4 cells; no header strip by default.
- Feeds are read on the page with a small reader of RSS and Atom (`readFeed`, tested), not a package.
- Design: ui-ux-pro-max's rules used (visible labels and helper lines, empty states that say what to do, feedback right where you act, carousel that pauses and respects reduced motion, colour never alone: every dot has its name, tabular times, lines that wrap instead of cutting words).
- **Remade the same day** (owner: "really really bad design"; the first list was every headline in bold, the same label on every row, no grouping). Three directions were drawn first and the owner kept all three as **Show as: Timeline / Sections / Front page**, replacing List / Front page / One at a time (old modules: List shows as Timeline, One at a time as Front page). Headlines in regular weight with room between them, each with its **publisher's icon** (gro's icon store, as for bookmarks) and a **short time** (2h); group and section names in small faded capitals; the scrollbar only while pointed at, the last line fading out.
- **The National, the band** (owner): "The National" in all news brought the National Guard, the national debt, the National Theatre; adding "band" to the search brought "mariachi band plays the national anthem". Searched in music sites only (a Google `site:` search, owner's pick over "must also mention" words), 78 of 100 headlines named the band, all about it. **Search in: All news / Music sites** per topic, plus **Match capitals** (Claude, after "the National Anthem" still came through on Rolling Stone). A name that is not everyday words (Håkan Hellström) is better in All news: 66 headlines this year, none in music sites (Swedish papers write about him, Gaffa little).
- **Headlines from the last Week / Month / Year** (owner: choosable; Month by default, Claude): a week was too short for artists. Google ignores the date in a `site:` search, so gro drops older headlines itself.
- **At most 20 per topic** (Claude): Manchester United filled all 60 places and the bands vanished.
- **Then (owner, same day):** **Search in** is a dropdown with many kinds of site (Music, Football, Sport, Tech, Gaming, Film and TV, Science, Business, Politics, Books and art, Food; sites picked by Claude, English and Swedish). **Also called, Match capitals and the newest headline in Modules are gone** (owner); so a headline like "the National Anthem" on a music site can come through again, and "Man Utd" headlines no longer count for Manchester United. **Every headline is a card**, at least two in a row, more as they fit (owner); the Front page's newest is a full-width card.
- **Then (owner):** the cards are good; the scrollbar always shows (so the fade on the last line went: it faded the scrollbar too); Timeline's day names (Today, Yesterday, This week, Earlier) in the Accent colour.
- Known limit: a kind-of-site search returns Google's most relevant results, not strictly the newest, so a fresh headline can be missed now and then.

### Network Spiral fills the tile (owner, 2026-10-05)
- Bigger, to 5–8 px from the edges (owner): the spiral's box now fits its own outline (a 2.5-turn spiral is not centred, so a square box around the middle left 55 px at the sides), and it fills the whole tile behind the speeds in the top corners (they stay on top). The "now" mark sits a fixed step outside the ring rather than following the newest spike, so the bottom gap stays the same; spikes longer than the box are cut 6 px inside the tile. Measured on a 341 × 363 px tile: 7 px to the bottom, 12 px to the top, 26 px at the sides (the height limits a tall tile).

### Spiral and Waves removed (owner, 2026-10-05)
- The Network Monitor shows only the Graph: Spiral and Waves "looked good but not functional" (owner). The Look picker is gone with them; a module saved as Spiral or Waves shows the Graph. Git history has them, up to commit abe3418. Supersedes "Network Monitor looks" and "Network Spiral fills the tile".

### Speed check, 232 modules (2026-10-05)
- Measured in a headless browser at 1920 × 1080, with the computer as is and 4× slower: 72 test modules of every kind plus 160 bookmarks (a 365 KB dashboard). Saving it: 36 ms.
- **Opening:** one freeze of 0.22 s (0.77 s on a 4× slower computer) while all modules are first drawn; with 20 modules there is none. Left as is.
- **Dragging was slow with many modules:** every frame worked out every tile's outline again and searched the list of tiles for each one (232 × 232 steps), though only a resize changes an outline. Now outlines are worked out again only when a size changes, and tiles are looked up by id (`Grid.svelte`). On the 4× slower computer: 33 → 16.7 ms a frame (30 → 60 frames a second), the worst frame 100 → 67 ms, script time during the drag about 1.5 → 0.3 s.
- **Hidden tabs no longer read the machine:** the System, Disk and Network Monitors kept reading in background tabs, every 3 s in each open gro tab (gro is the new-tab page). They now wait until the tab is shown (`machine.svelte.ts`).
- Not done: every module still gets its position looked at on each frame of a drag (cheap, about 1 ms); fine up to several hundred modules.

### Disk names (owner, 2026-10-05)
- In Edit, the Disk Monitor lists every disk gro finds on its machine, each with a name box (blank keeps the automatic name: System, or the last part of where it is mounted, like "Media") and a switch to show it (Claude: a list beats typing paths, and the switch replaces the "Only these disks" text box, which old modules turn into switches the first time Edit opens).

### Docker (owner's calls, 2026-10-05)
- **Three looks, all choices** (owner, from three drawn directions): List, Icons, Summary.
- **Through a read-only proxy** (owner's pick): a small docker-socket-proxy container on the server with only `CONTAINERS=1`, added in Settings → Connections like Pi-hole. Chosen over giving gro Docker's own socket, which would only work once gro runs on the server and gives full control of Docker.
- **Status only** (owner): no processor or memory per container (Docker answers that one container at a time).
- Picked by Claude: every 30 s, kept 10 s; a container is fine while it runs and its health check (if any) passes; app icons matched by the image's last name part, the compose service, then the container name, ignoring case and hyphens; Dashboard Icons' aliases are not used (some are too general: "server" is a game server's icon); stopped containers are shown too (faded), as Docker cannot tell a crash from one stopped on purpose; sorted by name.

### Small things (owner, 2026-10-06)
- **"Are you sure?" is a gro window**, not the browser's box: one `Confirm` window for all six questions (delete a module or folder, a connection, a saved palette, a snapshot; restore a snapshot; import a file). Each a question as its title and the action named on its button (DESIGN, Windows and menus). "Remove the connection" became "Delete", as the words list says.
- **Module names centred** in the header strip.
- **"Add new module" and "Create module here" are both "New module"**.
- **New folders start in Flow**, both from New module → Folder and from dropping a module onto another; a folder made from a whole group stays Free (Flow has no groups), and folders made before keep theirs (Claude: switching them would move their tiles).

### Palettes (owner's calls, 2026-10-06)
- **A designer's quick tool, gro a bonus** (owner): "Set in gro" (not "Apply"), with an Undo. No import from links ("a quick tool, not a professional one"); export yes.
- **In a window, the tile only a way in** (owner, on Claude's advice: the tool needs room); the tile shows a placeholder icon until the owner's logo, not the palette.
- **2 to 7 colours, five to start** (owner). **Generate like Coolors** (anything) plus **filters** (owner asked for Neon, Monochrome, Dark mode, Light mode; Claude added the rest, owner kept them all): 21 in five groups, several at once.
- **Then (owner, same day): actions, views and panels look different.** All toolbar buttons looked alike, though four opened something. Now actions have an icon in front, panels a ▾ at the end (turned while open), and Contrast is a view picker, Bars | Contrast (DESIGN, Controls).
- **Filters that clash** (owner: Dark mode and Light mode together made no sense): only one of them can be on. Choosing one turns the clashing ones off rather than refusing (Claude: no hunting for what to untick first); they show faded and crossed through with the reason on pointing, and a line says what was replaced and why. The clashes are Claude's list, shown to the owner.
- Picked by Claude: Coolors-like bars with the tools on each bar; Contrast swaps the bars for the list of every pair; photo colours by counting pixels in buckets (not k-means); roles guessed by lightness and colourfulness; saved palettes kept in the module; the window lives at the page's top level so presses in it never drag the tile; the space bar generates unless typing.

### Vector Sketch (owner's calls, 2026-10-06)
- **Both ways of drawing, as tools** (owner): Dotgrid's lines, arcs and curves between dots, and Grid Draw's squares and triangles in the cells, in one drawing.
- **In a window, the tile shows the drawing** (owner); **any colour**, the palette's offered first (owner); **several drawings per module, SVG and PNG** (owner).
- Picked by Claude: each click carries a stroke on (switching Line / Arc / Curve mid-stroke changes the next segment, as Dotgrid; found while trying it, when switching first ended the stroke); a cell's middle fills it, near a corner its triangle; mirroring is for the whole drawing; Erase is a tool; undo is the window's own. **The dashboard's Ctrl+Z now does nothing while any window but a folder is open** (it would have undone the board behind the drawing).
- **Free draw (owner, same day):** "straight lines between dots, but in the path your mouse goes, as free as it can". Claude: a dot joins when the pointer comes within 0.35 of a cell of it (brushing between dots adds nothing, so the line does not zigzag); the path between two pointer readings is checked too, so a fast hand skips no dot; runs in one straight direction are stored as one line, so erasing and the file stay simple. It uses the colour, thickness and ends like the other tools.

### Board (owner's calls, 2026-10-06)
- **One module from three ideas** (Claude): the owner's "murder board" covers a quick-capture dropzone and a moodboard. Named **Board** (owner). **The tile is an icon** (owner, over a preview with dropping onto the tile). **gro's own look** (owner, over cork and red string).
- **First version: notes, post-its, links, pictures** (owner); strings between pieces, a pen and several boards are left for later (TODO).
- Picked by Claude: pictures kept in the module at up to 1000 px as WebP, as the Picture module does (so they are in snapshots, undo and the export file; a heavy board makes the dashboard heavy, TODO's "keep pictures outside" covers both); a link's title read once through `/api/data`; a new piece in the nearest empty spot; wheel moves, Ctrl+wheel zooms (as in most board apps; a trackpad pinch is Ctrl+wheel); Esc stops writing, then lets go, then closes.
- **Then (owner, same day): pictures apart, strings, arrows, a pen.** The owner asked whether a board full of pictures had to make all of gro heavier. Now pictures are kept in their own table in the SQLite file (`/api/images`), the dashboard holding only an address, so saving stays small; they go into the export file, stay as long as the dashboard or any snapshot mentions them, and are cleared out at start otherwise (Claude). Strings (piece to piece, hanging a little, following the pieces), arrows (anywhere to anywhere, ends tied to pieces they are let go on) and a freehand pen over anything (owner); a Draw picker beside the colours; strings behind the pieces, arrows and pen over (Claude). The Picture module and bookmark pictures still live in the dashboard (TODO: move them to the same store).
- Found while trying it: the first-time Fit ran again after every change, rezooming mid-drag; and the resize dot sat half outside the piece, where it was clipped. Both fixed. The key handlers of the three tool windows no longer fail on a key aimed at the window itself.

### All pictures in the picture store (owner, 2026-10-06)
- The Picture module's photo, bookmark and folder pictures and picked icons join the Board's pictures in the store, so they no longer weigh down the dashboard, every save and every snapshot.
- Claude: one way in on the server: every save and snapshot moves pictures written in as data (1 KB or more; tiny icons stay, a request costs more than they weigh) into the store, and gro moves the old ones at start; the Modules window also sends new pictures straight there, and its Save waits for one still on its way. Ids come from a picture's bytes, so sending it twice keeps it once. Pictures are served sandboxed (an SVG could hold a script).
- Measured on the owner's dashboard: 16 pictures already moved (the running dev server applied the new save rule), 18 tiny icons stay inside, snapshots held no big pictures. The dashboard is still 248 KB: mostly each module's stored code, which modules never edited do not use (TODO).

### print: Print, Poster and Photo as tabs (owner, 2026-10-30)
- Owner: Poster and the photo tools belong in print, as tabs like draw's ("Print + Poster + Photo"); the module's name stays print, lowercase. Poster's first version: text boxes, pictures with print effects, shapes, sizes with PNG and PDF.
- Owner (after trying it): moving and resizing ran ahead of the pointer (fixed: each step worked out from where the drag began); the row above the page now keeps one height; draw's 16 colours; A5, A4 and A3 in Portrait or Landscape.
- Owner: turn and flip anything; a text over a shape in a second colour there, both colours chosen. Claude: one matrix per item (turn and flips round its middle) for the page, the file and the hit areas; the second colour is the text drawn again, cut to the shapes below it (a clipPath on the page, a clip on the canvas).
- Claude: the page is shown as SVG and saved by drawing it on a canvas, so the fonts are the page's own (an SVG made into a picture cannot use them); text is wrapped by measuring it in its font, so both agree. PDF written by hand around a JPEG of the page (one page, no library). Photo works only in the browser: nothing is kept.

### Placeholders in style (owner, 2026-10-29)
- Owner: placeholder text and pictures belong in style, not a module of their own: a Placeholders section with a Text card and a Pictures card.

### weave: noise and pattern made one (owner, 2026-10-29)
- Owner: merge them, named weave (from 25 names); its modes named Noise and Patterns (first Picture and Repeat). Two modes in the title row, Picture and Repeat, as draw has its modes; the stored kind stays `noise` (as draw's is `sketch`), a pattern module is made a weave in Repeat when loaded. Both make gro's background.

### pattern: seamless repeats (owner, 2026-10-29)
- Owner: pattern kept apart from noise and draw ("keep it separated"), built at once; six more generators (monogram, avatar, passwords, names, wheel, placeholder pictures) put on TODO to weigh later.
- Claude: one 100-unit SVG tile per pattern, its marks drawn again past an edge where they reach over it, so it repeats without seams; Set as gro's background paints it over a 2560 × 1600 picture and keeps that as the dashboard's background picture, so nothing in the background's rules changes.

### noise: generative art (owner, 2026-10-29)
- Owner: named noise; all four kinds (Flow fields, Grids of shapes, Noise blobs, Circles packed).
- Claude: everything from one seed (mulberry32 random numbers, a seeded Perlin noise), so a number brings a picture back exactly; drawn as SVG, so the tile, the window and the files agree; colours from the dashboard's palette to start (paper first), as colours must.

### Inspiration, Gradient, Mirror (owner, 2026-10-29)
- Claude: Snowflake is one rule for Grid and Free (`kaleidoscope` in `draw.ts`, matrices so Grid's Fill sees the copies as walls too); in Grid it takes Mirror's place rather than adding to it.
- Claude: Gradient is a card in style's CSS (as Shadow is), Mesh made of radial blobs (CSS has no mesh gradient), grain as an SVG noise layer blended over it; SVG copies for all but Conic.
- Owner (later the same day): "more graphical photos", both graphic design and posters and prints, a choice in Edit. Claude: Are.na for both (Graphic design, Old graphic design; and any channel of the owner's own), since the Art Institute of Chicago blocks servers from its pictures (not worked round) and the Met's service answers "gone"; Wikimedia's Photo of the day kept as a choice.
- Owner: Inspiration from Wikimedia Commons' Picture of the Day (no key; Unsplash needs one) with its main colours; the Easing card was already in style (ticked); draw's Mirror as a kaleidoscope (turned and mirrored).

### Today's modules built alone (owner at lunch, 2026-10-29)
- Owner: build Electricity price, Checklist, Habit tracker, Packages and Sun and moon without asking; Departures skipped (every free source is Sweden's only; worldwide ones such as Transitous noted on TODO); Packages only if not Sweden-only: tracking links work worldwide, so built with links, carriers' status by API key later.
- Claude: Electricity price from elprisetjustnu.se (free, no key; Sweden only, SE3 the owner's area): quarter hours averaged to hours, the cheapest quarter marked.

### New module: categories beside the kinds, six of them (owner, 2026-10-29)
- Owner: with the kinds on TODO New module would hold 72, too many to scroll; picked categories down the left with a search (from: that, tabs, filter chips), and six categories (from nine): Basics, Today, Tools & fun, Media, Creative, Home Lab. The window is as wide as what is in it while choosing (`wide` in `Modal.svelte`), back to one column for a kind's settings. Then (same day): square cards with bigger icons, four columns, and a window of one size (owner: "always the size it needs to fit the category with the most modules", counting TODO's): five rows of four for Home Lab's 18; order Basics, Today, Creative, Home Lab, Tools & fun, Media.
- Claude: the search looks at names, what each does and older names, so the Swedish names still find their tools. Browser tests find a kind through it (`pickType`).

### New module: no Ready-made groups; QR handoff in Everyday (owner, 2026-10-29)
- The four ready-made groups (Quick settings, Home lab, Today, Desk tools) are gone from New module, and their code with them; groups are still made by dragging modules together.

### draw, second round (owner, 2026-10-29)
- Owner: the modes in the title row, between the name and ✕, and colourful. Each has its own PICO-8 colour; the one in use filled, the others ringed, their words in the text colour so they read on any palette.
- Owner: 16 colours in every mode, as in Deluxe Paint ("I grew up with this"); picked PICO-8's 16. Fixed colours, an exception to the palette rule like print's riso inks.
- Owner: Pen, Pencil and Marker were too alike; made each distinct (smooth Pen with pressure, grainy Pencil, a chisel Marker whose ink multiplies). Free's paper is PICO-8's white, so a Marker darkens what is under it as on real paper.
- Owner: pixel graphics as a mode of their own, Pixel (not a magnifier in Free).
- Owner: Thick and Size were the same thing: Size everywhere. Icon starts at Size 10.
- Owner: a double click changes one of the 16 (right click is gro's menus everywhere else), kept per draw, with Reset; as Deluxe Paint kept an edited palette.
- Owner: an icon is only in Own once saved with "gro icon" (a small window with its name and how to use it), so drafts stay out.

### English names, and one drawing tool: draw (owner, 2026-10-29)
- Owner: the Swedish names (except gro) are "only confusing for non Swedish speaking people". färg is now **palette**, bord **board**, stil **style**, raster **print**; lowercase, as the owner wrote them. The tiles show the name in bold letters until the owner draws new wordmarks; the Swedish wordmark pictures stay in `static/`, unused.
- Owner: three drawing tools (form, ikon, and the sketch pad planned as rita) would be messy. They are one, **draw**, with three modes in this order: **Free**, **Grid**, **Icon**; it opens in the mode it was closed in. Free has brushes (Pen, Marker, Pencil, Eraser), pen pressure, drawing on a photo, and SVG as well as PNG.
- Claude: the stored kind stays `sketch` (as News is still `feed`), so form's drawings need no moving; each mode keeps its own work (`free`, `drawings`, `icons`). An ikon module (one day old) becomes a draw in Icon mode when loaded. Old names still find the tools in Search; a module still called by an old name takes the new one.
- Claude: Free keeps strokes as points and draws each as one filled outline, so a Marker is never darker where it crosses itself, and the drawing is sharp at any size. The Eraser masks what came before it, so what is drawn after it, and the photo, stay.

### ikon: your own icons (owner, 2026-10-28)
- Owner: icons drawn in lines and in pixels ("Both"), usable in gro's icon picker under "Own" or something. Export was not asked for; form's Export comes with it anyway.
- Claude: ikon is form's window with an `icon` switch, not a new drawing tool: form already draws lines, arcs, curves, shapes and fills along a grid, so ikon adds only the fixed 24 × 24 grid, a Pixel tool and a name per icon. Lines start 2 of 24 thick, as Lucide's, so own icons sit well beside them.
- Claude: no table of its own: Own reads the ikon modules on every dashboard when the picker searches, and a picked icon is copied into the picture store as every icon is. So the icons are kept and backed up with the dashboard, and a bookmark keeps its icon if the ikon module goes.
- Each icon has an id of its own (its address under Own), so renaming or reordering icons does not lose one.

### raster: a photo as print (owner, 2026-10-28)
- The owner picked raster first from the new list of creative tools ("sounds like fun"). Four effects in one window: Halftone, Dither, Duotone, Riso; PNG and SVG out.
- Claude: Riso splits the photo by how inks really print: each ink takes light out of the paper (they multiply), so in each cell the amount of each ink is worked out to come closest to the photo's colour, rather than guessing by hue. A colour of one ink takes that ink alone; white paper takes none (tested).
- Claude: the print is worked out as SVG paths in cell units; the preview draws the same paths on a canvas (Path2D), so the screen, the PNG and the SVG agree. Size counts dots across, so the preview and a 2400 px export look alike.
- Claude: inks and paper start from the palette (darkest, Primary, Secondary, lightest), as colours must. The owner then wanted the real riso inks too (2026-10-28): 16 fixed colours from RISO's charts, a row in each ink's colour picker (`use:picker={extra}`), an exception to the palette rule like LED Sign's classic colours.
- Later (owner, 2026-10-28): the tools connected every way they can: Send to bord, one tool's palette in another, and Open in… (the window you are in closes, the other opens with the work). On TODO.
- No wordmark picture yet: the tile says raster in letters until the owner draws one like bord's, form's, färg's and stil's.

### Unused code not kept (owner: "trim the code", 2026-10-06)
- Modules never edited in Advanced already ran their preset's current code ("Presets stay current"), so the copy stored in each was unused weight. Every save and snapshot now leaves it out, and gro trims what was stored at start. Edited modules and modules of removed presets (Link list, Web embed) keep theirs; the Advanced tab writes the code fresh. Measured on the owner's data: dashboard 248 → 216 KB, snapshots 806 → 670 KB (the running dev server applied it). Most of what is left is 284 bookmarks holding every default setting (TODO).

## Open

- **(Closed 2026-10-01: Panels removed) Groups versus Panels:** both make several modules look like one; decide whether groups are still needed (owner, 2026-09-29: later).
- **(Closed 2026-10-01: Panels removed)** **Panel, not built yet:** folders in a Panel, editing a part in place, dragging parts on touch, Search finding parts.
- **(Closed 2026-10-01: Edit group)** What a group looks like at rest, now that goo only shows during movement (TODO 4)
- Goo speed in Firefox and on the owner's machine (spike measured headless Chromium only)
- **(Closed: every window grows out of where it was opened from, the last press when there is no tile)** Settings has no tile to grow out of, so it just appears; it could grow from where the menu was opened.
- gro has no login: fine while it is reached only at home and over Tailscale; needed before anyone else can reach it.
- A calendar or service on the home network through module fetches stays refused; Connections are the way in (a calendar link through a connection is not built yet).
- gro's logo: the sprout icon is a placeholder until the owner makes one.

Closed, kept for history:
- **Flicker while dragging modules that contain a frame** (Brave): solved by having no frames: Simple modules are drawn directly, Advanced ones run on the page behind a style wall (see Decided). Owner confirmed in Brave: modules move smoothly now. What was tried first and did not help: resize mark hidden, `will-change`, size message only on change, frame see-through while moving, pointer movement instead of screen position, frame held still while moving.
- Sandboxing for user-made code: decided — Advanced runs on the page behind a style wall, no frame (see "Just modules").
- Styling approach: plain CSS with custom properties set from `src/lib/theme.ts`; Svelte-scoped styles per component, shared controls in `src/routes/+layout.svelte`.

## Deferred

- Fluid module content
- Real mobile design
- Ultrawide (`xl`) breakpoint
- Module sharing
- Hosted pay tier
- Header pin option

### Only settings that differ are stored (owner, 2026-10-07)
- **A module follows gro's defaults if they change** (owner, over freezing each module's defaults when made): a value equal to its preset's default is not stored, nor a look equal to the default look; they are filled back in when the dashboard is read.
- Claude: done on the server, like the code trim (`slim` on save and snapshot, `fill` on loading), so the page never sees the difference; modules edited in Advanced keep their values whole, since their code was written from them.
- Measured on the owner's dashboard (applied by the running dev server, read back identical): 227 → 157 KB; snapshots 670 → 471 KB. With the code trim and the picture store, the dashboard went from 248 KB (and pictures) to 157 KB in two days.

### Several boards (owner, 2026-10-07)
- **Named tabs on top** (owner, over a dropdown or thumbnails); **the tile stays an icon** (owner: logos for some modules come later).
- Claude: + adds "Board 2" and so on; a double-click renames; × beside the open tab deletes it, asked first only when it holds something (the last one is emptied instead). Each board keeps its own view and undo; the window opens on the board used last. A board from before is moved into the first, the first time it is opened.

### LED Sign (owner's calls, 2026-10-07)
- **Its own module, not a look of Text** (owner, after Claude first suggested a Text look): it reads gro's data and outside services, which Text should not.
- **Retro and cheap, not flashy** (owner, with photos of old red, pink and two-colour signs); **classic LED colours only**, not the palette (owner); **everything as sources** plus **Random mix** (owner).
- Claude: drawn on a canvas, every dot of the tile (so dark dots show); a whole dot per step so it jerks like the real thing; dots slightly uneven, a dead one now and then, a faint bleed and no glow; a near-black tile background to start (the one hardcoded colour, as part of the sign; changeable in Tile). Services checked working on 2026-10-07: JokeAPI, icanhazdadjoke, Chuck Norris, ZenQuotes, kanye.rest, Useless Facts, Advice Slip, Evil Insult; FOAAS is gone and quotable.io's certificate has expired, so neither is used. All through gro's server, kept a day, so each is the day's one. gro's own insult list: rude, not hateful. Less motion wanted: lines stand still, five seconds each.
- **Then (owner, same day, with screenshots):** the dots ran past the black board (they were drawn at the module's full size, but its inside has padding); now the sign measures the space it really has. Letters grow with the tile (dot size worked out from its height; the Dot size slider is gone). Colours as circles like Tile and Settings, with Own; **Transparent: Nothing / Dark dots / Board / Both** (owner: "choose what you want to be transparent"); Board sets the tile's Background to None, so the rule that modules never paint their own background holds.
- **It rolls on** (owner: "every time I move a tile the text restarts"): the sign started over whenever it was handed a fresh copy of its settings or drawn anew. Now where it is (line, position, what it knows) is kept outside it, by its lines, and it starts over only when its lines, Random mix or CAPITALS change. No option: starting over was never wanted.
- **Insults taken out** (owner, 2026-10-08): {insult} (gro's own list) and {rude} (Evil Insult) are gone, from Random mix too; signs whose lines still have those words show the rest of the line.
- **{joke}, {chuck} and {kanye} taken out too** (owner, same day): left are {dadjoke}, {quote}, {fact} and {advice}; older lines with those words show the rest.

### Rediscover (owner, 2026-10-07)
- **One old bookmark a day, oldest-opened first; Skip and Delete, each showing the next** (owner).
- Claude: gro cannot read the browser's history (the extension could, but only with a broad permission), so it counts what is opened from gro, from now on: a bookmark tile (click or middle-click), Search and Rediscover stamp `visited` on every bookmark to that address. Not an undo step, so Ctrl+Z still undoes what you did. Never opened counts as oldest, so it works from the first day.
- Picked by Claude: the day's one is from the ten opened longest ago, turning daily (so one left alone gives way tomorrow) and fixed through the day; skipped or opened today means done for today (found in testing: with few bookmarks, Skip could land on the same one again). Delete asks first, like every Delete, and Ctrl+Z brings it back.

### Subscriptions (owner's calls, 2026-10-07)
- **Entered in Modules (Edit)**, the tile only shows (owner, over a window from the tile). **The tile: the monthly total and the next charges** (owner). **One currency per module, SEK to start, no converting** (owner, over converting with daily rates).
- Picked by Claude: named Subscriptions; four ways to be charged (week, month, 3 months, year); any charge date, rolled on to the next (so an old receipt's date works), a month's day kept where it can be; "soon" means within three days, in the tile's accent; money written as people do ("119 kr", "€9.99"), the total rounded. Found in the preview: the first starting size (4 × 4 cells) cut the names to one letter, so it starts 6 × 4 and the total shrinks on a narrow tile.

### Today's ONE thing (owner, 2026-10-07)
- **One line, empty again each day, not a to-do list** (owner).
- Picked by Claude (small choices): written straight on the tile like a Note; a tick to cross it out, since "done" is the point of having one thing; nothing carries over to the next day (a carried-over line would be a to-do list). Named "ONE thing" in Modules, "Today's ONE thing" on the tile. The hint is "What matters today?" (the longer one was cut off at the starting size).

### QR handoff (owner, 2026-10-07)
- **A small library, `uqr`** (owner, over Claude writing its own encoder: a home-made one is easier to get subtly wrong). MIT, about 80 KB unpacked, no dependencies of its own.
- Picked by Claude: the link is pasted on the tile and kept; dark on a light plate always, from the palette's most different pair (phones read light-on-dark codes less reliably); error correction M; it starts 4 × 5 cells so the code is big enough to scan across a desk.

### Converter (owner's calls, 2026-10-07)
- **One module, Currency / Units switched on the tile** (owner, over two modules); **all the kinds of units offered**: length, weight, temperature, volume and cooking, speed, area, data, time (owner).
- Claude: currencies from frankfurter.dev (frankfurter.app now moves there), the ECB's daily rates, no key, through gro's server and kept 6 hours; worked out through the euro. Everything set on the tile is kept (the last use is what you see next time). Units written short (km/h, dl), full names in the tooltip; Swedish mil included. Found in the preview: the first size cut the result off, so it starts 6 × 4 cells, Swap sits beside the Currency / Units switch, and units are written short.
- **Dropdown lists black on white** (owner, same day: "make the text in all drop down menus black"): the browser draws a dropdown's open list on white, and its words took the page's light text colour. Now every dropdown in gro (windows and tiles) lists in black on white, set once in `+layout.svelte`.

### Design tools (owner's calls, 2026-10-07)
- **One window with three tabs** (owner, over three modules): Ratio & scale, Fonts, CSS. The tile is an icon until the owner's logo.
- **Google fonts through gro** (owner, over gro's own ten fonts): about 60 popular ones. Claude: gro's server fetches the stylesheet (as a browser, for the small woff2 files), keeps only the Latin part, points its files at `/api/fonts/file`, and keeps both in the SQLite file; only fonts on gro's list and files from fonts.gstatic.com, so it is no open door. The browser never calls Google; a font used once works offline. Checked once against Google for real (Playfair Display: stylesheet and file); browser tests get 404s.
- Picked by Claude: the font test page is white (or black) paper, not gro's colours, since that is what a project looks like; Shuffle pairs a serif or display headline with a sans body (or the reverse); the CSS tab's AI prompt is the CSS plus one line saying what it is for and "use exactly this CSS"; the curve's handles also move with the arrow keys. Found in the preview: overshooting curves (back out) drew their handle outside the box, so the box has room above and below.

### Design check of the tool windows (owner, 2026-10-08)
- The owner asked whether Palettes, Vector Sketch and Design tools follow DESIGN.md and the look of Settings and Modules. Claude's findings, all fixed:
  - Palettes and Design tools named their sections `.panel`, which is the floating menus' style, so they drew a blur and a drop shadow inside the window. Now plain section shade (Design tools: the shared `.card`, with capital titles as in Settings).
  - Buttons that act at once had no icon in front: Palettes' Export choices, Set in gro, Undo, Save in Settings and Clear; Vector Sketch's SVG and PNG. Now with icons.
  - Vector Sketch's Export put SVG and PNG loose in the toolbar; now an opened panel in the button's shade ("Download as"), as in Palettes. Its Thick slider now shows its value.
  - Design tools' sliders were the browser's blue and of three widths: now the Accent colour, one width (Settings').
  - Single choices among more than four (ready ratios, ready curves, animations) were chips; DESIGN says a dropdown, so now dropdowns. Palettes' Filters stay chips: there you pick several at once.
- Left as they are (Claude): Vector Sketch's colours are circles without a word under each (a drawing toolbar, the colours have no names) and its Thick slider is narrower than Settings' (it sits in the toolbar).

### Design tools, second look (owner, 2026-10-08)
- **No tabs: one column of cards with titles** (owner), as Settings: Aspect ratio, px ↔ rem, Type scale, Fonts, Shadow, Easing, Animation.
- **The switches were not gro's** (owner, with screenshots: a long line with a dot): the CSS tab named the ball's line `.track`, which is also the switch's track, so its switches were drawn as that line. Renamed (`.rail`); CLAUDE.md now warns about both `.track` and `.panel`.
- **Ready curves and animations back as quick buttons** (owner: "I liked them better"), and ready ratios with them: the design check had turned them into dropdowns by DESIGN's "more than four: a dropdown". DESIGN now says ready-made picks to try one after another are quick buttons, however many.
- **Font weights** (owner): each font at a weight it has. gro's server now asks Google for every weight (Google leaves out the ones a font lacks; a variable font is still one file), the window reads which weights came, and a weight a font lacks moves to the nearest. Copy CSS asks Google for just the weights chosen.
- **Two sections** (owner, same day): Sizes and fonts (Aspect ratio, px ↔ rem, Type scale, Fonts) and CSS (Shadow, Easing, Animation), clearly apart. Claude: px ↔ rem goes with the sizes; each section has a big heading (22 px, not capitals, so it reads above the cards' capital titles) and a faded line saying what is in it, and the sections stand three times as far apart as the cards: told apart by size and space, no lines.

### New module in categories (owner, 2026-10-08)
- **Every kind at once, in categories, alphabetical inside each** (owner): Basics, Home Lab (was "Home server" in Claude's proposal), Creative, Everyday, Time, Info. The owner's order left out Everyday (ONE thing, Rediscover, Subscriptions); Claude put it after Creative and said so. Folder sits in Basics where a folder may go.
- **Edit has no Type** (owner): a module keeps its kind. Claude: names are no longer cut ("Disk Mon…"): they wrap onto two lines. A kind not placed in a category would show under Other, so a new module is never hidden; a unit test checks every kind is placed.
- **Then four categories** (owner, same day: "too many"): Basics, Everyday and Info became one, **Everyday** (owner, over Essentials, General, Dashboard); Public IP and RSS Feed moved to Home Lab (owner). Now Everyday, Home Lab, Creative, Time.
- **Six in a row at most, nothing chosen at first** (owner, same day): the squares get a little larger; a new module opens with no kind chosen (it used to start as a Note), titled New module, showing only Type, with Save greyed out until one is picked.

### Starting sizes (owner, 2026-10-08)
- **The owner's own size for each kind** (cells): Converter, Weather, the monitors but Network, Pi-hole, Calendar, Time past, Timer 4 × 3; Note 3 × 4; ONE thing 4 × 1; Rediscover, Network Monitor, Clock, Countdown 4 × 2; Search 3 × 1; Settings 1 × 1; Subscriptions 4 × 4; Docker 4 × 5; RSS Feed 6 × 8; Palettes and Vector Sketch 2 × 2; the rest as they were. **Disk Monitor shows Circles to start.**
- **Text: as large as its words** (owner: "as large as Name and Text size makes it"). Claude: measured when it is saved, in the font, weight, case and letter spacing it will have, at its text size, plus the tile's inner space; at most a row wide.
- **Palettes and Vector Sketch at 2 × 2: a slightly bigger icon, no name** (owner). Claude: the name shows only beside the icon on a wide tile (half again as wide as tall).
- Claude checked the owner's dashboard: its one Disk Monitor is set to its own style (nested), so the new default does not change it. Existing modules elsewhere that had Bars without choosing it would now show Circles, as modules follow gro's defaults.

### Joined tiles drawn from the group's outline (owner, 2026-10-08)
- The owner showed three glitches. **Converter beside a shorter ONE thing** lost its rounded top-right corner and stuck out into the gap; **a column of three with a fourth beside the middle** showed small squares in the inner corners. Cause: a side counted as joined along its whole length if a neighbour touched any of it (a known shortcut, marked in the code). Now each member is cut from the group's outline pulled in by the gap: joined only where a neighbour really is, the gap and a rounded corner along the rest, the gap open at inner corners. Tiles alone are drawn as before, and the old tests still pass unchanged.
- **The Search arm** had notches where it left a tile joined above or below (its own corners on the tile's side were rounded), and stopped short of the tile's bottom (it is thinner than the tile, centred). Now its corners there follow the tile's (square where joined), and it sits flush with the tile's top or bottom where nothing is joined, instead of leaving a strip too thin for a curve.
- Checked on the owner's own groups and look (Gap 14, Corners 9), copied into the preview without any of their text.
- **Then (owner, next day): inner corners curve too, and a 1 px gap at the Search arm.** A group's inner corners now get a small curved piece at the tiles' corner radius (as far as the edges beside allow). Found at 14× zoom: such a piece drawn the other way round from its tile cancelled out where they overlap and left a hairline hole; every piece is now drawn clockwise, as the tiles are (a unit test checks). The Search arm's joining curves met the tile edge to edge, which leaves a hairline of the page between two shapes; they now reach 1 px into the tile and the arm. The owner wants the grow-out (the Search arm) used on more things later, so it is worth getting exact.

## Switch labels: a short name plus a grey line (2026-10-09)

- A switch's words are a setting's name (capitals), so long sentences read loud. A switch now takes a short name and, when it needs one, a grey helper line under it (`<small>`, styled like the sliders' `.caption small`). Group snap and Status dots use it.

### Special Characters (owner's brief, 2026-10-09)

- Owner's list of 30 characters, Latest (eight, each once, newest first) kept with the module, 4 × 3 cells, Clear in Modules, and a copy that works over plain http (gro on the home server). Tested in Chromium and Firefox (Playwright's Firefox installed with the owner's OK).
- Claude's calls: "Copied" shows as a tick on the button (the word does not fit a 28 px button) and is said to screen readers; Latest is hidden until something is copied; buttons grow from 28 to 44 px to fill a big tile; on a small tile only whole rows show.
- One copy helper (`src/lib/copy.ts`) replaces three copies of the same code (Public IP, Palettes, Design tools). Inside a window the hidden textarea goes in the window, since everything outside an open window cannot be selected. Clearing is a new field kind in Modules, `clear` (a Clear button that puts the value back to its default).
- One browser test stays Chromium only: the Design tools test asks for a Chromium-only clipboard permission, so it runs in Chromium only. gro itself copies fine there.

### Browsers (2026-10-09)

- Checked every module in Firefox (Playwright's Firefox): all work. Remaining Firefox test failures are the tests' own (Firefox measures an SVG outline with its stroke, ignores faked paste events, rejects the corrupt sample PNG in the bookmark test; Design tools grants a Chromium-only permission). Safari not checked yet.
- Fixed: Search's list closed again if you typed within 150 ms of returning from a tab it had opened (Firefox): the blur timer now hides it only if the field is still not focused.

### Screen colour picker: not built (owner, 2026-10-09)

- Asked for a 1 × 1 tile with a pipette that picks from anywhere on screen (Latest and Saved). Only Chromium has a pipette for web pages (EyeDropper); Firefox 155 has none, only screen sharing as a screenshot. Owner: "If I can't use pipette on both I don't want it." Both also need a secure page (localhost or HTTPS). Look again if Firefox adds EyeDropper.

### Percent in Converter, not a Freelance module (owner, 2026-10-11)

- A Freelance module (VAT or sales tax, markup and margin, tax to set aside, hourly rate, quote) was built on 2026-10-09 and never pushed. The owner: not a freelancer, and "will anyone use this instead of a calculator?" Claude agreed: the tile was a percentage calculator, and the rest is worked out once a year. Undone; the owner's own wish ("add or remove 25 % VAT, 30 % off 849 kr") became a **%** choice in Converter instead.
- One % field and the amount give all four answers at once, so no tax setting is needed and no rate is built in (the owner's rule from Freelance: tax rates are the user's own).

### Names: Dots and QuickKit (owner, 2026-10-11)

- The owner wanted names that sound like apps but still say what they are. **Vector Sketch → Dots** (the owner's own idea: drawing goes dot to dot), **Design tools → QuickKit** (picked from G and Q names). Palettes and Board keep their names (Swatch and Pinwall were offered; the owner changed their mind).
- Only the shown name changes: the stored kinds stay `sketch` and `designtools`. A module still named by the old default takes the new name when the dashboard loads (`RENAMED` in `simple.ts`); a name the owner typed stays.

### Uptime Kuma (owner's calls, 2026-10-11)

- Read through a **status page**, not an API key (owner's pick): no key, and the page gives each monitor's latest checks and a day's uptime, which the key's metrics do not. The owner picks the monitors on the page in Uptime Kuma. The connection's address is the status page's own address, so no extra field is needed for the slug.
- **List, Icons and Summary**, List first (owner's pick), as Docker; the List row adds the latest 30 checks as bars, Uptime Kuma's own look.
- Claude's calls: maintenance counts as up and pending is not yet down; uptime shows without decimals at 100 % and with one below; app icons by monitor name, as Docker's.

### Home Assistant (owner's calls, 2026-10-11)

- **Show readings, and switch lights and plugs** (owner's pick): only `light` and `switch` entities, only turn on or off; scenes, scripts, locks and the rest stay look-only. gro's first module that changes something at home; the server refuses anything else (`canSwitch`).
- **Things picked in Edit** (owner's pick), not an area or a Home Assistant label: a searched list with a switch each, in the order picked.
- Claude's calls: the token is the connection's key (never sent to the page); the switch shows the new state at once and reads Home Assistant back 0.6 s later; one layout (rows) for now.

### Nextcloud (owner's calls, 2026-10-11)

- All four parts (Storage, Recent files, Server health, Notifications), **each switchable in Edit** (owner). All start on; Server health needs an admin account and says so when the account is not one.
- Claude's calls: the connection's key is "username:app password" (one field, as the other connections), not a new form field; recent files through a WebDAV search (no extra Nextcloud app needed), each linked by file id (`/f/<id>`); a part that fails never hides the others.
- Tried against a real Nextcloud on 2026-10-11 and working. Nextcloud refuses to skip major versions on update, so an old image must be stepped up one version at a time.

### Since you last looked (owner's calls, 2026-10-11)

- Watches **Docker, Uptime Kuma and disk space** (owner's picks; Nextcloud updates left out).
- A **log, not a sentence** (owner): the latest N entries (N set in Edit), newest at the top, each with a date stamp, and a **Clear history** button. There is no "since you last looked" reset: the name stays as the owner chose it.
- Claude's calls: gro's server checks every 5 minutes so changes that came and went are caught; the last readings live in the database so restarts are quiet; a container added or removed is not an event (the owner's own doing); disks count at 5 GB, measured from the last time one was written down; a source that cannot be read is skipped (Uptime Kuma says what is down); events are not in the backup file.
- New devices (owner, 2026-10-11: "shouldn't New device on network be on Since you last looked?"): from Pi-hole 6's device list, each hardware address new once (the list of seen ones only grows); the devices already there the first time are not new. Pi-hole 5 is not asked (the owner runs 6).
- Backups (owner, 2026-10-11: "Backup freshness, if a backup has been made in gro or on my server"): gro's snapshots and downloads of the backup file are entries; freshness is a red line on top of the tile (a state, not an event) when the backup file, the copy that leaves the computer, is older than a limit set in Edit (7 days). The owner's server has no backup app in Docker (checked 2026-10-11); its own backups are watched once something makes them.

### Ports (owner's calls, 2026-10-12)

- Named **Ports** (was "Port conflict checker"): a list of every open port and what uses it, plus closing (owner).
- Lists the server's container ports (Docker connection) **and** the ports of the machine gro runs on (owner's pick); a search answers "is port N free?".
- Close on the machine's own ports too (owner, after asking why the desktop had none): it ends the program, only the owner's own (same user as gro, checked from /proc; never when gro runs as root or in Docker), never gro itself, asked first. System programs are marked "system" with no button.
- **Close = stop the container, asked first** (owner's pick), with Start to bring it back. The Docker proxy is never stopped: gro could not start anything again.
- Closing needs `ALLOW_STOP=1` and `ALLOW_START=1` on the server's docker-socket-proxy; until the owner adds them, Close answers with that. gro's first module that changes containers.
- Claude's calls: TCP only for the machine's ports (UDP lists are noisy and rarely "open" in the owner's sense); a program gro may not see gets a guess from the port number; stopped containers show their ports from their settings, so Start is there.
- Naming ports (owner: "this is where I wanna handle my ports"): any row can be named by the owner, replacing what gro found or guessed; stored in the module (`names`).
- System programs ("unknown", "probably") stay look-only (owner, 2026-10-12): closing them needs admin rights. A desktop password window (pkexec) was considered, but it only works on a Linux desktop, never on the server where gro is heading (and Claude's tooling blocked the privilege-raising code). The owner's own programs and containers keep Close.

### LAN drop (owner's calls, 2026-10-12)

- **Both ways** (owner): desktop to phone and phone to desktop. The phone needs no app: a QR code on the tile opens gro's own phone page (`/drop`).
- **Gone after a day** (owner), changeable in Edit; **files up to 200 MB** (owner). The upload limit for the whole server went from 40 MB to 210 MB (`BODY_SIZE_LIMIT` in `package.json` and the Dockerfile).
- Claude's calls: files on disk beside the database rather than inside it (a 200 MB file would bloat `gro.db` and its snapshots); not in the backup file; the QR code points at the home-network address when the desktop opened gro as localhost; files go up as raw bytes (a text/plain body is refused by SvelteKit's cross-site check), with an upload progress bar; the phone page takes the dashboard's colours.
- `pnpm dev` answers the home network and Tailscale too (`server.host` in `vite.config.ts`, owner's OK), so the phone reaches gro on the desktop; before, it only answered `[::1]:5173`.

### Several dashboards (owner's calls, 2026-10-12)

- **Switching with a Dashboards tile** (owner's pick, of a tile, name tabs along the top, or phone-style dots): everything is a module, so no fixed bar takes room; plus the empty-area menu and Alt+number, and each dashboard has its own address (`/d/<id>`) for a bookmark or Brave's new tab.
- **Each dashboard its own look** (owner's pick): Settings, background picture and snapshots belong to one dashboard; a new one starts as a copy of the current one's look and picture. Connections, LAN drop and Since you last looked stay shared.
- Claude's calls: Home is always there and cannot be deleted (it is `/`); a new dashboard starts with a Dashboards tile so there is always a way back; deleting one asks first and takes its snapshots and picture with it; the backup file keeps Home where older files had the dashboard, so they still import; the browser extension saves into another dashboard through a path starting `@<id>`, so the copy the owner has keeps working. Found while testing: Enter and the name field closing both created a dashboard (now once), and showing rename and delete on hover made a pill wrap away from the pointer and back (they now keep their room).
- The Dashboards tile, second round (owner): design options in Edit (Style, Size, Layout, the one shown Filled or Bold, Show + New), and **all four switch animations as a choice in Edit** (owner: "All. You can choose in Edit."), Grow from the button to start, plus None. The filled button had been the tile's accent mixed with transparency, a colour outside the palette (the owner caught it); it is now the accent itself with text from `textOn` (`theme.ts`).
- Third round (owner: "Slide doesn't work and others look weird"): the transitions named their keyframes `-global-gro-…`, which Svelte compiles to `gro-…`, so none ran and the browser's half default showed; fixed and checked frame by frame in Chromium (the pane pauses animations). Pop showed the new tiles, hid them, then popped them; the tiles (content and shape) now stay hidden from the new page until they pop. The names took long because each page fetched the list itself; the page now keeps it between dashboards. Squares are square (the icon over the name). Each dashboard can have an **icon** (gro's own) and a **colour** (a palette role, never a free colour), set from the pencil on its button, stored with the dashboard (schema `icon`, `colour`). **Align** Left or Centre in Edit.
- Fourth round (owner: "it doesn't slide back", "it takes too much time"; asked whether to settle for one dashboard, and whether Homarr, Dashy, Heimdall have several: Homarr has boards, Dashy pages, Homepage tabs, Heimdall one): kept, and fixed. **Switching is one for all dashboards** (each dashboard's own tile had its own, so Home's still grew back); a change in any Dashboards tile is written into the others, and a new dashboard's tile copies the one it was made from. **Switching is instant**: one page (`/?d=<id>`) instead of a page per dashboard, dashboards kept in memory and the rest fetched in the background, and a new one shown from what the server made; a switch now takes only its animation (about 0.5 s, measured), checked frame by frame both ways.
- Fifth round (owner): the buttons **fit the tile they are in** (Row shares the width, Column the height, Squares the biggest squares that fit, text sized to the longest name); **"+ New" is gone**: the number of dashboards is set in Edit (more adds empty "Dashboard N", fewer deletes the last ones after asking, never Home). Claude's calls: Squares lay themselves out to fit (Row/Column apply to Pills and Text); Size now scales the text; the pencil's panel takes the buttons' place instead of covering them (modules never paint their own backgrounds). Found while testing: the number field reset itself each time Edit redrew, undoing More.
- Sixth round (owner: a Dashboards tile turned huge after changing a button's icon, then went back about ten seconds later; the panel hardly showed in a low tile). Cause: changing a name, icon or colour rewrote the whole dashboard from the server's copy, which could be older than the page's (a resize not yet saved), until the page saved again. Now name, icon and colour live in their own columns (`dashboards.icon`, `colour`, `name`), apart from the tiles: neither can undo the other. The panel floats by the tile (a popover, `.panel`), below it or above when there is no room.

### Dots: Shapes (owner's calls, 2026-10-12)

- A drawing mode that places shapes instead of joining dots, for trying out logos, icons and patterns ("like architects play with Lego"). **A mode inside Dots** (owner's pick), not a new module: the same canvas, grid, mirroring, undo, drawings and export.
- **Move dots after drawing** (owner): the Move tool drags a line's dot to another dot, and every line through it follows.
- Claude's calls: six forms (square/rectangle, circle/ellipse, half and quarter circle, triangle, right triangle) drawn as a 1 × 1 form stretched to a box of whole cells, turned in quarter turns and flipped inside it; Turn swaps a non-square box's sides about its middle; shapes lie with the fills, in their own order (To front, To back), under the lines; keys in Move (arrows, R, Delete, Esc).
- Second round (owner, same day): shapes are **outlines until filled**; **Fill works as a paint bucket** on areas closed off by lines or shapes; **every dot of a line shows in Move**; Fill's icon is a paint bucket. Claude's calls: the bucket rasterises the drawing (mirror copies included), floods from the click and grows the area a little under the lines so no gap shows, then stores the outline as one path (`Area`), so it stays sharp at any size and exports as vector; an area or shape clicked in the same colour empties; old per-cell fills stay readable.

### Dots renamed Dotshape (owner, 2026-10-12)

- Dots is now **Dotshape** (it draws shapes as well as dots). The stored kind stays `sketch`; a module still called "Dots" or "Vector Sketch" takes the new name on load, a name of the owner's own stays.

### gro's own colour picker (owner, 2026-10-13)

- The browser's colour picker was slow to drag (each step went through the whole dashboard) and looked foreign. Owner picked a **square and slider** picker (over a colour wheel or swatches first).
- Claude's calls: it opens from the existing colour inputs (`use:picker`), so their look and code stay; while dragging it sends a change at most once a frame and settles (saves) on release; the palette's five colours and the last eight picked (kept in this browser only) under it; in the top layer inside the window, closing on Esc or a click outside without closing the window. The square's and hue slider's gradients and the handle's white and black ring are fixed colours, the colours being picked (an exception to palette-only colours).
- Also found: a change to one module made every module fetch again (fixed 2026-10-13, BoardView keeps each module's settings until it changes).

### YouTube (owner's calls, 2026-10-14)

- Owner: cards with thumbnails like RSS Feed's, columns by the tile's width; play in a gro window with an open-on-YouTube icon; Shorts hidden; × hides a video for good.
- Claude's calls: no Google key: each channel's free feed of long videos only (playlist `UULF` + the channel id without `UC`), which leaves Shorts and live streams out without checking each video; channels found from YouTube's own search and channel pages, read by gro's server (the module fetcher stops at 512 KB, YouTube's pages are ~1–3 MB), with the cookie that skips Europe's consent page. This can break if YouTube changes its pages; the feeds themselves are long-standing. Thumbnails and channel faces through gro too (kept in memory), so tests stay offline. The player is youtube-nocookie.com. Up to 30 videos, every 30 minutes, the last 500 hidden ones remembered.
- `.claude/launch.json` also has `gro-preview-online` (no `GRO_TEST`, port 3400 or the next free one), for looking at things that need the internet.
- Second round (owner, same day): **Play small** in the bottom right corner while the dashboard stays usable; **channels remembered** when the tile is deleted; **the search on top and prominent** (the owner typed in Name five times). Claude's calls: the small player is fixed in the corner (not draggable, not a window); switching big ↔ small starts the new player where the old one was (the player reports its time with `enablejsapi`); the channels are one list on gro's server (`youtube` table), written whenever the list changes in Edit and filled into a new tile's empty list ("The ones you had before."); the search field is focused when the window opens.
- Third round (owner, same day): the small player is **draggable**. Claude's calls: by its title bar; kept 8 px inside the screen; where it was left is remembered in this browser (as distances from the bottom right corner, so it stays by its corner when the window changes size).

### Movies (owner's calls, 2026-10-14)

- Owner: OMDb + TMDB (two free keys); a search on top; small cards like RSS Feed's that open the movie in full; length shown; actors as small pictures; where to watch in your country like Google's list.
- Claude's calls: TMDB for search, posters, cast and where to watch (JustWatch's lists, which TMDB carries; no prices and no deep links, so Watch opens TMDB's watch page), OMDb for IMDb, Rotten Tomatoes (critics) and Metacritic by the IMDb id; OMDb and TMDB are connection kinds with a fixed address (filled in and greyed in the form), the first of each kind is used, no picker in Edit; Rotten Tomatoes is linked through its search (OMDb gives no address); pictures through gro (`/api/movies?img=`), kept in memory; a movie kept 6 hours, a search 10 minutes; cards up to 24; countries: 13 to pick from, Sweden first. TMDB's required notice and JustWatch's credit in Settings → About and under the list.
- Second round (owner, same day): **setup steps in Edit** ("Sorry, but…"); **random new movies and series on every reload**, nothing saved. Claude's calls: "new" is TMDB's most popular movies and series first out in the last six months that can be watched (stream, free, rent or buy) in the chosen country, the top 40 of each kept 6 hours, 12 picked at random per load, each with its scores (OMDb, kept 6 hours per title, so at most a few hundred OMDb asks a day of the free 1,000); a shuffle button for new picks without reloading; search covers series too; the old saved cards are gone (a value left in a stored module is ignored). Edit's steps are a new field kind `help` (words and links, no value).
- Third round (owner, same day): the cast wraps into rows instead of scrolling sideways; where to watch goes into columns when there is room.
- Fourth round (owner, same day): 30 random new ones on every load (from about 80: the 40 most popular new movies and 40 new series), still each title's scores kept 6 hours, so OMDb's free 1,000 a day is not reached.
- Fifth round (owner, same day): **Load more** at the bottom. Claude's calls: 30 more each time, none shown before (the page sends the ones it has); the pool grew to the 60 most popular new movies and 60 new series; the button goes when fewer than 30 come back.

### News (was RSS Feed): kinds of news, the week's biggest (owner's calls, 2026-10-14)

- Renamed RSS Feed → **News** (existing tiles take the new name unless named by the owner); moved from Home Lab to Everyday.
- Seven **kinds**, ticked like topics and mixed with them by time: News, Good news (the world, English), Sports, Music, Entertainment, Tabloid, Science (easy reading). From the countries under News from (the owner can pick where they live and where they come from).
- Owner: most people tick and are done, so the default is everything new; for "a few big ones to keep track of the world", **How much**: Today's / Week's biggest, and **Fine-tune** numbers per kind. How much applies to the kinds only: "If you choose something specific you probably want everything."
- Owner: gro keeps the weekly list. Claude's calls: every 3 hours, only lists a tile asked for in the last 8 days; a story's points per reading = places from the bottom of its list + 2 per other outlet Google groups with it (Google News's own clusters); size = the sum over the span, so high up, widely covered and long on top all count; stories published before the span (plus a day) are left out (a feed can carry an old one); several countries by turns (the British lists are longer and took every place before); the same story once (by headline); short names for tabloid feeds with long titles. Sources: Google News top stories and sections (SPORTS, ENTERTAINMENT, SCIENCE), a Google News search on music sites, Good News Network / Positive News / Reasons to be Cheerful, ScienceAlert, and tabloids for SE, GB, US, DK, FI (Norway's VG feed was not entertainment, Bild's mixed; left out).
- Second round (owner, same day): **How much and countries per kind** ("regular news from Sweden and science from the world"), replacing the one How much and Fine-tune. Claude's calls: each ticked kind a row like a topic (How much, How many, From); "World" = international news in English (Google News's World section and US-edition sections, ScienceAlert for Science, British and American tabloids); a kind with no countries of its own uses News from; kinds stored the first way (a bare number and one `amount`) are read as before. **Live blogs left out** (owner saw "DN Direkt" as the week's big news: one page updated all day under changing headlines stays on top of Google's list and piles up points); also from lists gro read before the filter.
- Third round (owner, same day): Music and Tabloid dropped ("basically entertainment"; stored ones are passed over); Tech, Business, Health, Local and Gaming added. Claude's calls: Tech, Business and Health are Google News's sections; Local is Google News's local section for a city typed in its row (the first country under From, or News from, gives the language); Gaming a Google News search on the gaming sites topics already use. The countries dropdown's words were white on the browser's white list (a local rule set them to the page's colour): now black, as everywhere. The biggest are asked for as a JSON list (a city may hold any character).

### News: articles read in a gro window (owner's calls, 2026-10-14)

- Owner: an article opens in a gro window so you need not leave gro, choosable in Edit; an open-in-a-new-tab icon on the card's corner on hover, like YouTube's.
- Claude's calls: most news sites refuse to be shown inside another page (SVT, DN, Aftonbladet, BBC and The Guardian checked), so a **reader view**, not the site: gro's server reads the page with linkedom and keeps the article with @mozilla/readability (two packages added, with the owner's OK; part of gro's `package.json`, nobody installs them by hand), then keeps only plain article tags (no scripts, styles or attributes but https links and pictures, which come through gro). Google News links are decoded through Google's own page signature and its `batchexecute` call (can break if Google changes it). Default Open in is now the gro window. Paywalls: only the free start, with a note. Kept an hour.
- Same day, after the owner's try: most Google News articles said "Google News did not give the article's address", and the window did not scroll. Cause: Google answers "429, unusual traffic" after too many asks from one address (Claude's testing that day used it up; the block lasts hours). Google's newer links hold no address to read without asking, and looking the headline up in Bing or DuckDuckGo found too few (and one cut gro off). So: gro waits an hour after a 429 instead of prolonging the block, remembers addresses it found, and the window says so plainly with an Open it on the site button; articles from other feeds (Good news, own feeds, ScienceAlert) never ask Google. Fixed the scrolling (the article scrolls inside the window). **Open:** if Google keeps refusing in daily use, the kinds could move to sources with direct links.

### Wikipedia (owner's calls, 2026-10-14)

- Owner: search; the first section in the tile; a link to the whole article; random articles as cards on load (like Movies) so it does not look empty.
- Claude's calls: Wikipedia's own API (no key), one ask for twenty random articles with their openings and pictures, the pictured ones with a real opening first (random articles are often stubs: insects, small counties); six cards and a shuffle button; English by default, nine other languages in Edit; pictures through gro's `/api/picture` (now kept a day by the browser); in Everyday. Its cards are not called `.card` (the windows' sections' shared style gave them padding).

### gro logo (owner, 2026-10-14)

- Owner: a module with just the logo, sized with the tile; placed top/bottom/left/right/centre in Edit; background colour or transparent. The logo file moved from the repo's root to `static/gro-logo.png` (where the app's icons are; served as /gro-logo.png).
- Claude's calls: the background is the tile's own Background (with None for see-through), as for every module, not a setting of its own (modules never paint their own backgrounds); Place is a dropdown (five choices); starts 3 × 1.5 cells, the logo's shape; in Everyday.

### Every name a band; tiles hand scrolling to the page (owner, 2026-10-14)

- A shown name looks like a Note's on every module (the band, 18 px, centred, the Accent line), not the small header strip any more; the frame has no other look now.
- A tile that scrolls lets the page take over at its top or bottom (the tiles' `overscroll-behavior: contain` removed; windows, like News's reader, keep it).
- Asked why Settings saves at once and Edit waits for Save: Settings is the whole look, seen changing behind the window, with Ctrl+Z and snapshots; Edit is one module's content, where half-done changes could break it and Cancel discards all. Edit waiting for Save was decided (2026-09-24); Settings saving at once was never decided, it grew that way. Offered: Edit live too, or Settings with Save, or leave it. **Owner: leave it as it is.**

### LED Sign in a row, round ends; Palettes colours dragged (owner, 2026-10-14)

- LED Sign: the lines in a row like a ticker, "space, star, space" between them. Claude's calls: 6 dark columns, a 7-dot star, 6 dark columns; the next line joins when the end of the stream shows on the board; with less motion wanted, still one line at a time. Ends: Square / Round; Round sets the tile's shape to circle (a pill on a wide tile) and leaves the dots past the round ends out.
- Palettes: a bar dragged left or right changes place, its lock with it; pointer events, a 6 px move before it counts, never from the bar's buttons or hex.
- Second round (owner, same day): twice the space round the star (12 dark columns each side); **Between lines** to pick the mark: Star, Dot, gro “g”, Pac-Man, Smiling face, Arch, Fedora, Ubuntu, Debian, Windows, Apple. Claude's calls: each drawn by hand on the sign's 7 rows (the logos are small dot versions, as a cheap sign would have them; Ubuntu a broken ring with three heads), checked in a picture; a dropdown (eleven choices). gro logo: room round the logo, a tenth of the tile's shorter side.

### Themes (owner, 2026-10-14)

- Owner asked whether a theme could be saved, not only the colours. Built as offered: the whole look under a name, used again on any dashboard.
- Claude's calls: a theme is the look's visual parts (`THEME_KEYS`), not Your name, Group snap, status dots or Gooey; shared by all dashboards (on the server, like connections), with its background picture copied in and out (a theme without one takes the dashboard's picture off, since a theme is the whole look); using one asks first instead of an undo (the old picture is replaced on the server); the theme worn is ringed (compared part by part, the picture by whether there is one); in the export file and restored from it. Saved palettes stay as they were (colours only).

### New logo (owner, 2026-10-15)

- Owner drew a new logo, letters and icon, as black SVGs in `static/`, and asked for the old `gro-logo.png` to be replaced and deleted.
- Claude's calls: the gro logo module gets **Logo**: Letters (default, the old logo was letters) or Icon. The files are black only, so the module draws them as a mask in the worked-out text colour: black on a dark theme would vanish, and the colour rule says text colour is worked out. App icon and favicon (`static/icon*.png`, `icon.svg`) not changed: asked first.
- Owner, same day: the new icon for the app and the tab too; the module renamed **Logo**; your own logo can be uploaded and its colour changed; Edit says a plain .svg is needed for the colour.
- Claude's calls: the app icon keeps the old look (logo light `#ebe4da` on the dark `#2b2a2a` rounded square), drawn by the existing `scripts/app-icons.mjs`. Choices **gro letters / gro icon / Your own** (one segmented picker). An uploaded SVG is kept as it is (other pictures are shrunk to PNG as before) and drawn as a mask, so any SVG takes the colour: a many-coloured SVG becomes a one-colour silhouette, which is why Edit says "plain". The "is it an SVG" answer is stored with it (`logoSvg`) rather than guessed from the address. Your own also takes a web address. Modules still named "gro logo" are renamed Logo on load, like Dotshape and News.
- Owner, same day: the Logo's Colour also offers Tile, Primary, Secondary and None, as Background does. Claude's calls: palette colours are stored by name and drawn from the page's palette, so they follow a palette or theme change; **None** shows the logo file in its own colours (gro's logo then black, an own SVG as drawn), since a see-through logo would show nothing.
- The sprout came back in Brave's tab (owner, same day). Cause: the service worker's new version waited for every gro tab to close, never true for a new-tab page, so the first one kept serving its stored `icon.svg`. Claude's fix: a new version takes over at once (`skipWaiting`, `clients.claim`); the icons are asked for as `?v=2` so Brave's own icon store fetches them again. Raise the number when the icon changes.

### Groups look like one tile (owner, 2026-10-15)

- Owner: no border between grouped modules; one shape with smooth outer and inner corners at Settings' Corners. The shapes already did that; the dashboard's border was drawn round every member. Claude's fix: for a joined group it is drawn as Edit group's border is (under the tiles, twice as wide, so only the outside shows). Edit group's own Border still wins when set (0 there means none).

### ONE thing and Rediscover taken out; New module in five columns (owner, 2026-10-15)

- Owner: remove the two modules; New module's kinds five in a row instead of six.
- Claude's calls: the owner had no tile of either kind, so nothing is converted; one left in an old snapshot or backup file shows as an empty tile, to delete. Bookmarks no longer note when they were opened from gro (only Rediscover used it); the `visited` dates already stored are left, unused.
- Owner, same day: names in New module wrap only between words. Claude's call: a single word too long for its square (Subscriptions) is set just small enough to fit, from its letter count, rather than cut.

### Card columns alike (owner, 2026-10-15)

- Owner: YouTube, Wikipedia, Movies and News went to three columns at 9.5, 9, 10 and 10.5 cells; make them consistent. Their text was the same (13 px); each had its own minimum card width (12, 13, 15, 14em). Offered: columns by the grid (recommended), one shared card width, or a Columns choice per module. Owner: by the grid, one column per 2.5 cells, with a floor; and Text size for Wikipedia and Movies too.
- Claude's calls: the floor is 10em a card, done in CSS (`--cols` is the most the grid allows, the browser drops one when cards would be narrower). News no longer forces two cards in a row on a narrow tile. Movies' "where to watch" list keeps its own 15em columns (it is not cards).
- Owner, same day, after trying it: 3 cells a column, not 2.5.

### One item opens in a window, in all four (owner, 2026-10-15)

- Owner: Movies and Wikipedia opened an item inside the tile, YouTube and News in a window. Offered: all in a window (recommended), all in the tile, or a choice in Edit. Owner: all in a window.
- Claude's calls: Movies and Wikipedia use News's way (gro's window, grown out of the card or search match, at the tile's Text size; it scrolls, the window does not). The tile keeps its cards, so there is no Back; Esc or a click outside closes. The window is titled with the module (Movies, Wikipedia), the item's title is inside. A lookup that fails closes the window and says so in the tile.

### Reading windows (owner, 2026-10-15)

- Owner: the whole Wikipedia article in its window, looking like News's; more in the Movies window, where to watch as a card beside the facts (also a card); all these windows (not YouTube's) looking better, with ui-ux-pro-max; phones noted for later (TODO, Deferred).
- Claude's calls: one reading look for News and Wikipedia (`ReadingArticle.svelte`: about 65 letters a line, line height 1.65, the lead picture whole, never cropped). Wikipedia's text comes from its own API as plain text with section headings (News's reader on a Wikipedia page brought the infobox along as clutter), up to References / See also / External links in the ten languages offered. The Movies window at 15 px, centred, cards in the `--well` shade (no lines); Metacritic moved into Details; the trailer is a link to YouTube. News's line under the title no longer repeats the site when the author is the site. "All modals" read as the reading windows, not Settings or Modules.

### LED Sign and Logo (owner, 2026-10-15)

- Owner: Between lines without gro “g”, Arch, Fedora, Debian, Ubuntu, Windows and Apple, with – and | added, and your own mark; the sign's colours the palette's plus Own (the classic LED colours were the owner's call on 2026-10-07: changed by the owner). Logo: opacity, and an outline (asked: a line round the logo, not a hollow logo).
- Claude's calls: one own mark per sign, drawn on a grid as tall as the letters and 11 dots wide; the palette's five colours with Primary the default (signs on the old default, red, now show Primary; a sign stored with a classic colour keeps it). The outline is an SVG filter (feMorphology) on a wrapper round the logo, so it follows the logo's own shape, including an own PNG's; its colour defaults to Primary so it shows against the logo's Auto colour. Opacity is for the whole logo with its outline.

### Dashboards button colour; gro logo on the LED Sign (owner, 2026-10-16)

- Owner: the Dashboards tile's buttons in a colour of choice; the mark the owner drew on their LED Sign added to Between lines as "gro logo".
- Claude's calls: Button colour is one setting for the tile's buttons (the palette's colours or Own, Auto as before); a dashboard's own colour (its ✎) still wins, and the one shown is marked as with own colours (bold, ringed), since a fill in the accent could match the button colour. The gro logo mark is copied from the owner's drawing (10 dots wide).
- Owner, same day: gro logo first and the default; Button colour "not changing". Cause: every one of the owner's dashboards had its own colour (✎), which Button colour gave way to. Now Button colour, when set, wins in its tile; a dashboard's own colour shows when it is Auto. Signs on the old default (Star) now show the gro logo, as do signs set to a mark taken out.

### Resize handle (owner, 2026-10-16)

- Owner: the corner bracket looked bad and sat outside the tile (in the gap); a small dot instead, like Status dots, a couple of px inside the bottom-right corner, a lighter or darker shade of the tile.
- Claude's calls: 7 px, its centre 7 px in from the tile's corner along the diagonal plus the curve of a rounded corner (so it stays inside a circle tile too); the tile's text colour at 30 % for the shade (55 % under the pointer); a 20 px press area, larger than the dot. DESIGN, Shape and depth.

### Settings tile quick settings (owner, 2026-10-16)

- Owner asked what fast settings a bigger Settings tile should have. Offered (recommended): by size, themes and Snapshot now from 4 × 3 cells, then palette, three tile sliders and two switches from 6 × 6; or pick-your-own; or themes only. Owner: recommended, plus the background picture.
- Claude's calls: using a theme still asks first (it replaces the whole look, which undo does not cover); the background picture from a file only in the tile (a web address stays in the window); a medium tile with no themes says how to make one. Picture code moved out of Settings.svelte into `background.ts`, used by both.
- Owner, same day: the middle size too empty; design it better (ui-ux-pro-max). Claude's calls: the middle size also gets the palettes (as round swatches, eight in a row) and the two switches (as square toggles, Control Centre style); blocks in a shade of the tile; the picture as a thumbnail with its Dim; two independent stacks on a wide large tile.
- Owner, same day: no middle size; everything from 3 × 3 cells. Claude's calls: denser to fit 240 px (a 1920 px screen): the two dot switches as round icon toggles in the top row, theme chips on one line, the picture thumbnail is its own Choose button with Dim beside it, one line a slider; no section captions. Measured: nothing cut off at 3 × 3 (1920 px) or on a wide tile.
- Owner, same day, after seeing the compact one: back to the earlier layout (shaded blocks, square toggles, the bigger thumbnail), the whole of it from 3 × 3 cells and no middle size; it scrolls at that size.

### Spotify module (owner, 2026-10-16)

- Owner asked for system controls (volume, brightness, Spotify). Explained: a page cannot change the computer's volume or brightness, gro's server only its own machine's; Spotify can be controlled from anywhere through its Web API (Premium for control); Apple Music, YouTube Music, Tidal and Deezer have no such remote control. Owner: the Spotify module, with the 10 latest playlists.
- Claude's calls: Spotify's PKCE login (only a Client ID, no secret kept), the login on gro's server in its own table, never sent to the page and not in the export file; the Redirect URI shown on the tile with Copy; since Spotify accepts only https or 127.0.0.1, a gro reached over plain http elsewhere (the server later) gets the paste route (`http://127.0.0.1:8888/callback`, the address pasted into the tile). "Recently played" is built from Spotify's recently played songs: the playlists, albums and artists they were played from, each once (Spotify has no list of recent playlists as such); some of Spotify's own mixes are hidden from outside apps and show as "A Spotify playlist". Asked every 5 seconds while the tab shows, the bar moving on between; volume sent on release, not while dragging.
- Not checked against Spotify itself: the browser tests use sample answers, and gro has no Spotify app of the owner's yet.

### One cell (owner, 2026-10-16)

- Owner asked for more 1 × 1 modules; offered 1 × 1 faces for existing modules (recommended first) and new one-tap modules. Owner: Weather, System, Disk Monitor, Time past and Calendar with a face that grows the module out like Search; Spotify's cover with play/pause; Theme switch, Snapshot, Dice, Coin flip. Not: Pi-hole/Docker faces, Clipboard; later: Next dashboard, Quick note.
- Claude's calls: one wrapper does the growing for all five (`GROWS` in `ModuleView.svelte`, the grown copy is the module itself at a bigger size: Weather and the monitors 5 × 3 cells, Time past 4 × 4, Calendar 5 × 5), showing everything there (all monitors, disks, spans) whatever is switched off for the tile. Faces: Weather the temperature with its drawing; the monitors and Time past one ring (`Dial.svelte`) picked in Edit (Disk Monitor's under its disk list); Calendar a tear-off page (weekday, date, a dot for today's events). Theme switch asks only when the worn look is no saved theme (it would be lost), not at every tap. Dice and Coin keep nothing.
- Owner, same day: the grown part was brighter than its tile, so a grouped tile's no longer looked part of the group. Cause: tiles take Solid (the owner's 30 %), the grown shape was painted solid. Claude's fix (in `GrowOut`, so Search's and Note's too): the shape takes its tile's Solid, and under it the page's own background (Base and the picture, fixed to the window as the page's is), so it looks like the tile over the page and the tiles it covers do not show through.
- Owner, same day: in a group the grown part should become part of the group's shape (no colour step, no gap, an arm or block morphed out), growing left when the tile is on the group's left. Claude's calls (`grow.ts`): it grows away from the side with most of the group (Search's field too), covering its own tile; joins worked out on the tiles' cells, not their drawn shapes (a member's drawn shape carries the group's inner curves, 10 px past the tile, which hid the join at first); square corners where group tiles touch, curves at the corner size where its edge meets the group's outline or a group tile reaches past it; half the gap in only on its free sides.
- Owner, same day (on their screenshot): still a shade lighter than Spotify, a 3 px gap, and Calendar (under the group) grew left. Measured on a copy of the owner's dashboard: a see-through tile's own drop shadow (Shadow depth) shows through it and darkens it; the grown part had none (grown 62 vs tile 59, after: 58). Fixes: the grown part takes the tiles' shadow under its see-through shape, as the shape layer does (Solid on the shape, shadow on the layer); on a joined side it reaches the group tile's drawn edge (half the gap past its cell); it grows left only from the group's left side, else right, turning only where the screen ends. Known: a tile low on the screen grows up, over the group tiles above it.
- Owner, same day: the shadow fell on the group where joined, a little gap showed at Spotify's corner, and scrolling left the grown part behind ("it should look and feel and act like ONE group"). Fixes (`GrowOut`, `grow.ts`): its shadow is clipped off the group's tiles as drawn; where a group tile's corner sits on its edge, that round corner is filled; the curve pieces are all drawn the same way round (two overlapping pieces drawn opposite ways cancelled out, the 2 px slot); it moves with the page on scroll (by its position, not a transform, so the page picture under it stays fixed), and Search's list follows too.
- Owner, 2026-10-17: corners still a little off, a gap while it grows, and it did not follow when the group was moved (a press on a tile is the grid's, so the grown part never heard it). Fixes: every group tile's drawn shape is cut out of the grown part (an SVG mask over the fill, the shadow and the page background under it), so nothing doubles over the group (the lighter fringe) and it starts as the tile itself (it had started as a rounded rectangle with the page background painted over a strip of Spotify); the clicked tile's face (or Search's magnifier) is hidden meanwhile. It follows its tile every frame (scrolling and moving alike). The light square in an inner corner is the page's grid dot, not a fault.
- Owner, 2026-10-17: "Why isn't it the actual module that animates and gets bigger?" Options given: keep the floating copy; draw the grown part with the group's own shape drawing; really resize the module (only into empty space). Owner: **2**. Built: the grid (`Grid.svelte`) draws the grown part as a temporary tile of the module's group (`GROW_IN_GRID` context, `grownCells` in `grow.ts`, half-cell units), kept relative to the module so it follows moves and drops; revealed by an animated clip rectangle; covered modules fade out (group tiles keep their shape). GrowOut only carries the content for it. The old joins, corner pieces, rect clip and cut-out masks for 1 × 1 faces are gone; Search's and Note's arms keep the floating shape.
- Owner, same day: opening Weather while Calendar was open took Calendar's background away (the grid held one grown part; Calendar never heard the press as outside, since a press on a tile is the grid's). Now the grid holds a list, and opening one asks any other open one to pull back, as a click outside would.
- Owner, same day: scrolling, the grown content trailed behind its module and caught up after. Cause: it was placed on the window (fixed) and moved back each frame after the page had scrolled. Now it is placed on the page (absolute in the top layer), so the browser scrolls it with the page; the frame-by-frame follow is only for the module moving on the page (drag, drop). Search's list the same.
- Owner, same day: "Shouldn't we just have one system for one thing?" Options: one system (Search and Note grow as whole cells, drawn by the grid; Search's thin arm goes) or two systems with the same rules. Owner: **one system**. Built: GrowOut is content only and asks the grid itself (`GROW_IN_GRID`); Search grows a row 4 cells wide at its tile's height, Note at least about 300 × 220 px in cells. The floating shape, the arm and its curves, the cut-out masks, the page background under it and `awayFrom` are gone. This replaces the 2026-09-30 arm (the earlier wish to keep the arm exact is superseded). The tablet drag test was flaky (it measured before the desktop layout was in place, failing on the earlier commit too): it now waits for it.
- Owner, 2026-10-18: the filling where the grown part meets its group (a group tile's corner turning square, the curves) appeared and went at once, a jolt. Cause: the group's outline is worked out with the grown part in it, and only the grown part was revealed gradually. Now, while it grows or pulls back, every tile of the group shows its outline from before plus what the growing rectangle has reached. Measured on the owner's dashboard copy: the first frame equals the closed page, the last the open one.

### Move to and Duplicate to another dashboard (owner, 2026-10-18)

- Owner asked for "Copy to" and "Duplicate to" a dashboard; asked which two (they were the same): **Move to + Duplicate to**; in a group, both for the module alone and for the whole group (**Move group to / Duplicate group to**).
- Claude's calls: the menu's second step lists the other dashboards (no long list of items per dashboard); `bring` in `board.ts` (pure, tested) adds the module or group as one block at the first free spot that fits on desktop, below everything on a stored tablet or phone layout; always new ids (a module moved and then undone here never meets itself there); the other dashboard is read fresh and saved before a Move takes it away here; Ctrl+Z undoes the taking away only. A short note at the bottom confirms (the save-error place, as a status).

### Ask (owner, 2026-10-18)

- Owner asked for an AI module for quick questions; told that a normal subscription (claude.ai, ChatGPT Plus, Gemini's paid plan) only covers their own apps: others need the API, paid per question (Gemini has a free tier). Owner: **all of them, picked in Edit**: Ollama (already running on the desktop), Gemini, Claude, ChatGPT.
- Claude's calls: each AI a connection (keys stay on gro's server); the answer streamed as plain text through `/api/ask`; the model from the service's own list with Automatic first (a fast, cheap one, so no model names go stale in gro); Short answers on by default (a quick-question tile); nothing kept (a talk is gone on reload; follow-ups until New); answers' Markdown drawn by a small escaping renderer of gro's own (no new package). Automatic skips models named uncensored, abliterated or nsfw (the owner's Ollama has some; they can still be picked). Tried end to end against the owner's Ollama (qwen2.5:3b: first words after 0.16 s). Not yet tried with real Gemini, Claude or ChatGPT keys. Lesson: a ReadableStream whose pull gives nothing is not pulled again; it reads on until it has text.
- `docker-compose.yml` maps `host.docker.internal` to the computer, so gro in Docker reaches Ollama there.

### Licence (owner, 2026-10-18)

- Owner's wish: open source and free for all, except that a big company using gro in a commercial product pays. Options given: AGPL + a paid commercial licence, PolyForm Small Business, Fair Source (FSL). Owner: **AGPL 3.0 (only) + a commercial licence** (dual licensing; it works because the owner holds all the code's copyright). `LICENSE` is the official text (copied from the system's SPDX licences, no download); README has a Licence section; contact through github.com/friction888 (Claude's default, no email published). The name gro and its logo are kept out of the licence (Claude's default). Still to do: if others ever contribute, they sign that the owner may re-license their part (a CLA); AGPL section 13 asks a networked program to offer its source, so Settings → About should link to the public repo once it is public. Not legal advice: a lawyer's look is worth it before selling licences.
- Port (owner, 2026-10-18: 3000 is a port many programs already use): gro's own port is **4760**, G-R-O on a phone keypad, not the usual default of any well-known program. In `docker-compose.yml` (4760:4760), the Dockerfile (`PORT`), `pnpm start` (`PORT` unless set) and `.env.example`; the Ports module names it "gro". `pnpm dev` stays on Vite's 5173; tests and the preview set their own ports.

### News pictures (owner, 2026-10-19)

- Owner asked for small pictures on News cards. Google News's feeds carry none, so the options were: the article's own picture found slowly, only where a feed has one, or "option 1" (outlets' own feeds) first. Owner: **the article's own, slowly**, as a **small square beside the headline**.
- Claude's calls: the feed's own picture first (media thumbnail, image enclosure, a picture in its text); else gro's server finds the article's og:image in the background (`cardpics.ts`), one at a time, **30 s apart when Google has to be asked** for the address (1 s for a site's own link), pausing an hour when Google blocks; found pictures (and "none") remembered 30 days in `news_pictures`. Only the newest 60 cards are looked up; the page asks again each minute while some are pending. A card narrower than 14em hides its picture so the headline keeps its room.
- Same day, owner: the picture on the **left**, the topic moved under the headline beside it, so the picture is as tall as headline and topic together (5.8em; 9em on Front page's wide card). Hidden on cards narrower than 16em.

### Module colours (owner, 2026-10-19)

- Owner: every colour choice offers Tile, Primary, Secondary, None and Own, with a Solid slider and the three most recent colours. Asked about **Auto** (unsure what it did): told it is the colour gro works out to stand out on the tile and follow the palette, and that "Tile" text on a Tile background would be invisible. Owner: **keep Auto, first**. LED Sign's and Dashboards' extra choices (Base, Surface, Text): **the same five everywhere**; signs and buttons already set to them still draw them.
- Claude's calls: one value per colour (`primary/60`), so nothing needs migrating and untouched modules store nothing; Recent is the colour picker's own list (this browser); a bookmark's brand icon is fetched in the plain colour and its Solid applied as opacity; Logo keeps its whole-logo slider, renamed **Solid (the whole logo)**. Background got Recent too. Not changed: Settings' palette colours and the dashboard's and Edit group's Border colour (not module colours).

### Calendar day window (owner, 2026-10-19)

- Owner: a click on an event opens a little window in the middle like all others, zooming from the calendar; events as cards: title, time, place and whatever else the calendar has; Google Calendar's event colours in gro.
- Claude's calls: one `small` size in the window shell (440 px, `height: fit-content`, since a modal dialog stretches between its insets on `auto`); it grows from the whole calendar tile; Upcoming's events open their day too; the server now passes place, notes (HTML stripped), link and a colour (`COLOR`, or the calendar's own) per event.
- Google's secret calendar address (.ics) does not carry event colours. Options given: sign in with Google, one calendar per colour, or leave it. Owner: **sign in with Google**. Claude's calls: a Desktop app client (no address to register with Google; the login comes back to 127.0.0.1 or is pasted, as Spotify's), read-only scope, every calendar ticked in Google Calendar, the app's own event colours (the API lists older, paler ones), a switch in the Calendar's Edit next to the link (both can be used). Same day: Google would not let the owner publish the app without a home page and privacy policy of their own, so the app stays in **Testing** with the owner as test user; the sign-in then lasts 7 days, and the Calendar says when it has run out (also without Upcoming). Edit's steps rewritten to that. Then the owner's first real try worked (75 events, all with colours) once the Calendar API was turned on in the right project, but the month's dots were one colour and the link brought the same events again: dots now take the events' colours, and each event shows once. Owner: setup notes as drop-downs (all `help` fields, closed to start).

### Ready-made groups (owner, 2026-10-19)

- Owner: "group modules" that arrive as a group, whose small modules can be taken out, and asked for suggestions. Claude recommended ready-made groups as plain data (several presets and their places), not a new kind of module, so on the board they are ordinary groups; owner agreed, four to start: Quick settings, Home lab, Today, Desk tools.
- Claude's calls: a fifth category in New module's Type, **Ready-made groups**, offered on the dashboard only (a folder in Flow has no groups); nothing to set in the window, Save places it; placed with `bring` (Move to…'s), so at the first free spot rather than where the menu was opened; the group has no name (no tab), set one in Edit group; sizes a little bigger than the kinds' starting sizes where needed to make each a neat rectangle (Disk Monitor 8 × 10 half-cells, Calendar 8 × 10, QR handoff 8 × 12).

### Dashboards in Edit (owner, 2026-10-19)

- Owner: the pencil's section moves into Edit, a drop-down card per dashboard, icon and name to choose there.
- Claude's calls: one field (`dashlist`) holds the number and the cards, local until Save like the rest of Modules (the pencil's panel changed things at once); Delete marks a card (*Deleted on Save*, Keep it undoes) and Save asks once for all; a dashboard's colour became a module colour (Auto, Tile, Primary, Secondary, None, Own, Solid) instead of the five palette roles, the old values still drawn; a new dashboard gets its name from its card at once (so its address is its name, `?d=work`). "Icon and Text should be choosable" read first as: pick the icon, edit the name; the owner meant **icon only or name only**: a Show choice per dashboard (stored in its own column, `show`). Same day: slider explanations moved from brackets in names to the line under the caption (DESIGN, Controls: Frame, Outline, Switching speed, Logo solid); fold-away sections added to DESIGN; DESIGN's window sizes and module menu brought up to date.

### Swedish names for the four tools (owner, 2026-10-20)

- Owner asked for pros and cons; Claude recommended Swedish names with an English hint. Owner: **rename them all over**: bord (Board), form (Dotshape), färg (Palettes), stil (QuickKit), each with its own wordmark (`static/*_logo_black.png` and `_white.png`).
- Claude's calls: the stored kinds stay (`board`, `sketch`, `palettes`, `designtools`), so nothing is migrated; tiles still named by an old name take the new one (`RENAMED`); the black wordmarks are drawn as a mask in the tile's text colour (they read on any palette, as the Logo's letters do); the white ones sit on solid black, so they are not used; no visible English hint (not asked for), but Search still finds the English words (`ALSO_CALLED`) and each tile's tooltip says what it is (färg (palettes)).

### Theme switch as a worm (owner, 2026-10-20)

- Owner, with Time past's rings as the picture: one "worm", about 70 % of the circle, in the primary accent colour, sparkling a little in the palette's other colours; hovered it circulates and pulses; a tap as before (shrink, spiral, snake trail, colours fading); no more pixels (the Dice went smooth the same day).
- Claude's calls: the tile's Accent (Primary when it reads on the tile) for the worm; a faint track behind it as in the picture; seven small lights along it, twinkling out of step, faster while hovered; nothing moves with reduced motion.

### One name band for every module (owner, 2026-10-21)

- Owner: every module's Name, shown, should look like a Note's, Calendar's or System Monitor's (the band), and DESIGN should say so.
- Found: Timer and Countdown drew their name their own way (small words under the time or beside the number, with a Show of their own). Changed to the band; a one-time conversion (schema version 3) gives every Timer and Countdown that showed its name the band, so nothing disappears, and only once (a band turned off later stays off); the server converts what an old open tab sends too.
- Kept as they are, since the name is part of what they are: Bookmark and Folder (name under the icon) and Text (the words are its name).

### form fills the window (owner, 2026-10-21)

- Owner: the dots should fill the whole rectangle, left and right of the square too, on any screen and resolution.
- Claude's calls: Grid now means how many dots tall; the number across comes from the drawing space's shape, so it fills it at any resolution. Drawings stay drawings of cells (they now vary in width): one opened on a screen of another shape widens or narrows evenly on both sides with its shapes moved along (no Undo step), never cutting a drawn column. Refitted only when a drawing opens, the Grid changes or the window is resized (a toolbar row appearing shifted shapes mid-drawing in the first try).

### "+" for New module (owner, 2026-10-21)

- Owner wanted a module that is just a "+" opening New module, on the page a fresh install starts with, and asked for an opinion first. Claude: good for first use (right-click is not something to guess) and phones; once known it is dead weight; suggested a "+" that shows by itself on any empty dashboard or folder, and named other uses (phones, folders, quick add of one kind, a ready-made group). Owner: **both** the empty-board "+" and the module.
- Claude's calls: the module is called **Plus** (stored id `add`; "Add" clashed with every Add button, and New module is the window's name); the new module lands beside the "+"; it is hovered like a bookmark; a fresh install's Home has one at the right end of its second row; the empty-board "+" is not a module, so there is nothing to delete.

### Icon / Logo / Pic, windows on a click, hidden folders (owner, 2026-10-21)

- Owner: remove the Plus module (the same thing is an icon linked to New module); merge Picture and Logo as **Icon / Logo / Pic**; a click can open Settings, New module and every folder, whatever the dashboard, plus modules like Dice and Theme switch as before; hidden folders, and asked how to unhide one (Claude: a Folders card in Settings; owner: yes); folders from every dashboard, not only this one (owner, against Claude's recommendation of this dashboard's only).
- Claude's calls: schema version 4 converts every Logo (gro's logo or its own picture, looking the same, a Settings click becoming A window → Settings) and every Plus (a "+" picture, `static/plus.svg`, opening New module); a fresh install's Home keeps its "+" that way. A folder of another dashboard opens in its own window here and saves to its dashboard; changing what is in it (menus, New module) is done there (its title row has **On <dashboard>**). A hidden folder has no place in any layout; showing it puts it at the first free spot. Click tiles are labelled Open New module / Open Settings / Open the folder.
- Same day, second round (owner): "gro logo" should be a Logo, with gro's or your own inside it, and choosing File to add your own was not intuitive; the click's module list showed no folders (they were under A window). Now **Show: Picture / Icon / Logo** (Picture from File or URL; Logo: gro letters, gro icon or Your own, which picks a file at once), and **On a click: Nothing / A site / Open**, one list with windows, folders by dashboard and this dashboard's modules. Settings → Folders: the switch reads Visible or Hidden; the card is the last in the first column. Schema version 5 moves the choices made under version 4.


### The extension's icon (owner, 2026-10-23)

- Owner: gro's small logo (not the letters) as the extension's icon, in Brave's toolbar and on the right-click "gro bookmark".
- Claude's calls: the same picture as the app icon (`static/icon.svg`: the light logo on a dark rounded square), so it reads on light and dark toolbars alike; drawn at 16, 32, 48 and 128 px by `node scripts/app-icons.mjs` into `extension/`; the right-click menu shows the extension's own icon by itself (Brave decides that, not gro). `/api/extension` puts the PNGs into the zip whole (they were read as text before, which only works for code). Extension version 1.1. Reaches the owner only when they download the extension again.

### Marks in Text (owner, 2026-10-23)

- Owner asked for {italic}, {bold}, {color} in Text, or a text editor; asked for Claude's view first. Claude: braces already mean "fill this in", so marks as people know them from chat apps instead (`**bold**`, `*italic*`, `==highlight==`), with buttons that write them; no rich-text editor (hard to make behave in a browser, and hidden formatting). Owner: yes, mostly for Text.
- Claude's calls: the highlight is a colour (the tile's Accent), not a marker background; bold is `bolder` (one step past the Text's weight; a Black Text's bold is barely heavier); Note shares the rules (it had **bold** already).

### Post-its, Paper, hidden notes (owner, 2026-10-23)

- Owner: a quick post-it for "Call mother" from the right-click menu, but "is that what Notes are for?"; private lyrics that people walking by do not see. Claude: one kind, not two (a post-it is a small Note); Hide for private notes. Owner: yes; Paper is matte black like a blackboard, matte white like thick paper, or the palette; a hidden note opens on a **double** click, a single click does nothing; Hide / Show in its right-click menu.
- Claude's calls: a post-it is 3 × 3 cells with no name band and an empty text (not "Write something here"); Paper sets the tile's background, never the module's own (backgrounds belong to the shape layer); the colours are fixed (owner's choice, an exception like the LED Sign's board); a hidden note never lets its words become its name (the band, Search, menus all use `moduleName`); the window is gro's usual one, grown from the tile. Typing straight on a Note's tile was already so.

### bord's Landing board (owner, 2026-10-23)

- Owner: drag notes into bord, onto a board where things land; not "Inbox": "Landing" (Claude's suggestion, picked from Landing, Incoming, Unsorted, Drop). The extension saves pages there too.
- Claude's calls: Landing is always first, can't be deleted or renamed (it is where things go); only Notes go to bord (a group only if all are Notes), everything else dropped on bord makes a folder as before; a short one-line note becomes a post-it, a longer one a note; pieces line up to the right of what landed last, a new row past 1400 px; bord opens on Landing after a drop. Every bord gets a Landing board the first time it opens (an empty tab until something lands).
- Extension (same day): gro offers **bord · Landing** as one more place (path `#bord`) rather than the extension knowing about bord, so the copy already installed shows it too; the first bord found takes it (Home first); none anywhere: "There is no bord on any dashboard. Add one first." Extension 1.2 only adds a line before it.

- Renamed **New post-it** to **Fast Note** (owner, 2026-10-23, same day).

### Same day, second round (owner, 2026-10-23)

- Owner: auto-scroll while dragging; New post-it renamed Fast Note; a Note dragged from anywhere by press-and-hold, a click writes; Paper and Blackboard 100 % solid with a real texture; how does a piece leave Landing for another board (there was no way).
- Claude's calls: auto-scroll within 64 px of the edge, up to 24 px a frame; the hold is 0.35 s (Grid's own group hold is 0.5 s; touch keeps 0.3 s), moving before it chooses words; the textures are SVG noise in the shape layer (no picture files), tuned by eye on screenshots at 2× (owner to judge in Brave); a piece moves to another board by dropping it on that board's tab (no menu for it yet).
- Third round (owner, same day): the 0.35 s hold was too slow: a Note now drags at once on a move, a click writes where clicked (the press itself places no cursor; `caretPositionFromPoint` finds the spot); while written in, a press chooses words. Right-click on a Note's words opens its gro menu (owner asked; the browser's spelling menu is given up there). Blackboard darker (`#1b211e`), far less dust and almost no mist (fourth round: fewer specks still, and its clouds a shade lighter than the board instead of white); Paper's grain fainter and its clouds close to the off-white. A Note set to Blackboard before keeps the old colour until Blackboard is picked again.

### Paper for: this, all, future (owner, 2026-10-23)

- Owner: under Paper, For this / For all / For future (the default for new Notes until another is set For future). Asked: this dashboard or every dashboard? Owner: this dashboard (each has its own look).
- Claude's calls: it is a picker in Edit applied on Save like the rest (For this to start each time); For future changes this Note too; the default is kept in the dashboard's settings (`notePaper`), not its look, so a saved theme never carries it.

### Save to bord from cards (owner, 2026-10-23)

- Owner: dragging News, YouTube, Wikipedia and Movies into bord? Not possible (bord's window covers the dashboard). Claude proposed Save to bord on the card (recommended) or dragging onto bord's tile, and richer link cards. Owner: a small pin button on News, YouTube and Wikipedia cards (like YouTube's round ones) and in their windows; no right-click item. Movies not asked for.
- Owner, same day: Movies too.
- Claude's calls: the pin icon (Lucide's); the page writes into this dashboard's bord itself (a server write would be undone by the page's next save), going through gro's server only for a bord on another dashboard; links are plain link cards for now (pictures on them is open: richer cards).

### One bord, many doors (owner, 2026-10-23)

- Owner asked what happens with two bords, one per dashboard, or several on one. Options: one bord for every tile (recommended), a "things land here" switch, or asking each time. Owner: one bord.
- Claude's calls: the boards moved out of the tiles into gro's own table (so the extension, pins and dropped Notes never clash with a page saving); merged once from every tile (one Landing; other boards kept, a taken name numbered); snapshots no longer hold bord (the backup file does); a fresh bord opens on Board 1, on Landing when something waits there; a pin saves even when there is no bord tile yet. Dropped Notes leave the dashboard only once gro has them. Ctrl+Z on the dashboard after a drop brings the Note back without taking it off bord (left as is).

### Cards on bord (owner, 2026-10-23)

- Owner picked the richer cards next. Claude's calls: a saved item's picture is copied into gro's picture store at save time (it stays, it is in the backup, works offline), never written in as data; a card is 240 × 230 px, the picture cut to fill the top; a link with no picture (pages from the extension) stays a strip; a movie's card shows its poster cut to the card's shape.

### bord's tab for each dashboard (owner, 2026-10-23)

- Owner: each dashboard remembers which bord tab it was on (Work opens on the Work tab). Claude's calls: kept by the board's name in bord's table (`at:<dashboard>`), so adding or deleting boards does not shift it (a renamed board is saved under its new name as soon as it is opened); sending something to bord from a dashboard opens that dashboard on Landing next (where it just went), the extension changes none.

### Design pass, first round (owner, 2026-10-24)

- Claude looked at every module kind at its starting size (a clean "Design pass" dashboard in the preview's own database), in Nocturne and in a light palette of its own making, and at the menus and windows, against DESIGN.md. The light palette held up.
- Fixed as faults: an unnamed Note showed its raw words, marks and all, as its name (now its first line without marks); sliders sat in three different places (now one shared style, 170 px on the right); two 10 px labels (now 11 px, the scale's smallest); DESIGN.md brought up to date.
- Owner's calls: every "nothing to show" hint the same, the kind's icon over one line, centred (`Empty.svelte`); menus set their sections apart by space, not lines; Theme switch, Snapshot, Dice and Coin flip start at 2 × 2 cells ("Make the 2x2 cells", read as their starting size; tiles already placed keep theirs).

### Design pass, second round (owner, 2026-10-24)

- Claude looked at modules with real content (settings copied from the preview's Home dashboard onto the Design pass dashboard, online), the four tool windows, the News and Wikipedia readers, and the windows in a light palette.
- Found and fixed: on a light page, windows' cards and wells were darkened as for a dark page, so wells turned mid-grey under their own faded text and unchosen options, bord's tabs and text boxes nearly vanished (now gentle steps, tested); Movies' setup hint was still small text in a corner (now the shared hint); a bord picture gone from the store showed the browser's broken-picture mark (now a quiet placeholder).
- Left as they are: Spotify's setup steps (several steps and a Copy box, not one line), LAN drop's and QR handoff's hints under their fields (they explain the field).

### Movies' lists and favorites (owner, 2026-10-24)

- Owner: rename "New to watch in Sweden" to New; add Popular, Critically acclaimed, Classics, Independent, For kids and genres, and My favorites with a star on each card and in the window; every load shows a mix of all, or of favourite genres set in Edit. Asked how to present them: chips (recommended), one dropdown, or chips plus a genre dropdown. Owner: chips, maybe two rows; short names Favorites (no star), Indie, Kids.
- Claude's calls: "Acclaimed" for Critically acclaimed (short like the rest); the chips wrap onto as many rows as the tile needs; Mix is always first and chosen on load, the choice not kept; Classics are movies to 1985 and series to 1995, and not limited to what can be watched in the country (old films are rarely on a service); favorites are kept with the tile (not shared between Movies tiles); a new kind of setting, `chips` (several short choices), for Mix from.
- Same day, second round (owner): the chosen chip was unreadable in the owner's palette (already fixed, their dev server was older); the chips become filters, with Movies and Series. Asked how: combine to narrow (recommended: any within a row, all across rows) or one list plus a kind filter. Owner: combine to narrow. Claude's calls: Kids, itself a genre, asks once per genre picked with it; with many asks each takes one page of TMDB instead of three; the filters are not kept (Mix on every load).

### Jellyfin (owner, 2026-10-26)

- Owner: Jellyfin first, then Sonarr / Radarr, then Immich (from the Homarr list). Claude's calls: an API key (Jellyfin's Dashboard → API Keys), not a user's password; Latest added is the first administrator's (an API key belongs to no user), the list Jellyfin's home screen shows, a series' new episodes put together by Jellyfin; links open Jellyfin's own web app; posters go through gro's server; no controls (look only), like the other Home Lab modules. Jellyfin 12.1 answered on the owner's server (SERVER) before any key was added.
- Sonarr / Radarr (same day): in the Calendar, not a tile of their own (owner picked it from the list that way). Claude's calls: an episode is timed (its air time and length), a film all-day on each release day in the range (cinemas, digital, disc), as Sonarr's and Radarr's own calendars do; one connection of each in Edit. Neither answered on the owner's server on their usual ports (8989, 7878), so they were tried only with stand-in answers.
- Immich (same day): Claude's calls: the album by its name in a text box (Edit has no list that fills itself from a service yet); no album means random photos from the whole library, a new handful each round; a shuffled order; photos only (videos would play and pull data); a 1.2 s fade; preview size (big enough for a tile, light); When and where on, in a pill of the page's colours over the photo. Immich did not answer on its usual port (2283) on the owner's server, so stand-in answers only.

### Your own modules (owner, 2026-10-27)

- Owner: users program their own modules, save them, and share them; more languages than HTML, CSS and JavaScript. Claude proposed: My modules (save and place), a file to share (a gallery only if a community comes), imported modules sealed off, TypeScript now and Python later. Owner's calls: Sucrase for TypeScript (installed once into gro; nobody else installs anything), only imported modules sealed off, a My modules card in Settings.
- Owner (2026-10-27, later): no My modules card in Settings. My modules sits under Ready-made groups in New module, with **Make module** (plus, dashed outline) always last, opening Advanced; **Import module** in New module's footer where Advanced is in Edit. Claude placed Export, rename and Delete in a copy's Advanced (a My module card), since Settings no longer lists them.
- Owner (2026-10-27): New module has two sides. A click on a kind turns to its settings (like Advanced, so it is clear you are in that kind now), **< Type** turns back; a double click places it with its defaults. Claude's way to have both: a click waits 250 ms for a possible second click.
- Releases in Since you last looked (owner: "go", 2026-10-27). Claude's defaults: the apps in use are found from connections and Docker images (no list to keep by hand), checked every six hours to stay well under GitHub's 60 an hour without a key, and only full releases (GitHub's latest), never prereleases. Open: a link to the release notes, if wanted.
- Downloads (owner, 2026-10-27): one module for qBittorrent, Transmission and SABnzbd. Claude's defaults: unfinished only to start (seeding torrents can be hundreds; All in Edit), read every 5 seconds, Pause all beside the speeds, no adding or deleting downloads (pause and resume only, as asked). Not tried against a real app: the owner does not run one yet.
- Phones and touch (owner: "Do it", without a phone at hand, 2026-10-27). Claude's defaults: drawing a new module by touch is hold, then draw (as picking up a module), so the empty-area menu now opens on letting go rather than while still held; Resize is a menu item for fingers only, with a big handle until a press elsewhere (touch has no hover to show the dot); stored phone and tablet layouts are repaired when read rather than thrown away, so the owner's own phone arrangement survives. Built and tested in a pretend Pixel 7; the feel (hold time, handle size, scrolling against dragging) waits for the owner's phone.
- Ultrawide (owner, 2026-10-27: more columns, over capping the tile size or leaving it): 32 columns from 2400 px, its own layout once edited. Claude's defaults: it starts as the desktop layout unchanged (not laid out again, which would scramble it), so the extra room is on the right; 2400 px so a 1440p screen (2560) counts and a 1920 one does not.
- Sizes check (owner: check every kind, 2026-10-27). The root fix: modules were told the whole tile's size, so with a name band they planned for room they did not have; the frame now measures the real room. Not changed, as matters of taste: Dashboards' buttons in a Row in a tall tile (Layout is the owner's choice), LED Sign's big dots in a tall tile, Movies' filter chips filling a short tile.
- Running cost (owner's list, 2026-10-27). Claude's defaults: its own kind (not a Home Assistant option), the month worked out from the watts now rather than Home Assistant's history (simpler; the estimate moves with the draw), the price typed with everything included, kronor first.
- Alt+G for Guides and tips (owner, 2026-10-27: the "?" Icon / Logo / Pic on Start opens it; "might change"). Claude made it a setting of any Icon / Logo / Pic (Alt + a letter), so the shortcut moves with the tile instead of naming one in the code.
- YouTube lengths (owner, 2026-10-27): the feeds have none, so each video's watch page is read once on gro's server, one every 2 seconds (Google once blocked the owner's address for asking too fast), and kept for good; a 429 stops the round.
- Found on the way: the browser tests' YouTube player stub never matched (`**/youtube-nocookie.com/**` needs a "/" before the host), so the player tried the internet; now a pattern that matches.
- Inner space per module (owner, 2026-10-27): works like Solid beside it ("as set" until moved, As set to follow again); left out of Edit group, as a group's members keep their own content.
- Words (owner, 2026-10-27): many languages, MyMemory for translation, word facts and an encyclopedia both, tabs and all-at-once both (a Show setting). Claude's defaults: the name Words (not a Swedish wordmark name like the four tools), English Wiktionary for every language (its definitions are in English), Datamuse for English synonyms and rhymes and the Wiktionary page for other languages' synonyms, a swap button on the tile. Not in the backup file: it keeps only its last search.
- Claude's calls: one code for every copy, kept on gro's server (a copy keeps only `own`, its id), so a fix reaches every copy; editing a copy's code in Advanced changes it for all on Save; the file holds name, icon, description and code, nothing of the owner's (no values, no id); the sealed frame is `sandbox="allow-scripts"` with gro's helpers as messages (values, set, fetch through `/api/data`, size, open), links through `gro.open`; frames let the pointer through while anything is dragged (the owner's old reason against frames); a deleted module's copies say so rather than vanish; the icon from 18 of gro's line icons. Pressing inside a sealed module does not drag it (the frame takes the pointer): it drags by its edge or name band.

### The extension in Firefox (owner, 2026-10-27; built 2026-10-28)
- Owner: the browser extension in Firefox too. Ordinary Firefox installs only extensions Mozilla has signed, and a signed copy cannot have each owner's address written in, so the extension now asks for gro's address once (its toolbar button: a field, then Save) and keeps it in the browser. A copy downloaded from Settings still has the address written in and needs nothing (Brave, Chrome); it can change it too (the address under the list, Change).
- Claude's calls: the same files serve both browsers (the manifest has `scripts` for Firefox beside Chrome's `service_worker`, and Firefox's own id, `gro@friction888.github.io`); the Firefox copy asks permission to reach only the address typed in (`optional_host_permissions`); `node scripts/firefox-extension.mjs` makes the zip for Mozilla's site, without the written-in address. Extension 1.3. Tried in Chromium (both kinds of copy), not in a real Firefox: there is none on the dev machine.

### Messages (owner, 2026-10-28)
- Owner: a module for messaging apps, even though they use none of them and will not try it: one module for several accounts, added in Edit, each account's chats on the tile; read and answer (owner's pick over read only).
- Which apps (Claude's survey, owner agreed): **Telegram** (the owner's own account through its official app sign-in), **Signal** (signal-cli-rest-api, unofficial but long stable, linked like Signal Desktop), **Matrix** (open; its bridges can bring other apps in), **Slack** (its own API). Left out: WhatsApp (no way in for a personal account; unofficial tools get numbers banned), Discord (private messages only by breaking its rules), iMessage, Messenger, Instagram (no way in).
- Telegram's library: GramJS was approved, then found archived; its makers point to **teleproto**, a maintained fork (MIT, fewer parts): owner OK'd the swap.
- Claude's calls: each account is a connection (keys stay on gro's server, and Settings → Connections lists them), made from Edit's Add account at once rather than on Save, like Google's sign-in; a switch per account rather than a Delete (the connection stays for other tiles); a chat opens in a gro window, not in the tile, so it reads at any tile size; opening a chat marks it read in the app; Matrix's encrypted rooms are shown but not answered (gro would send the words unencrypted); Signal's messages kept by gro (Signal has no history to ask for), and Connections → Test does not collect them; the Telegram login is not in the backup file (a login is not something to copy around). Built against each app's documentation and made-up answers only: expect fixes on first real use.

### Paint (owner, 2026-11-16)
- Owner: not painting over other modules, but a module that is a canvas, any size, to sketch something fast.
- Owner's calls: a small strip at the top of the tile moves it and holds Pencil, Eraser and colour; few tools (Pencil, Eraser, a few colours, Undo, Clear); the look of any tile, its colour changed in Edit, and Paper or Blackboard there too.
- Claude's calls: three colours (the tile's words, Primary, Secondary), as chosen rather than "gro helps"' readable stand-ins, which on a tile can make Primary the same as the words; strokes in the tile's pixels, so resizing shows more or crops and never stretches; Undo is the last stroke only, on this page; Pencil size in Edit (4 px to start).

### Text grows with the tiles (owner, 2026-11-16)
- Owner: on the 2560 px screen, zoomed out in Brave, the words on tiles were tiny at Text size 100 %, and "100 %" meant nothing to them.
- Cause: tiles are sized from the page's width, words in fixed pixels (times Text size). Owner's call: text grows with the tiles (not a bigger slider).
- Claude's calls: the grid sets `--text-scale` to Text size × cell ÷ 64 px, never below Text size alone, so screens up to 1536 px wide look as before; windows and menus keep their sizes. Faces that already fill their tile (clock, labels drawn to the tile) are unchanged.

### Inspiration's five colours (owner, 2026-11-16)
- Owner: five colours for pictures that have more colours, and a button that adds them to palette.
- Claude's calls: Colours is now the most (5 to start); fewer when the picture's colours are close (none closer than 35 RGB apart, `gap` in `photoColours`), so a two-colour poster never shows five near-copies. The button is Send to with one target (`to`): one palette on the dashboard gets them at once, several open the list, none says so.

### board: frames (owner, 2026-11-16)
- Owner: a sketch drawn with the Pen is many lines, each its own, so moving it is a mess; wants to group things. Picked named frames (over select-and-join).
- Claude's calls: a frame is a piece of kind `frame` (its name in `text`), drawn behind everything as a shade with no line round it; what is in it is worked out when a drag begins (a piece's or pen line's middle inside, an arrow's loose end inside), not kept as a list, so dropping something into a frame needs nothing more; the empty part of a frame moves it (the board is panned outside frames); new notes may land inside a frame. Naming boards needed nothing: a double-click on a tab already renames it (owner: fine).

### Errors on the page are logged (owner, 2026-11-16)
- Two bugs (Settings colours, a menu on a left press) came and went; neither could be made to happen again. Likely cause: the owner runs `pnpm dev`, whose hot reload can leave an open tab half old, half new.
- Owner picked (of: a recorder with a key to save it, errors logged, running the built gro day to day): errors logged. Every page error and failed promise goes to `/api/errors` and is written as a JSON line to `data/errors.log` (other databases their own `errors-<name>.log`), each message once a page, 20 at most, the file kept under 512 KB. Never sent anywhere else.

### weave, letter, brand and tune dropped (owner, 2026-11-16)
- After a look at all 70 kinds (gro felt hard to keep up with), the owner dropped four creative tools: weave (generative art and patterns), letter (lettering), brand (brand kits) and tune (drum machine and synth). Claude's view had been that the creative tools are deep for a dashboard but shallow next to real tools, and the most code to keep working for the fewest users.
- Their tiles are removed on load (`dropTools` in `migrate.ts`, also for the older `pattern`), with their places in layouts and groups; the owner OK'd losing their four tiles (tune's song included). motion lost its letter, Noise and Pattern layers (no motion of the owner's used one); Send to lost letter, weave and brand; the picture store no longer takes sound; `pictureFromSvg` went with weave.

### Fewer kinds: nine dropped, three merged (owner, 2026-11-16)
- From Claude's grades of every kind (great / keep / maybe / drop, judged for other people), the owner dropped Snapshot (it is in Settings), Habit tracker, Electricity price, Sun and moon, Since you last looked, Running cost, Messages, Wheel and Coin flip, and merged Countdown into Timer, Public IP into Network Monitor and Checklist into Note. Dice stays. draw, Paint and print may become one later.
- Claude's calls: a merge is a setting on the kind that stays, drawing the old face (Timer's **Counts down** Minutes / To a date, Network's **Show** Speeds / Public IP), so merged tiles look as before; `mergeKinds` in `migrate.ts` turns old tiles into the new kind on load, settings kept (a Checklist's items become the Note's lines, done ones `[x]`; its "Done ones go" rule is gone: a Note keeps done items until Clear done). Dropped tiles go on load (`dropTools`). Messages' accounts, Telegram sign-ins, Signal messages and Since's events are deleted from the database on start, so no chat login stays on the server; `teleproto` uninstalled. The entity picker lost Running cost's `units`.
- Same day, owner: Public IP not instead of the speeds but with them, between DOWN and UP. Network's **Show** became a switch, **Public IP (between Down and Up)**, with Blur; Place and Internet provider are on pointing (no room on the tile); `PublicIp.svelte` went. Networks already turned to `show: 'ip'` get the switch on.
- Then (owner): the address itself where "IP" was, in the row of DOWN and UP, the same size as they are, no "IP" written.

### One draw: draw, Paint and print merged (owner, 2026-11-16; built the same day)
- Three mockups were made (Studio like Photopea/Figma; Canvas first like Procreate/Excalidraw; a start screen like Canva). Owner picked the Studio layout, with the modes in a dropdown (Claude's advice: modes are switched rarely, so they need not take the top bar; the dropdown has room to say what each is), and the start screen only the first time and from New (Claude: a tile is clicked to carry on).
- Icon dropped as a mode (it was Grid on a square with a save button): an Icon toggle in every drawing mode instead, with a frame, a preview at bookmark sizes and Save as icon (owner's idea). Grid renamed Shapes. Photo dropped as a mode (Claude: people crop in their own photo apps; crop and turn belong where a picture is added, a smaller WebP under Export). The name stays draw (owner considered "pics" and "img"; Claude: "img" reads like code, "pics" like an album).
- Open: Fast Sketch (a canvas tile from the empty-area menu, like Fast Note) to replace Paint; the owner is not sure yet.
- Built (Claude's calls): print tiles become draw tiles on their tab's mode; saved icons keep the drawing and its square, not a picture, so gro's server draws them (an icon file from elsewhere carries no code into the icon picker); the frame is found by the browser round what is drawn (no moving it, yet); Icon mode's Pixel-squares tool left Shapes (Pixel mode does that); the start screen shows only for a brand-new draw (no mode picked, nothing made) and from New; crop's shape is the print's whichever way the photo is turned; Poster already turned and flipped, so crop and turn went to Print only.
- Then (owner): Sketch got Move, Shapes, Text, Fill and Pick in the tools' column, the brushes moved to the right (Eraser became the Erase tool), the colours bigger, the right column darker with full-width sliders, a × on each page. Claude's calls: text and fills are strokes like any other (so Undo, Move, Send to and story's and motion's frames take them as they are); Fill fills a line whose ends meet (a shape, or a loop drawn by hand) and puts the fill under it; Pan from the mockup left out (the owner did not ask for it).

### SvelteKit 3 (2026-11-17)
- Upgraded from SvelteKit 2 to close all 12 Dependabot alerts (five were fixed only in Kit 3): Kit 3.2, adapter-node 6, zod 4.6.7, the `cookie` override raised to v2. `svelte.config.js` moved into `vite.config.ts`; `$lib` imports became `#lib` (package.json `imports`); the service worker reads `$app/env` and `$app/manifest` and is left out of the main `tsconfig.json`.
- Kit 3 refuses a POST or DELETE with no content type unless its Origin is the server's own, and over plain http it never is (adapter-node takes the address to be https without `ORIGIN`). Claude's call: the page's body-less writes go through `send()` (`src/lib/send.ts`) with a JSON type, and the tests' resets send one too. Trusting every origin (`trustedOrigins: ['*']`) was one line but would have let any website send gro form posts; a JSON type cannot be sent from another site without the browser asking gro first, so this protects more than Kit 2 did. Setting `ORIGIN` was not an option: gro is opened by several addresses (localhost, the LAN, Tailscale).
- Backup check-ins: GET, as gro's pasted lines are; a POST only with a JSON content type (owner, 2026-11-17: GET only, rather than trusting every origin).

### Out-of-the-box palette and a Mixed accent (2026-11-18)
- Three candidates for gro's default palette, from the owner's colours (turquoise, purple, mustard, pink, red, a dark blue-grey) and the guitars and clothes they like, added to the built-in palettes to try: **Sherwood** (aged green tiles, a tortoiseshell red-orange, gold), **Mascis** (purple tiles, turquoise, pink), **Blue-grey** (blue-grey tiles, mustard `#ffbe00`, pink `#ff1dd6`). Owner leans to Blue-grey; the default is still Nocturne until decided.
- **Accent: Mixed** (owner), between Auto and Primary: Primary first, Secondary for a module's second things, so both palette colours show in one module. Which parts take the second is in DESIGN (Colour roles, Accent).
- **gro's own palette** (owner, same day): eight colours, the default, with Accent Mixed: Background `#0f1729`, Tile `#1a1e40` (the owner is least sure of these two), and three pairs, yellows `#ffe431`/`#ffbe00`, pink and purple `#ff33bb`/`#ae16e0`, turquoise and green `#05fe9f`/`#28cf49`. "I am a messy guy so this is me." Palettes are five colours (one pair) or eight (three pairs); the old ones stay five. Each module takes a pair **By kind** (default) or **In turns** (Settings), or its own (Modules); the owner liked both By kind and In turns of three mock-ups (One pair per dashboard was the third).
- **Themes are the one place to save a look**: saved palettes are gone, turned into themes. **General** is Settings' first card. The built-in themes and palettes other than gro's go before gro is public.
- **Palettes deletable like themes** (owner, same day): a built-in palette stays in gro's code; × leaves it out for every dashboard (a list on gro's server), Bring back shows them again; gro's own never. A built-in **gro theme** comes just before going public (TODO).
- **Every palette colour everywhere** (owner, same day): every colour choice (a module's colours, a tile's Background, the colour picker's Palette row) offers all the palette's colours, five or eight plus Background and Text, stored by role (`primary2`… for pairs 2 and 3) so a pick follows the palette.
- **The creative tools follow draw** (owner, 2026-11-18): board, motion, story and palette get draw's layout (tools column left, settings right, mode menu and New in the title row), one at a time with screenshots in between; a start screen only where there is a choice (story, motion); style, having no picture to work on, keeps its own layout. board keeps its tabs above the board, since a piece dragged onto a tab moves to that board.
- **Reviews, 2026-11-22** (owner): five read-only reviews in `docs/reviews/` (code, speed, UI/UX, security, release). Fixed at once: outside fetches check every redirect and where a name points (`outFetch`); anything gro passes on that it did not make is served inert (`INERT`: sandboxed, no sniffing); a sealed module may not open gro's own address; a kept connection key is used only for the same kind and address (else "type the key again"); LAN drop ids must be UUIDs (a made-up id could delete gro.db); the read calendar is kept per range (it froze the server 1–2 s on every new tab, so bookmark icons waited); icons are asked with a cacheable GET, "no icon" kept an hour. The rest of each review is in TODO.
- **One icon per site** (speed review, 2026-11-22): a bookmark icon is kept once per site (and light/dark), no longer per colour; a Simple Icons logo is painted in the colour asked for on gro's server (`painted` in `icons.ts`), so a new theme or tile colour never waits on the internet. The old per-colour rows are merged into one per site when gro starts (the newest kept).
- **Fetch checks, second pass** (a reviewer's findings, 2026-11-22): where a name points is checked only for what modules ask for (`/api/data`, the news reader, pictures); addresses the owner typed (bookmarks' status dots and icons, calendar links) may be their own names pointing home (Tailscale, their own domain). A redirect may go from https to plain http on a public site. `::`, NAT64, 6to4 and 198.18.0.0/15 are refused too. A LAN drop's file is a plain download (not sandboxed: Chromium may refuse it). story's start screen counts several frames, pages or parts, or a changed shape or layout, as made.

### Phone: one column, set in Settings → Phone (owner, 2026-11-23; built the same day)
- Owner's idea: a Phone card in Settings (like Folders) rather than a Mobile button; every module with a switch, a group as one, new modules on, dragged into the order; each shown module as wide as the phone. Desktop unchanged.
- Claude's calls: a module keeps its shape grown to the phone's width (a one-cell bookmark alone becomes a big square; in a group it stays small); one wider than the phone keeps its height; the order is kept as the stored phone layout, so no new setting; the switch is the existing Hide on phone; no moving or resizing on the phone dashboard itself (the card does it); folders keep their generated phone layout.
- Same day, owner: the card last on the right; bookmarks and folders one line each with a chevron to see them all; small modules three to a row. Claude's calls: small is two cells or less each way, and only a module on its own (a group stays a group); a bunch moves as one, its modules keep their order inside it.

### Window and naming calls from the UI review (owner, 2026-11-23)
- Owner: yes to a jump list in Settings, a Tile jump in Modules, a narrower board column; a folder's window fitting its contents as a switch in its Edit, not always; folder names as written, not in capitals.
- Claude's calls: Settings' card names down the left (a row on a phone), as style's window; the Tile button in Modules' footer beside Advanced; board's column 260 px (`Studio narrow`); a fitted folder keeps the full window's cell size and gets as many columns as its tiles reach, so adding tiles grows it.
- 2026-11-24, owner: the pairs' colours named by their look ("Pink", "Purple"); Settings' browser steps in plain words, the addresses as chips that copy them; a fitted folder window starts 10 % from the top, as the full one; LED Sign's mark in a colour of its own.
- Open (decided 2026-11-24: gro theme, no picture): story and palette in draw's layout (mock-ups first), untracking the private notes (on the day gro goes public, with a fresh history).
- 2026-11-24, owner: the YouTube player laid out as youtube.com's (gro's own bar, YouTube's hidden), accepting that captions and the quality menu go.
- 2026-11-24, owner: the first-run dashboard is START without the Dashboards tile (the owner's own START keeps it); the default theme is the gro theme; gro ships four themes in this order: gro theme, Papaya (was First), Deep (was Second), Mono (was Grey). Claude's calls: the themes are saved on a new install only (an owner who deleted them doesn't get them back); `DEFAULT_LOOK` left as it is, the new Home wears the gro theme instead; the browser tests keep the old small dashboard and no themes.
- 2026-11-25, owner: busy Edit windows cleaned up: fields in named groups, colour choices as one row of circles (the chosen one's word in the setting's name, Solid beside it), and a group that doesn't apply folds to its greyed name (the owner's call over "greyed out, never hidden" in full). Claude's calls: which kinds and groups, and Tile's Background gets the same row.
- 2026-11-25, owner: motion's work can become a decorative tile: Send to → **a new tile** (an animated SVG on a new Icon / Logo / Pic, no new kind; its colours don't follow a later theme change, which would need a kind of its own). Next in motion: ready-made animated shapes (as Canva's flat geometric set), then a Type pattern layer (as Frontify's generative type tool, without its node graph).
- 2026-11-25, owner: the Blue-grey palette ships with gro, renamed Stormy. README screenshots are taken in a separate copy holding only the HOME, CREATIVE and HOME LAB dashboards (HOME first), so the Dashboards tile there lists only those; the owner's own gro is not touched.
- 2026-11-25, owner: gro light ships, second after the gro theme; Riso dropped; Cream ships last. Claude's call: a risky action's words (Delete in the Are you sure? window) read even at Readability None, falling back to the text colour when the accent is under 3:1 on the page (the owner saw a yellow Delete on gro light).
- 2026-11-25, Claude's calls on releases (owner's plan of 2026-11-18): images for amd64 and arm64 (a Raspberry Pi is a likely home server); the release workflow refuses a tag that differs from `package.json`'s version (About shows that version); release notes are the commit lines since the last tag, since gro has no pull requests for GitHub's own notes; the compose file has both `image:` and `build: .`, so `--build` still works from the code; Check for update asks only when pressed, never by itself, and the server keeps the answer an hour; a repository with no release yet (or still private) reads as "No releases yet". Update now through Watchtower left for later.
- 2026-11-25, Claude's call: a motion Type pattern in an animated SVG is drawn once, each column of cells moving by itself (24 steps of the wave, SMIL), unless its Colour or Bounce is keyed; a 32-cell Mixed tile went from about 5 MB to about 200 KB.
- 2026-11-25, Claude's fix: Restore and Import first send the page's pending save and wait for any save on its way (`flush` in the page), since a save landing after them undid them (the snapshot-restore browser test failed about one run in six).
- 2026-11-25, Claude's call (release review, nice to have): board's code no longer says bord: `src/lib/server/boards.ts`, `ToBoard.svelte`, `/api/boards` and the functions in them. Kept under the old name so nothing breaks: the database table `bord`, the backup file's `bord` key, the extension's `#bord` place (extensions already installed send it) and `/api/bord` as a second address for a page loaded before the rename. The tool logos in `static/` (`bord_`, `farg_`, `form_`, `stil_`) are used nowhere now (the tiles draw their names in letters); left for the owner to keep or delete.
- 2026-11-25, owner: the built-in palettes deleted are in the backup file (`hiddenPalettes`), so a restore doesn't bring them back; a file from before has none and leaves the list as it is.
- 2026-11-30, owner: LED Sign is part of Text. Text gets **Appearance** (Plain, LED sign, Split-flap, Neon sign, Typewriter) and **Scrolling**. Owner's details: Neon sign has to look like a real neon sign, LED sign stays as it is, split-flap cells flip down in the middle, Typewriter in a typewriter font with letters badly pressed in places. Claude's calls: Label tape (offered) not built; a split-flap board scrolls by flipping line to line (flaps can't slide); Random mix only on the LED sign; the fonts are Google's Tilt Neon and Special Elite, fetched and kept by gro's server like style's fonts (fallback until then); each appearance sets its tile's background when picked; a Text's name is cleared when an old sign becomes one (its words are its name).
- 2026-11-30, owner: in the appearances that need it, the next part comes after about 5 seconds. Claude's calls: an empty line (Enter twice) starts a page, on Split-flap, Neon sign and Typewriter only (a Plain Text may already use empty lines for spacing); Next page after, 2 to 30 s, 5 by default; Split-flap no longer scrolls (it turned lines instead), pages replace that.
- 2026-11-30, owner: Typewriter can look like it is being typed out. Claude's calls: a switch, Typed out, off by default; about 55 to 165 ms a letter, longer after a space and after . , ! ? : ; a page typed once (live words that change, like {time}, type it anew); no cursor and no sound.
- 2026-11-30, owner: Appearance renamed **Style**; the other styles' letters as big as the LED sign's. Claude's calls: the letters measured in their own font and made to fill 94 % of the tile's height (lines 1.15 apart); a still Plain Text keeps its old size so existing headings don't change; split-flap letters 1.3 × the cell's width.
- 2026-12-04, owner: icons often took 5–10 s. Claude's finding: not the icons (answered in milliseconds) but the home-lab tiles: with the home server out of reach, Uptime Kuma, Docker, Ports, Pi-hole, Nextcloud and Home Assistant each waited the full 8 s, and a browser opens only six connections to one address, so everything else waited behind them. Claude's call: a service that did not answer is remembered as away and answered for at once, gro checking behind the scenes at most every 20 s; the very first try after it goes away still takes 8 s once.
- 2026-12-10, owner: icons still took up to 5–10 s. Claude's finding: gro answers icons in milliseconds; they wait in the browser, which keeps six connections to gro, behind slow requests (a site that takes 8 s to time out, home-lab services the first time). Claude's calls: the service worker shows an icon or picture it has seen from its own copy at once and looks it up again behind it (measured: 3 ms while other requests waited 7.7 s); `/api/data` answers with its out-of-date copy at once and fetches the new one behind it, so a module's data can be one reading old. An icon never seen before can still wait.
- 2026-12-11, owner: DIV's icons took 7 s. Claude's finding: under `pnpm dev`, every code change (other sessions edit gro all day) reloaded gro's server code and forgot which services were away and what had been read, so the home-lab tiles waited 8 s again and held the browser's connections. Claude's calls: that memory is kept across reloads (on `globalThis`), and a service is knocked on (its port, 1.5 s) before its first fetch, so one that is not there costs 1.5 s instead of 8.
- 2026-12-17, owner: took the README's pictures and did not want to retake them ("Fix it"). Claude's calls: Home retouched (the hover outline round one tile gone); Work and both Home Labs taken again from the owner's own dashboards in a headless browser with nothing saved, so the letters are whole; in Home Lab, made-up Ports, GitHub, Backups and Speed test, and qBittorrent, gluetun and one own container left out, since the pictures will be public. A Home Assistant scene shows when it was last used ("2 days ago"), not its raw timestamp.
- 2026-12-17, owner: gro goes public, first release 0.1.0; what is personal taken out (decided 2026-11-23: the private notes untracked, a fresh history). Claude's calls: `ROADMAP.md` is the public roadmap, the full to-do list and working notes stay on the owner's computer (git-ignored); no version number in the starting board's text (it would be wrong after the next release; Settings → About shows it); the first release's notes are a line written by hand, not 650 commits.
- 2026-12-19, owner: the README to look like Homarr's and Dashy's ("the professional look"): gro's logo at the top, a feature list. Claude's calls: the logo in gro's yellow (`docs/logo.svg`), a line under it, badges, a feature list with an emoji each, an integrations table with Dashboard Icons' pictures (as Homarr does), then the install; the long lists kept further down.
- 2026-12-19, owner: a feature list, no integrations table: the table taken out.
- 2026-12-19, owner: the 8 old tool logos deleted; contribution and security notes. Claude's calls: no pull requests for now (the commercial licence would need contributors' agreement), issues and shared modules welcome; security problems through GitHub's private reporting (to switch on once public), an answer within a week, only the latest release fixed.
