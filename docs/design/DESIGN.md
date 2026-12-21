# Mission Console: Design Spec

Source of truth for how the console looks. The images in this folder show the target:

- `console-full.png`: the April target, every panel live.
- `console-foundation.png`: an earlier video-only HUD idea, kept for reference only.
- `*.reference.html`: the design source. Use it for exact colours, sizes and copy. It is a design file, not app code, but its markup and inline styles translate almost directly into React components and CSS.

The console is a **React (Vite + TypeScript) web app**. It is designed at a **1440 x 820** viewport. Sizes below are CSS pixels.

## 1. Look

Dark operator console. Calm by default, colour only where something needs attention.

- One accent colour (cyan) for anything the operator controls or has selected.
- Amber means new or needs attention. Red means anomaly or error. Green means healthy.
- Readouts, IDs, numbers and timestamps are monospace. Panel titles and buttons are Inter.
- No gradients, no rounded "card" look, no drop shadows. 1 px borders, 4 px corner radius at most.

## 2. Tokens

Put these in `frontend/src/styles/tokens.css` as CSS custom properties (`--bg`, `--surface`, `--accent`, ...). Components use the variables only. No hex values anywhere else in the frontend.

### Colours
| Name | Hex | Use |
|---|---|---|
| BG | `#0B0E11` | Window background |
| SURFACE | `#0F1317` | Top bar, rail, panels |
| SURFACE_RAISED | `#161C22` | Secondary buttons, feed background `#11171C` |
| BORDER | `#232A31` | Panel borders, dividers |
| BORDER_STRONG | `#2F3A45` | Button borders, neutral chips |
| TEXT | `#D8DEE4` | Body text |
| TEXT_BRIGHT | `#E6F6FD` | Key values (pan, tilt, active tab) |
| TEXT_MUTED | `#8A949E` | Labels, timestamps, units |
| TEXT_SECONDARY | `#B7C0C8` | Inactive tabs, secondary values |
| ACCENT | `#4FC3F7` | Operator controls, lock-on brackets, active tab border, primary button |
| ACCENT_INK | `#06141B` | Text on an ACCENT button |
| OK | `#7EE2A0` (border `#2B5D3A`) | Healthy link |
| WARN | `#F5A524` text `#F5C26B` (border `#6B5320`) | New detection, stale link |
| ERR | `#F06A6A` | Anomaly, lost link, REC dot |
| HUD_SCRIM | `#0B0E11` at 72 to 80% alpha | Backing behind any text drawn over video |

### Fonts
Self-host them with the `@fontsource/inter` and `@fontsource/jetbrains-mono` npm packages (both fonts are SIL Open Font License). No Google Fonts request at runtime, so the console works offline:
- **Inter**: Regular 400, Medium 500, SemiBold 600
- **JetBrains Mono**: Regular 400, Medium 500, SemiBold 600

| Role | Font | Size |
|---|---|---|
| Panel title (e.g. TRACKS) | Inter SemiBold, letter-spaced | 12 |
| Console name | Inter SemiBold | 13 |
| Button | Inter Medium | 14 |
| Readout / chip / log line | JetBrains Mono | 11 to 12 |
| Key value (PAN, TILT) | JetBrains Mono SemiBold | 12 |
| Rail tab label | Inter Medium | 10 |
| Focus view clock | JetBrains Mono SemiBold | 15 |

### Spacing
Base unit 4. Panel padding 12. Gap between panels 12. Row padding inside lists 10 x 12.
One stated exception: the gap between the feed and the control row is 8 px, so the left column fits 820 px exactly.

## 3. Layout (designed at 1440 x 820)

