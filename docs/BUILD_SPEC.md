# Turret Build Spec: Phase 1 (web console, interface first)

Decided in the master planning chat. This replaces the earlier pygame spec completely.
Build in order, one ticket per step. Don't start the next step until Debo confirms the current one works.
Visual rules live in `docs/design/DESIGN.md`. If a step shows this spec is wrong, flag it as TAKE TO MASTER CHAT instead of working around it.

## Architecture

```
Browser (React console)  <-- WebSocket /ws (state + events out, commands in) -->  FastAPI backend (laptop)
Browser <img>            <-- MJPEG /video.mjpg ------------------------------------  camera capture thread
                                                                                    turret (sim / Pocket 3 / Arduino later)
```

- **Backend owns all hardware and all truth.** Camera, turret, limits, safety and the console state live in Python. The browser never talks to hardware.
- **Frontend is a pure view plus input.** It renders state from a data source and sends operator commands.
- **Three data sources, one interface** in the frontend:
  - `MockSource`: scripted fake state, no backend needed. Used in Step 1 and for UI work.
  - `LiveSource`: WebSocket to the local backend. Used for real operation and demos.
  - `ReplaySource`: plays a recorded session (video + state log). Used for the hosted recruiter demo (Step 8).
  Panels never know which source is active.

## Stack
- Backend: Python 3.11+, FastAPI, uvicorn, opencv-python. Tests with pytest.
- Frontend: Vite + React + TypeScript. Plain CSS with custom properties (no UI kit). Fonts via `@fontsource/inter` and `@fontsource/jetbrains-mono`.
- One command starts both for development (`./dev.sh` or a Makefile target). Vite proxies `/api`, `/ws` and `/video.mjpg` to the backend on port 8000.

## Repo layout
```
camera-control-turret/
  backend/
    app/
      main.py            FastAPI app, routes, WebSocket
      config.py          every tunable number (camera index, limits, speeds, rates)
      state.py           ConsoleState model (pydantic) + event log
      video/capture.py
      turret/base.py, sim.py
    tests/
    requirements.txt
  frontend/
    src/
      styles/tokens.css
      data/              source.ts (interface), mockSource.ts, liveSource.ts, replaySource.ts
      layout/Console.tsx the CSS grid
      panels/            TopBar, Rail, Feed, ControlRow, Panorama, Tracks, Rf, Airspace, EventLog
      components/        Chip, Button, Panel, EmptyState
      input/             keyboard.ts, gamepad.ts
  docs/
  dev.sh
```

## Message contract (backend to frontend)
State snapshots at 15 Hz over `/ws`:
```json
{"type":"state","t":1734490867.1,
 "links":{"backend":"OK","cam":"OK","turret":"SIM","sdr":"OFF","adsb":"OFF","input":"KEYBOARD"},
 "cam":{"fps":29.8,"name":"Osmo Pocket 3"},
 "turret":{"pan":12.4,"tilt":-4.0,"target_pan":12.4,"target_tilt":-4.0,"slew":38.0,"limits":{"pan":[-20,20],"tilt":[-11,11]}},
 "latency_ms":null,"mode":"DAY","recording":false}
```
Events, sent as they happen:
```json
{"type":"event","t":1734490867.1,"kind":"CAM","text":"Camera connected"}
```
Commands from the frontend:
```json
{"type":"rate","pan":30.0,"tilt":0.0}
{"type":"goto","pan":5.0,"tilt":-2.0}
{"type":"recenter"}
{"type":"record","on":true}
{"type":"zoom","level":2.0}
{"type":"zoom_step","dir":1}
{"type":"ads","on":true}
```
Field notes:
- `zoom` (top-level object, replaces the earlier `cam.zoom` idea): `{"level":2.0,"target":4.0,"base":1.0,"max":4.0,"ads":false,"kind":"DIGITAL"}`. `level` is the current magnification, `target` where it is animating to, `base` the level to return to when ADS is released, `kind` is `DIGITAL` or `CAMERA` (Step 6b).
- `zoom` command sets the base level directly, `zoom_step` moves one preset level up (1) or down (-1), `ads` holds or releases aim-down-sights.
- `turret.slew`: current angular speed in deg/s (magnitude of pan and tilt rate).
- `latency_ms`: time from the backend receiving a movement command to the turret reporting that it moved. `null` until a turret can measure it (the sim reports 0, the Arduino will report a real number).
- `record`: starts or stops a session recording (Step 8). The backend replies with an event and flips `recording`.

