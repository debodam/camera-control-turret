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
```
Field notes:
- `cam.zoom`: current zoom factor, 1.0 with no zoom. Add it to `cam` (`{"fps":29.8,"name":"Osmo Pocket 3","zoom":1.0}`).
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

## Step 7: Controller
- Browser Gamepad API, polled every animation frame. Xbox or PlayStation over USB or Bluetooth in Chrome.
- Left stick sets pan and tilt rate. Deadzone 0.12, cubic curve, max 90 deg/s. A or Cross recentres.
- INPUT chip switches to CONTROLLER. Connect and disconnect are logged.

DONE WHEN: fine aim on small pushes, fast slews at full push, holds still when released.

## Step 8: Record, replay, deploy
- R or a button starts and stops a recording: `sessions/<id>/video.mp4` plus `state.jsonl` and `events.jsonl` with timestamps.
- `ReplaySource` plays a session in sync: video plus state, so every panel and alert replays as it happened. Play, pause and scrub.
- Build a replay-only deployment of the frontend (no backend, no controls) with one curated session, and deploy it to Vercel. Controls are hidden and a "Replay of a recorded session" banner is shown.
- README links the hosted replay and shows a GIF.

DONE WHEN: the public link plays a real session with no backend running anywhere.

## Out of scope for Phase 1
Sweep, thermal, RF and airspace data, tracks data, Arduino, remote live control with login. Their panels stay in the empty state.