```
y=0    +--------------------------------------------------------------------------+
       | TOP BAR  h=56                                                            |
y=56   +------+------------------------------------------------+-----------------+
       | RAIL | FEED            x=84  y=68  972 x 547 (16:9)   | TRACKS  h=200   |
       | w=72 |                                                | x=1068 w=360    |
       |      |                                                +-----------------+
       |      |                                                | RF WATERFALL    |
       |      |                                                | h=170           |
       |      +------------------------------------------------+-----------------+
       |      | CONTROL ROW  y=623  h=44                       | AIRSPACE h=190  |
       |      +------------------------------------------------+-----------------+
       |      | PANORAMA  y=679  h=129                         | EVENT LOG       |
       |      |                                                | y=664 to 808    |
y=820  +------+------------------------------------------------+-----------------+
```

| Region | x | y | w | h |
|---|---|---|---|---|
| Top bar | 0 | 0 | 1440 | 56 |
| Rail | 0 | 56 | 72 | 764 |
| Feed | 84 | 68 | 972 | 547 |
| Control row | 84 | 623 | 972 | 44 |
| Panorama | 84 | 679 | 972 | 129 |
| Tracks | 1068 | 68 | 360 | 200 |
| RF waterfall | 1068 | 280 | 360 | 170 |
| Airspace | 1068 | 462 | 360 | 190 |
| Event log | 1068 | 664 | 360 | 144 |

Build it as one CSS grid: columns `72px 1fr 360px`, rows `56px 1fr`, 12 px gaps inside the content area. The feed keeps `aspect-ratio: 16 / 9`. The right column is a flex column with the four panel heights above (event log takes the rest). The pixel table is the target at 1440 x 820, not absolute positioning.

Viewport rules:
- The console fills the viewport height exactly. No page scroll.
- The feed is the largest 16:9 box that fits the space left after the control row (44), the panorama at its minimum height (129) and their gaps. The control row and panorama match the feed's width. Any leftover width in the main column splits evenly on both sides of that stack, so it stays centred.
- The panorama is at least 129 tall and grows to fill any leftover height, so it always ends 12 px above the bottom of the window.
- The right column stays 360 wide. Its panels keep their heights, and the event log takes whatever height is left.
- Minimum supported viewport 1280 x 760. Below that, the page may scroll rather than squeeze panels.
- Below 1280 wide (phones, small tablets), show a short "Best viewed on a desktop" notice above a scaled-down console rather than a broken layout.

## 4. Regions

**Top bar.** Left: target icon (circle + crosshair) in ACCENT, "MISSION CONSOLE", and under it "SITE 01 / DESK TURRET" in TEXT_MUTED mono. Middle: status chips in order CAM, DET, TURRET, SDR, ADS-B, INPUT. TURRET shows `FOLLOW` while Step 12 is following a track. OPEN: its other states and their colours. DET (Phase 2): `DET  OK  10 Hz`, `DET  LOADING` (WARN), `DET  ERR`, or `DET  OFF`. Right: UTC clock, local clock, REC indicator (red dot + elapsed time, only while recording).

**Status chip.** Mono 11, 4 x 8 padding, 1 px border, radius 3. Five states:
| State | Text | Border | Example |
|---|---|---|---|
| OK | OK | `#2B5D3A` | `CAM  OK  30 FPS` |
| WARN | `#F5C26B` | `#6B5320` | `ADS-B  STALE 12 s`, `CAM  CLIP  30 FPS` (a test clip is playing, V2) |
| ERR | ERR | ERR | `CAM  LOST` |
| OFF | TEXT_MUTED | BORDER_STRONG | `SDR  OFF` (not built yet) |
| NEUTRAL | TEXT | BORDER_STRONG | `INPUT  KEYBOARD` (informational, no health meaning) |

**Backend link lost.** When the live source loses the backend (the connection drops, or no state arrives for 1 s), an ERR chip `LINK  LOST` appears first in the chip row, and every other chip shows OFF until the link returns (their last values are no longer trustworthy). The feed shows NO SIGNAL. When the link returns, the LINK chip disappears and the chips refill from state.