Keep these shapes in one place on each side (pydantic models in `state.py`, TypeScript types in `data/source.ts`).

## Step 1: Repo scaffold + console shell (frontend only)
- Create the `backend/` and `frontend/` structure above. Backend can be a stub that returns `/api/health`.
- Build the full console from `docs/design/console-full.png` with `MockSource` feeding it:
  - Top bar with icon, name, site line, all five chips, live UTC and local clocks.
  - Chips: CAM OFF, TURRET OFF, SDR OFF, ADS-B OFF, INPUT KEYBOARD.
  - Rail with six tabs. Clicking one sets it active (highlight only).
  - Every panel with its header and empty state. The feed shows NO SIGNAL. Control row buttons with hover and focus states.
- Tokens from DESIGN.md section 2 in `tokens.css`. Layout from section 3.

DONE WHEN: side by side with `console-full.png`, the same regions, colours and type. `npm run build` passes with no TypeScript errors.

## Step 1b: Focus view
Build the focus view from DESIGN.md section 4 ("Focus view"), reached from an expand button on the feed or F, left with "Back to console" or Esc. With MockSource the video area shows NO SIGNAL and the HUD shows mock values.

DONE WHEN: F and the button both enter, Esc and the button both leave, `?view=focus` survives a refresh, the browser back button returns to the console, and keyboard focus lands on a sensible element after each switch.

## Step 2: Backend link
- FastAPI app with `/api/health` and `/ws`. Sends state at 15 Hz and events as they happen.
- `LiveSource` in the frontend. A switch (URL param `?source=mock|live`, default live in dev) picks the source.
- Backend down: the console shows the LINK LOST state from DESIGN.md section 4 (ERR chip first, other chips OFF, feed NO SIGNAL), keeps rendering, and reconnects automatically with backoff.
- Backend frozen: the console also shows LINK LOST after 1 s with no state message (15 missed snapshots), even if the socket is still open. It recovers on the next state message. The event log records it like a dropped connection: one "Console disconnected", then one "Console connected" on recovery.
- Access: uvicorn binds to 127.0.0.1 only. The WebSocket and video endpoints reject any request whose `Origin` isn't on the allowlist in `config.py` (the Vite dev server and the built console's local origin). Nothing on the network can reach the backend.
- Event log panel goes live: session start, console connected, console disconnected.

DONE WHEN: stopping and restarting the backend shows the disconnect and recovers by itself, and the log records both.