**Rail.** Six tabs, top to bottom: LIVE, THERMAL, SWEEP, RF, AIR, LOG. Each 56 x 52, icon 18 px above a 10 px label. Active tab: SURFACE_RAISED fill, 1 px ACCENT border, TEXT_BRIGHT. Inactive: transparent, TEXT_SECONDARY.

**Feed.** Video scaled to fill 972 x 547, 1 px BORDER around it. HUD on top, every text item on a HUD_SCRIM backing:
- Top left: `CAM 01 / <camera name>`, and under it the mode badge (DAY on `#E6F6FD` with dark text, NIGHT on `#2A2410` with `#F5C26B` text).
- Test clip (V2): while a clip plays, a `CLIP` badge sits under the mode badge, styled like the NIGHT badge (`#2A2410` background, `#F5C26B` text). Hiding the HUD (H) never hides it. Clip mode must never look like live footage. In live mode nothing here changes.
- Top centre: heading tape for pan (ticks every 30 deg, current heading bright, ACCENT caret under it).
- Centre: the camera reticle (see "Reticle" below), at every zoom level including 1x. It only shows while there is live video. With no video (NO SIGNAL, LINK LOST) it is hidden, in the console feed and in focus view.
- Right edge, vertically centred: tilt ladder (+20, +10, current, -10, -20), current value bright with a caret. Zoomed in (digital level above 1), the zoom bar takes its place and the ladder hides. At the base level the ladder comes back.
- The heading tape and tilt ladder are fixed-spacing scales, not true angle scales. Turning them into angle scales on the pinhole model is a separate ticket after Step 5.
- Bottom left: PAN, TILT, SLEW, ZOOM readouts. ZOOM shows level and kind: `ZOOM 2.0x DIGITAL` (or `CAMERA`). Bottom right: command-to-movement latency.
- **Reticle (all zoom levels, console feed, focus view and thermal view).** One crosshair everywhere, styled on an EO/IR surveillance camera:
  - Four 1.5 px arms from 14 px to 54 px out from the centre, with an open centre marked by four tiny corner brackets (a 12 px box, 3 px corners).
  - Degree stadia: separate 12 px tick marks (no connecting line) left, right, up and down at three multiples of a step, labelled with degrees (above the horizontal ticks, right of the vertical ones). Positions use the pinhole model, not a constant pixels per degree: f_px = (feed width / 2) / tan(effective HFOV / 2), and a mark at angle a sits f_px x tan(a) from the centre (S6b). Angles aren't linear across a wide lens: on the iPhone's 108° ultra-wide at 970 px, 30° sits 203 px out, where width / HFOV would put it at 270 px. The step is the smallest of 1, 2, 5, 10 or 15 degrees whose first mark is at least 62 px from the centre, so the marks never crowd the arms. On the iPhone ultra-wide in the console that is 10°, 20°, 30° at 0.5x and 1x, and 5°, 10°, 15° at 2x. A mark is dropped if its label wouldn't fit fully inside the feed.
  - Lines and labels TEXT_BRIGHT `#E6F6FD` with a dark halo (`#05070A` at 55%, 2 px wider), readable on any scene.
- **Zoomed (level above 1x): camera view.** Reference: `docs/design/zoom-ads.png` and `zoom-ads.reference.html`. Styled on a modern EO/IR surveillance camera overlay, full frame, no scope mask, no vignette.
  - **Levels are shown lens-equivalent** (S6b): the lens's own level x the digital level. On the iPhone's 0.5x ultra-wide the digital presets 1, 2, 4 read 0.5x, 1x, 2x. "Zoomed" means a digital level above 1 (above 0.5x on the iPhone).
  - **Reticle.** The same camera reticle as at 1x (above). Only the stadia spacing changes with zoom.
  - Zoomed, the extras below appear on top of the reticle.
  - **Contrast on any scene.** Reticle lines and labels are TEXT_BRIGHT `#E6F6FD` with a dark halo underneath (`#05070A` at 55 to 60%, 2 px wider than the line).
  - **Zoom bar (W to T).** On the right edge, vertically centred, on HUD_SCRIM, in place of the tilt ladder: a vertical track labelled T at the top and W at the bottom, a tick and label per preset of the current camera (1x, 2x on the Arducam; 0.5x, 1x, 2x on the iPhone ultra-wide), the filled section in ACCENT from W up to the current level, and an ACCENT thumb at the current level. Its own label beside the thumb shows the level (`2x`). Presets are evenly spaced on the track. Sizes are fixed from the reference, the same in the console and focus view: bar 56 x 352 px, track 280 px, end presets 16 px inside the track, preset ticks 16 px wide, thumb 24 x 10 px, labels 6 px left of the bar.
  - **Overview inset.** Bottom right, above the controls hint: a small view of the whole frame, 16% of the feed width with 8 px padding and a 10 px title (about 139 x 78 px of picture in the console), with an ACCENT rectangle showing where the zoomed view sits. Titled with the base level, lens-equivalent: `OVERVIEW 0.5x` on the iPhone ultra-wide. This is the camera-style answer to "where am I looking". In the console the inset and hint sit above the LATENCY readout. The console's feed (547 px tall at 1440 x 820) is too short for the zoom bar and the inset in one column, so there the inset sits left of the zoom bar and its labels, 8 px clear of them. In focus view it sits under the bar.
  - **HUD.** Bottom left, a row above the existing PAN / TILT / SLEW / ZOOM row (nothing is removed): ADS tag (ACCENT outline, only while ADS is held), `<n>x D-ZOOM` in TEXT_BRIGHT, and `NFOV <effective HFOV>°`. At the base level the label reads `WFOV`. The row shows at every level: `0.5x D-ZOOM  WFOV 108.0°` up to `2.0x D-ZOOM  NFOV 38.0°` on the iPhone. Bottom right while zoomed: controls hint, then the mode badge in focus view. With the keyboard the hint reads `Z HOLD / WHEEL STEP / 0 RESET`. With the controller (Step 7) it will read `LT HOLD / D-PAD STEP / R3 RESET`.
  - Detection boxes draw under the reticle, same styles as the normal feed.
  - **Transition.** Zoom changes animate over 150 ms ease-out (picture and stadia spacing together). At the base level the zoom extras (bar, inset, hint, ADS tag) fade out and the reticle stays. They fade in over the same 150 ms when zooming in.
- The same rules apply in focus view, which also shows the ZOOM readout bottom left beside PAN and TILT.
- Detections: 1.5 px WARN box, with a filled WARN label above it in dark text: `TRK-0007  PERSON  0.91`.
  - NEW tracks: as above.
  - ACK tracks: 1 px TEXT_SECONDARY box, label on HUD_SCRIM in TEXT_SECONDARY. Still visible, no longer shouting.
  - LOST tracks: not drawn.
  - A label that would go off the top edge of the video sits inside the box instead.
- **Follow (Step 12).** While a track is followed:
  - Lock-on corner brackets in ACCENT around its box.
  - A dotted predicted path from the box. OPEN: its colour and how far ahead it reaches.
  - A tag at top centre: `FOLLOW  TRK-0007  ERR 0.4°`. OPEN: the heading tape already sits at top centre.
  - COAST: the brackets and tag turn WARN and dashed.
  - LOST: they flash ERR, then follow ends. OPEN: flash rate and duration.
  - The TURRET chip shows FOLLOW, and the track's row button reads `Following`.
  - The same in focus view and thermal view.
- No video: draw the feed background and a centred `NO SIGNAL` in TEXT_MUTED. Never a black hole.