## Step 3: Live video
- Pocket 3 in USB webcam mode. A helper script lists camera indexes and resolutions.
- Capture 1920 x 1080 on a background thread that keeps only the newest frame. Serve it as MJPEG at `/video.mjpg`.
- The feed is an `<img crossorigin="anonymous">`, so the browser sends an `Origin` header. A plain `<img>` sends none and would be refused. `/video.mjpg` uses the same allowlist check as `/ws` and returns `Access-Control-Allow-Origin` for allowed origins. Works in Chrome and WebKit (Safari's engine). Firefox sends no `Origin` here, so it shows no video. It isn't supported.
- Feed panel shows the stream. CAM chip from state: `CAM  OK  <fps> FPS` or `CAM  LOST`.
- Camera unplugged: NO SIGNAL, retry every 2 s, recover on replug. Events logged.
- Check the Pocket 3 feed is clean (no on-screen overlays). If not, turn them off on the camera, not in code.

Decisions:
- `config.py` holds the camera index, camera name "Osmo Pocket 3" (sent as `cam.name`), capture size 1920 x 1080, JPEG quality 80, retry interval 2 s and lost timeout 2 s.
- Camera selection by name: the backend only opens a camera whose reported device name contains `camera_name_match` in `config.py` ("Pocket 3" for now). It never falls back to another camera, so it can't silently stream the MacBook's built-in camera. The opened device's name is logged in the event log. When the Arducam arrives, changing `camera_name_match` is the whole swap.
- An iPhone through Continuity Camera is an allowed test camera (set `camera_name_match` to the name it reports). Use it wired, held still in landscape (a proper mount isn't needed, propping it against something works), locked, with Center Stage and other video effects off: Center Stage pans and zooms the picture by itself, which fights the turret, zoom and detection. The Pocket 3 is still needed for the 5A gimbal test.
- The helper script is `backend/tools/list_cameras.py`. It lists each index that opens, its default resolution and what it reports after requesting 1920 x 1080, and releases every camera it opens.
- One background thread captures. It starts with the app and stops cleanly on shutdown, releasing the camera. Each new frame is JPEG-encoded once and shared by all stream clients. A client is never sent the same frame twice.
- `cam.fps` is the number of frames captured in the last second. The CAM chip rounds it to a whole number. Focus view keeps one decimal.
- The cam link is OK while frames arrive and LOST after 2 s without one, including at startup with no camera. It is OFF only during LINK LOST.
- The backend sends CAM events: "Camera connected" when frames start and on each recovery, "Camera lost" when it goes LOST. Once per transition, never per retry.
- The `<img>` is mounted only while the link and cam are both OK. Otherwise NO SIGNAL. Each time cam becomes OK it remounts with a fresh query param. `object-fit: contain`, never stretched or cropped.
- Focus view follows the same rule. Only one view is mounted at a time, so a console only ever has one stream open.
- The crosshair shows only while the video is showing.

DONE WHEN: 25+ FPS in the browser, unplug and replug recovers without restarting anything.

## Step 4: Feed HUD
Everything under "Feed" in DESIGN.md section 4, drawn as an HTML/SVG overlay on the video from state: camera label, DAY badge, heading tape, crosshair, tilt ladder, PAN/TILT/SLEW/ZOOM readouts. H toggles the HUD.

DONE WHEN: HUD matches the design and moves with state, with no drop in feed FPS.

## Step 5: Turret interface + movement (backend)
- `turret/base.py`: `set_rate(pan, tilt)`, `set_target(pan, tilt)`, `update(dt) -> (pan, tilt)`, `limits`, `link_status`. Nothing outside `turret/` knows which turret is plugged in.
- Safety watchdog: if no command arrives for 250 ms, rates go to zero. The turret never keeps moving because a browser tab froze.
- The watchdog runs inside the backend, so it can't help if the backend itself freezes. Any real turret (5A, or the Arduino later) also needs a stop that works without the backend, in its firmware or a separate process. SimTurret doesn't need one.
- 5A (max 2 hours): drive the Pocket 3 gimbal through the unofficial Pocket3-Controller Mac app (YuhuanStudio, MCP tools `move_gimbal` / `stop_gimbal`). Requires macOS 27 on Apple Silicon, and our backend must still receive video. Any failure: stop, go to 5B.
- 5B (fallback): SimTurret. A 960 x 540 window cut from the 1080p frame before it is encoded, moved by pan and tilt. Limits pan ±20, tilt ±11. Max slew 90 deg/s.
- TURRET chip shows SIM or POCKET3. Event log records it.

DONE WHEN: a goto command moves the view smoothly, it stops at the limits, the watchdog stops it when commands stop, and the HUD shows the real angles.

## Step 6: Keyboard + control row
- WASD and arrows: hold to send rate commands at 30 deg/s, Shift for 90 deg/s, sent at 20 Hz while held. Release sends zero.
- C or the Recentre button sends `recenter`.
- Click on the feed: `goto` that point (pixel offset to angle using the HFOV in config).
- Keys are ignored while focus is in a text input.

DONE WHEN: smooth driving, no jitter on release, Recentre works from both the key and the button.

## Step 6b: Zoom (sniper-style)
Magnification on the live feed, controlled like a scope in a shooter game.

**How zoom is made (backend, one zoom provider interface like the turret):**
- `DigitalZoom` (always available): crops the centre of the frame and scales it back up before encoding. It costs resolution: the Pocket 3 sends 1080p, so 4x shows about 480 x 270 real pixels. Max level comes from the camera's presets in config. The HUD labels it DIGITAL so nobody mistakes it for optical zoom.
- `CameraZoom` (only if 5A worked): drives the Pocket 3's own zoom through the Pocket3-Controller app (`camera_set_zoom`). Sharper than DigitalZoom because the camera zooms before it scales down to 1080p. Labelled CAMERA.
- The turret's real camera (Arducam IMX462 day/night, from Phase 3) has a fixed wide lens and no zoom control, so on the turret zoom is always `DigitalZoom`, with presets 1x and 2x only (2x still shows 960 x 540 real pixels and looks clean). Zoom presets are set per camera in config. `CameraZoom` stays as the slot for a future optical-zoom camera that exposes zoom over UVC. Swapping cameras then changes only the provider, not the controls or the HUD.
- On SimTurret, zoom applies inside the sim's crop window. Zoom happens in the backend, so the stream, the recording and the detector's box mapping all see the same picture.

**Levels and feel:**
- Preset levels are set per camera in config: Pocket 3 (testing) 1x, 2x, 4x. Arducam (turret) 1x, 2x. Changes animate over 150 ms with ease-out, like a scope coming up. Never an instant jump.
- **ADS (aim down sights):** hold to go to the ADS level (default 2x, or the next preset above the current base). Release returns to the base level. Like holding left trigger in Call of Duty.
- **Sensitivity scales with zoom:** turn rates are divided by the current level (config multiplier, default 1.0), so the picture moves at the same speed on screen at every zoom level. This is what makes zoomed aiming controllable.
- **Field of view follows zoom:** effective HFOV = HFOV / level. Click-to-centre, the heading tape scale and the tilt ladder all use the effective HFOV, so they stay correct when zoomed.

**Keyboard and mouse:**
- Hold right mouse button over the feed, or hold Z: ADS.
- Mouse wheel over the feed, or + and -: step the base level up and down.
- 0: back to 1x.

**Events:** zoom level changes are not logged (too noisy). ADS is not logged.

DONE WHEN: hold Z or right-click zooms in smoothly and releasing zooms back out; the wheel steps through the camera's presets; aiming at the highest preset feels as controllable as at 1x; click-to-centre lands on the clicked point at every zoom level; the feed stays at 25+ FPS.

## Step 7: Controller
- Browser Gamepad API, polled every animation frame. Xbox or PlayStation over USB or Bluetooth in Chrome.
- Left stick sets pan and tilt rate. Deadzone 0.12, cubic curve, max 90 deg/s at 1x (divided by zoom level, Step 6b). A or Cross recentres.
- Zoom, mapped like Call of Duty:
  - Left trigger (LT / L2): hold for ADS. Treated as a button past 30% pull, so a light squeeze is enough.
  - D-pad up / down: step the base zoom level through the presets.
  - Right stick click (R3): back to 1x.
- Triggers and the D-pad are read with their own small deadzones so a resting finger doesn't zoom.
- INPUT chip switches to CONTROLLER. Connect and disconnect are logged.

DONE WHEN: fine aim on small pushes, fast slews at full push, holds still when released; LT zooms in and out smoothly; D-pad steps zoom; aiming at the highest preset is as controllable as at 1x.

## Step 8: Record, replay, deploy
- R or a button starts and stops a recording: `sessions/<id>/video.mp4` plus `state.jsonl` and `events.jsonl` with timestamps.
- `ReplaySource` plays a session in sync: video plus state, so every panel and alert replays as it happened. Play, pause and scrub.
- Build a replay-only deployment of the frontend (no backend, no controls) with one curated session, and deploy it to Vercel. Controls are hidden and a "Replay of a recorded session" banner is shown.
- README links the hosted replay and shows a GIF.

DONE WHEN: the public link plays a real session with no backend running anywhere.

## Out of scope for Phase 1
Sweep, thermal, RF and airspace data, tracks data, Arduino, remote live control with login. Their panels stay in the empty state.

---

# Phase 2: software only, during the India trip (3 weeks)

Hardware available: the laptop and an iPhone as the camera (Continuity Camera, see Step 3). The Pocket 3, controller, Arduino, servos and RTL-SDR stay home. Everything runs on SimTurret, so the 5A Pocket 3 gimbal test happens before the trip or waits until you're back. The phone can't be used for anything else while it's the camera. Everything must run offline once the downloads below are done.

iPhone in India: run it wired to the Mac, with cellular data off on the iPhone. Apple notes that during wireless Continuity Camera the iPhone may drop Wi-Fi and use cellular data instead, which would mean roaming charges. Zoom presets for the iPhone camera: 1x and 2x.

Before leaving: run the 5A Pocket 3 gimbal test at home, since the Pocket 3 isn't travelling. Its result decides whether the Pocket 3 can stand in for the turret later, not the India work.

**Order:** 9 Detection and tracks, 10 Thermal tab, 11 Panorama sweep. Same priority as the original plan (thermal before sweep). If time runs short, 11 slips to Phase 3.

**Footage:** nothing recorded on the trip is used for demos or the hosted replay. Demo sessions are recorded at home on the finished turret (Step 8's recorder, Phase 3).

**Licence:** Ultralytics YOLO is AGPL-3.0. This repo stays public and non-commercial, so add an AGPL-3.0 `LICENSE` file at the repo root with Step 9 and that's compliance done.

**Before leaving (on good internet):**
- YOLO weights (nano size, latest Ultralytics release) into the repo's model folder (gitignored). Verify the backend starts and detects with Wi-Fi off.
- KAIST Multispectral preview set (1.44 GB, aligned RGB + thermal pairs, day and night).
- Teledyne FLIR ADAS v2 (free, behind a request form; RGB and thermal with COCO-format labels, person and vehicle classes).
- Python packages for Phase 2 installed and pinned in `requirements.txt`.

## Contract additions (Phase 2)
State gains:
```json
"detector":{"status":"OK","hz":9.6,"model":"yolo-nano"},
"tracks":[{"id":"TRK-0007","cls":"PERSON","conf":0.91,"box":[0.58,0.30,0.09,0.46],
           "state":"NEW","first_seen":1734490860.2,"last_seen":1734490867.1,"source":"CAM"}],
"sweep":{"status":"IDLE","id":14,"stop":0,"stops":8,"last":1734490682.0}
```
- `box` is `[x, y, w, h]`, normalised 0 to 1, relative to the image the operator is currently shown (after any SimTurret crop).
- `detector.status`: `OFF`, `LOADING`, `OK` or `ERR`.
- `tracks[].source`: `CAM` (live detection) or `SWEEP` (found by a sweep).
New commands:
```json
{"type":"ack","id":"TRK-0007"}
{"type":"sweep","on":true}
```
New events: `TRACK` (new, lost), `ACK`, `SWEEP` (started, complete, aborted), `CHANGE` (new object at a stop), `DET` (detector loaded, failed).

## Step 9: Detection and tracks
- **Model:** Ultralytics YOLO, nano size, latest release, version pinned. Runs on Apple Silicon through PyTorch MPS, with CPU fallback. Classes kept from COCO: person, bicycle, car, motorcycle, bus, truck. Confidence threshold in config (start at 0.5).
- **Tracking:** Ultralytics' built-in ByteTrack (`model.track(..., persist=True)`). Our layer on top maps its IDs to console IDs (TRK-0001, TRK-0002, counting up per session), only creates a track after 3 consecutive hits (no one-frame flicker tracks), and marks it LOST after 2 s unseen. NEW and ACK states live in our layer.
- **Own thread.** Detection takes the newest frame, runs at a target rate from config (start 10 Hz) and never blocks capture or streaming. If it can't keep up, it skips frames, it never queues them.
- **UI:** boxes and labels on the feed (and focus view) per DESIGN.md. Tracks panel lists active tracks, NEW first, with Ack. Ack sends `ack`, the row and box switch to ACK style. DET chip in the top bar. Tracks panel meta shows `<n> ACTIVE`.
- **Events:** new track, lost track, ack, detector loaded.
- Add the AGPL-3.0 `LICENSE` file in this step.

DONE WHEN: walking into frame creates one NEW track that keeps its ID while you move; Ack works from the panel; leaving frame logs LOST after about 2 s; detection holds 8 Hz or more and the feed stays at 25+ FPS; it all works with Wi-Fi off.

## Step 10: Thermal tab (dataset playback with fusion)
The turret camera can't see heat, so this tab is clearly labelled dataset playback, never presented as live.
- **Data:** KAIST preview set for fusion (its RGB and thermal frames are pixel-aligned, so one box fits both). FLIR ADAS v2 for thermal-only person and vehicle detection (its two cameras have different fields of view, so its RGB and thermal frames are not aligned).
- **Fusion (late fusion, no training):** run the Step 9 detector on the RGB frame and on the thermal frame separately, then merge the two box sets (match by IoU, keep the higher confidence, mark which modality saw it: RGB, THERMAL or BOTH).
- **Evaluation:** a script computes recall and false positives per mode (RGB only, thermal only, fused) on KAIST day and night subsets, against the dataset labels. The numbers go in the tab and in `docs/results/thermal.md`. This is the interview story: what RGB misses at night that thermal catches.
- **UI:** THERMAL rail tab opens the Thermal view (DESIGN.md section 4). Mode toggle RGB / THERMAL / FUSED, sequence picker, day/night filter, play, pause, scrub.
- Stretch only: fine-tune the detector on FLIR thermal frames. Skip it if training is too slow on the laptop.

DONE WHEN: a KAIST night sequence plays with fused boxes, the mode toggle visibly changes what's found, and the evaluation numbers are generated by the script, not typed in.

## Step 11: Panorama sweep and change detection
- **Sweep:** Start sweep (button or command) runs a preset across the pan limits at the current tilt: a fixed number of stops from config (start 8), settle 0.5 s at each, capture one frame. Runs through the turret interface only, so it works on SimTurret, 5A and the Arduino later.
- **Operator override:** any manual input (keyboard, click, controller, Recentre) aborts the sweep immediately and logs it. The operator is always in control.
- **Panorama:** frames are placed by their known pan angle (angle to pixels using the HFOV in config), not by feature matching. That's deterministic, works on SimTurret, and is how a turret with known angles should do it.
- **Change detection:** run the detector on each stop's frame and compare with the same stop in the previous sweep. An object with no IoU match at that stop is a change: boxed on the panorama, logged as CHANGE, and added to Tracks with source SWEEP.
- **UI:** Panorama panel shows the latest panorama with changes boxed and stop angles underneath; meta `<n> STOPS / LAST hh:mm:ss`. SWEEP rail tab opens the Sweep view (DESIGN.md section 4). Control row status line shows `SWEEP RUNNING 3/8` while it runs. The latest panorama is served at `/api/panorama/latest.jpg` behind the same origin check.

DONE WHEN: two sweeps in a row with a person added between them produces exactly one CHANGE at the right stop; a key press mid-sweep aborts it; the feed stays at 25+ FPS during a sweep.

## Stays for home (Phase 3)
RF spectrum and airspace panels (need the RTL-SDR), Arduino and servos, Arducam swap, controller testing on the real turret, recording the demo sessions for the hosted replay, and Step 11 if it slipped.