**Control row.** Buttons 44 px tall. Primary (Start sweep): ACCENT fill, ACCENT_INK text. Secondary (Recentre, Record, Snapshot, Test clip): SURFACE_RAISED fill, BORDER_STRONG border.
- Test clip (V2), after Snapshot. Live mode: `Test clip` opens a small menu above the button listing the clips by file name. Clicking one switches to it. Esc or a click outside closes it. Arrow keys move through the clips (wrapping), Home and End jump, Enter picks. Keys in the menu never reach the console's shortcuts. With no clips, one disabled line: `No clips in backend/clips`. Clip mode: the button reads `Back to live` and switches straight back.
- The menu: SURFACE_RAISED fill, 1 px BORDER_STRONG border, radius 4, 4 px padding, at least as wide as the button, 4 px above it. Lines in mono 12, 8 x 12 padding, TEXT, with the button's hover, focus and pressed states. The disabled line is TEXT_MUTED with `cursor: not-allowed`. Right side: one mono status line in TEXT_MUTED, e.g. `OPERATOR IN CONTROL / SWEEP IDLE / LIMITS PAN ±20 TILT ±11`.

**Focus view.** A full-screen camera view for when the operator wants the picture, not the dashboard. It uses the layout of `console-foundation.png`.
- Enter: an expand button in the feed's top-right corner (icon only, `aria-label="Focus view"`, 32 x 32, on HUD_SCRIM), or the F key.
- Leave: a "Back to console" button (secondary style) or Esc.
- The video fills the viewport at 16:9, letterboxed in BG. Top left: MISSION CONSOLE, then the CAM and TURRET chips. Top right, stacked right-aligned with 6 px gaps: local clock (Focus view clock role, 15 px), FPS, then the Back to console button. Centre: the camera reticle (hidden with no video). Bottom left: PAN and TILT. Bottom right: mode badge, with the `CLIP` badge to its left while a test clip plays (V2). The CAM chip shows `CAM  CLIP  <fps> FPS` in WARN as in the top bar. Hiding the HUD never hides the CLIP badge. Same scrim rule as the feed HUD.
- The URL reflects it (`?view=focus`), so the browser back button and a refresh both land in the right view.
- It is the same video stream and the same state, not a second connection. Keyboard and controller driving work identically in both views. The LINK LOST state shows here too.

**Interactive states** (all buttons, rail tabs, Ack):
- Hover: border TEXT_MUTED. The primary button instead lightens to `#8AD8FA`.
- Focus-visible: 2 px ACCENT outline with a 2 px offset. Mouse clicks don't show it, keyboard focus always does.
- Pressed: fill one step darker (SURFACE for secondary, ACCENT for primary).
- Disabled: TEXT_MUTED text, BORDER border, no hover, `cursor: not-allowed`.

**Panels** (Tracks, RF, Airspace, Event log, Panorama). SURFACE fill, 1 px BORDER, 12 padding. Header row: title left (Inter SemiBold 12, letter-spaced), one mono meta value right in TEXT_MUTED. The meta slot is always rendered, empty until its panel has a value ("3 ACTIVE", "8 STOPS"), so headers never shift when data arrives.

**Track row.** 4 px colour bar on the left (WARN person/change, ERR RF, ACCENT aircraft). Line 1: ID and type in mono SemiBold, state on the right (NEW in WARN, ACK/INFO in TEXT_SECONDARY). Line 2: source / key values / age in TEXT_MUTED. NEW rows get a faint amber background `#17150E` and an Ack button. Every active row has a Follow button (Step 12), which reads `Following` on the followed track. OPEN: where it sits beside Ack on a NEW row.

**Empty panel state.** Every panel exists from day one. A panel whose sensor isn't built yet shows its header and, centred in the body, a mono TEXT_MUTED line: `NO SOURCE`, plus a second line saying what will feed it (`RTL-SDR not connected`). This keeps the layout honest and makes the console look like a system with sensors coming online, not an unfinished app.

Tracks has three states. Detector not running: `NO SOURCE` / `Detector not running`. Detector running with nothing found: a single line `No active tracks`. Otherwise, the track list.

Exception: the Event Log is not a sensor. Its empty state is a single centred mono TEXT_MUTED line, `No events yet`, with no NO SOURCE line.

**Thermal view** (THERMAL rail tab, Phase 2). Reference: `docs/design/thermal-view.png` and `thermal-view.reference.html`. Opens full screen like focus view and uses the same camera overlay and zoom controls as the live feed.
- A permanent banner, top centre, WARN text on `#2A2410`: `DATASET PLAYBACK  /  KAIST MULTISPECTRAL  /  NOT LIVE`. It can never be hidden, so no one mistakes it for the turret's camera.
- The main picture is the thermal frame shown in the **IRON** palette by default: cold is deep purple and near-black, warm is magenta and pink, hot is orange through yellow to pale yellow, so people and engines glow. Implement it with OpenCV's inferno colour map (`cv2.COLORMAP_INFERNO`) on the 8-bit thermal frame.
- Palettes cycle with P or by clicking the palette chip: IRON, WHITE HOT, BLACK HOT. The chip shows the current one (`PALETTE  IRON`).
- **The palette is display only.** The detector always runs on the raw single-channel thermal frame, never on the colourised image, so changing palette never changes what's detected.
- Top left shows `MISSION CONSOLE  /  THERMAL`, the DET chip and the palette chip. Top right: clock and Back to console.
- On the thermal picture, detection boxes are 2 px with a dark outline under them (`#05070A` at 70%, 2 px wider), so amber boxes stay visible against orange and yellow bodies.
- Detection boxes use the normal NEW and ACK styles. Each label ends with the modality that found it: `RGB`, `THM` or `BOTH`.
- **RGB picture-in-picture**, bottom right, where the zoom overview sits in live view: the matching RGB frame, titled `RGB  /  SAME FRAME`, with the same boxes drawn on it. A target the RGB detector missed is shown as a dashed ERR box, with a line under the inset: `RGB MISSED TRK-0003`. This is the story of the tab in one glance.
- The zoom bar and the zoom reticle work here exactly as on the live feed (the zoom is applied to the dataset frames).
- Bottom left, row 1: segmented mode toggle RGB / THERMAL / FUSED (active segment in ACCENT), the zoom readout, and the metrics line, e.g. `NIGHT  RECALL  RGB 0.41  THM 0.78  FUSED 0.83`. Numbers come from the evaluation script, never typed in.
- Bottom left, row 2: playback bar on HUD_SCRIM: play/pause button, sequence name and DAY/NIGHT (`SET06 / V001  NIGHT`), a scrub bar (ACCENT fill, TEXT_BRIGHT thumb) and `elapsed / total`.

**Sweep view** (SWEEP rail tab). Replaces the main column only. This describes the turret version (Step 11). OPEN: what the Panorama panel and Sweep view show for the handheld version (Step 11h), which has two stitched passes and no stop angles.
- The latest panorama, full width of the main column, stop angles underneath, changes boxed in WARN.
- Under it, the previous sweep's panorama at the same scale, dimmed (60% opacity), so the change is visible by comparison.
- A list of this sweep's changes on the right of the view (same row style as Tracks). Clicking one sends the turret to that stop's angle.
- The Start sweep button and the status line stay in the control row.

**Replay banner** (hosted replay, Step 8). A slim bar under the top bar, TEXT on SURFACE_RAISED: `REPLAY  /  RECORDED <date>  /  <location label>`, with play, pause and the scrub bar. Controls that would command hardware are hidden, not disabled.

## 5. Rules

- Colours, fonts and sizes come only from `tokens.css`. The grid lives in one layout component.
- Every panel renders from the console state provided by the active data source (mock, live or replay). Panels never talk to each other, to the backend or to hardware directly.
- Text over video always has a scrim behind it.
- Colours that mean different things also differ in brightness, so the console still reads for colour-blind users.
- The frame rate shows in the CAM chip. The UI must not drop the displayed feed below 25 FPS.
- Buttons are real `<button>` elements with visible focus states. Keyboard driving must not fire while the operator is typing in an input.
