# Turret Build Spec: Phase 1 (web console, interface first)

Decided in the master planning chat. This replaces the earlier pygame spec completely.
Build in the order of "Build plan" below, one ticket per step or sub-step. Don't start the next one until Debo confirms the current one works.
Visual rules live in `docs/design/DESIGN.md`. If a step shows this spec is wrong, flag it as TAKE TO MASTER CHAT instead of working around it.
Lines marked `OPEN:` are gaps the master chat still has to decide. Don't build past one by guessing.

## Build plan (Dec 20 to Jan 11)

Built on main before Dec 20: Steps 1, 1b, 2, 3 and 4.

**Tonight (Dec 20, before the trip).** Small, focused tickets, one prompt each.
- D1: docs update for this plan.
- C1: the iPhone as the live camera through Continuity Camera. The name check matches the iPhone instead of the Pocket 3. Wired, cellular data off (Step 3).
- V1: video-file camera source (Step 3).
- R1: the camera reticle replaces the old crosshair, if the HUD still draws the old cross (DESIGN.md section 4, "Reticle").
- Stretch, only if time allows: Step 5 (5B SimTurret only), Step 6, Step 6b.

**Plane (Dec 21).**
- K1: Step 12's Kalman filter as a standalone module on synthetic tracks, no camera (Step 12, K1.1 to K1.6).

**India (Dec 22 to Jan 11).** On recorded clips from the iPhone, through the video-file source.
- Step 9: detection and tracks (S9.1 to S9.6).
- K2: Step 12's perception half on real tracks, no turret control (K2.1 to K2.5).
- Step 10: thermal tab (S10.1 to S10.5).
- Step 11h: handheld panorama and change detection (S11.1 to S11.5).

**Back Jan 11.** Step 7 controller, servos and Arduino, Step 12 control half, Step 11 sweep on turret angles, Step 8 record, replay and deploy, and the sub-250 g drone test last. The parts are ordered and waiting.

## Architecture

```
Browser (React console)  <-- WebSocket /ws (state + events out, commands in) -->  FastAPI backend (laptop)
Browser <img>            <-- MJPEG /video.mjpg ------------------------------------  camera thread (live camera or video file)
                                                                                    turret (SimTurret now, Arduino later)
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
 "cam":{"fps":29.8,"name":"iPhone","hfov":108.0,"source":"camera"},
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
{"type":"source","mode":"clip","clip":"test1.mov"}
{"type":"source","mode":"camera"}
```
Field notes:
- `zoom` (top-level object, replaces the earlier `cam.zoom` idea): `{"level":2.0,"target":4.0,"base":1.0,"max":4.0,"ads":false,"kind":"DIGITAL","presets":[1.0,2.0,4.0],"lens":0.5,"hfov":69.1}`. Levels are digital (1 is the whole frame). `level` is the current magnification, `target` where it is animating to, `base` the level to return to when ADS is released, `kind` is `DIGITAL` or `CAMERA`. `presets` are the camera's digital levels, `lens` is `CAMERA_LENS_BASE` (the console shows `lens` x level), and `hfov` is the effective HFOV at `level` (Step 6b).
- `zoom` command sets the base level directly (a digital level, clamped to the presets' range), `zoom_step` moves one preset level up (1) or down (-1) and stops at the ends, `ads` holds or releases aim-down-sights. Messages that aren't valid commands are ignored.
- `cam.source` (V2): `"camera"` for the live camera, `"clip"` while a test clip plays. The clip's file name is never sent. `source` switches the live camera and a test clip (Step 3, V2). `clip` must be exactly a name `/api/clips` lists. Anything else is refused.
- `GET /api/clips` (V2): `{"clips":["test1.mov"]}`, the test clips the operator can pick.
- `cam.hfov` (R1): the camera's horizontal field of view in degrees at digital level 1, from `CAMERA_HFOV_DEG` in `config.py`. The reticle's degree marks use it.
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
- Camera: built with the Pocket 3 in USB webcam mode. From C1, the iPhone through Continuity Camera. From V1, a recorded video file can stand in for the camera. A helper script lists camera indexes and resolutions.
- Capture 1920 x 1080 on a background thread that keeps only the newest frame. Serve it as MJPEG at `/video.mjpg`.
- The feed is an `<img crossorigin="anonymous">`, so the browser sends an `Origin` header. A plain `<img>` sends none and would be refused. `/video.mjpg` uses the same allowlist check as `/ws` and returns `Access-Control-Allow-Origin` for allowed origins. Works in Chrome and WebKit (Safari's engine). Firefox sends no `Origin` here, so it shows no video. It isn't supported.
- Feed panel shows the stream. CAM chip from state: `CAM  OK  <fps> FPS` or `CAM  LOST`.
- Camera unplugged: NO SIGNAL, retry every 2 s, recover on replug. Events logged.
- Check the camera feed is clean (no on-screen overlays). If not, turn them off on the camera, not in code.

Decisions:
- `config.py` holds `CAMERA_MATCH`, `CAMERA_DISPLAY_NAME` (sent as `cam.name`), capture size 1920 x 1080, JPEG quality 80, retry interval 2 s and lost timeout 2 s.
- Camera selection by name (C1): the backend opens the first camera whose device name contains `CAMERA_MATCH`, ignoring case. Default "iPhone". "OsmoPocket3" for the Pocket 3, which is the name macOS reports for it. The index is found by name each time it opens, in OpenCV's own order: video and muxed devices, sorted by unique ID. If no device matches, cam is LOST and it retries every 2 s. It never falls back to another camera, so it can't silently stream the MacBook's built-in camera. When the Arducam arrives, changing `CAMERA_MATCH` and `CAMERA_DISPLAY_NAME` is the swap.
- Privacy (C1): device names can contain the owner's name. The full device name is never logged, sent in state or events, or written to a file. Only `CAMERA_DISPLAY_NAME` (default "iPhone") leaves the backend. The helper script may print full names to its terminal only.
- C1: the iPhone through Continuity Camera is the live camera for the trip. Use it wired, with cellular data off on the iPhone, landscape, with Center Stage and other video effects off: Center Stage pans and zooms the picture by itself, which fights the turret, zoom and detection. In India it is handheld, so the picture shakes. That's fine as long as the logic works.
- OPEN: unplugging the cable doesn't disconnect the iPhone. Continuity Camera switches to wireless and keeps streaming, which could use cellular data. The backend can't tell wired from wireless. Disconnect from the iPhone to stop it.
- V1: video-file camera source. The backend plays a recorded clip (an iPhone video AirDropped to the Mac) as if it were the live camera, looping, at real-time speed. It goes through the same thread, encoder, zoom, `/video.mjpg` and cam link as a live camera, so nothing downstream knows the difference.
  - One video source interface: `open_source()` in `backend/app/video/capture.py` returns the camera or a `Clip` (`video/clip.py`). Both read like a `cv2.VideoCapture`. Nothing outside `video/` knows which is active.
  - Selected by `CAMERA_SOURCE` (`"camera"`, the default, or `"file"`) and `VIDEO_FILE` in `config.py`. Both can be set from the environment: `CAMERA_SOURCE=file VIDEO_FILE=clips/test1.mov ./dev.sh`. A relative `VIDEO_FILE` is relative to `backend/`. From V2 this is a developer shortcut only: the operator switches from the console.
  - Clips live in `backend/clips/`, which git ignores. Footage of people is never committed.
  - Pacing: frames come out at the clip's own frame rate in real time, never faster. Running late restarts the schedule from now, with no burst. `cam.fps` is the real delivered rate.
  - Looping: at the end it carries on from frame 0 on the same schedule, with no CAM events and no gap in `cam.fps`.
  - `cam.name` is `VIDEO_DISPLAY_NAME` ("Clip"). The file's path or name never appears in state, events or logs.
  - HFOV and lens base come from the camera's config (`CAMERA_HFOV_DEG`, `CAMERA_LENS_BASE`): clips are shot on the same 0.5x lens, so zoom and the reticle behave the same.
  - The clip must be landscape 16:9. Frames that aren't 1920 x 1080 are scaled to it. A portrait clip, another shape, or a file that can't be decoded shows CAM LOST and logs one backend line, with no path (for example `Video file: portrait (1080 x 1920); it must be landscape 16:9. Showing CAM LOST.`). A missing file shows CAM LOST and is retried every 2 s like the camera, so a clip copied in later starts by itself.
  - H.264 and HEVC both decode with the opencv-python build in use, with no other dependency.
  - Play, pause and scrub are Step 8 (ReplaySource).
- V2: switch between the live camera and a test clip from the console, without restarting.
  - Live camera is the default, always. Every backend start opens the camera. Clip mode only starts when the operator picks a clip. `CAMERA_SOURCE=file` stays as a developer shortcut only.
  - `GET /api/clips` returns `{"clips":[...]}`: the file names (no folders) of the `.mov` and `.mp4` files directly inside `backend/clips/` (`CLIPS_DIR`), in name order. Suffixes match in any case, since the iPhone AirDrops `IMG_1234.MOV`. Hidden files (names starting with ".", such as macOS's `._` files) and folders are left out.
  - Access: the same allowlist check as `/ws`. Browsers send no `Origin` when a page fetches from its own address, so a request with no `Origin` also passes when the browser's `Sec-Fetch-Site` header is `same-origin` and the `Host` it asked for is an allowed origin. No page can set `Sec-Fetch-Site`. Vite's `/api` proxy keeps the page's `Host` (`changeOrigin: false`) so the backend can check it.
  - `/ws` commands: `{"type":"source","mode":"clip","clip":"<name>"}` and `{"type":"source","mode":"camera"}`.
  - Security: a clip command is accepted only if the name is exactly one `/api/clips` returns at that moment. A name with `/`, `\`, `..` or a NUL, or one not in the list, is refused, changes nothing, and logs one line that never repeats the input: `Refused a test clip command: not one of the clips in backend/clips.` The console can never make the backend open a path of its choosing.
  - Switching wakes the capture thread, which releases the current source and opens the new one through V1's `open_source()`, with no 2 s wait. Opening the new source doesn't count towards CAM LOST: the 2 s lost timeout starts once it has opened.
  - `cam.source` is where the frames on screen come from. It changes with the new source's first frame, so the clip's last frame is never labelled live. With nothing on screen (CAM LOST) it says what the backend is trying to open. `cam.name` is "Clip" in clip mode. The clip's file name never appears in state, events or logs.
  - Events, kind CAM: "Switched to test clip" and "Back to live camera", with the new source's first frame. An intentional switch never sends "Camera lost" or "Camera connected". A source that fails to open after a switch is a real loss: "Camera lost" after 2 s, and it keeps retrying the source the operator picked.
  - Console: see DESIGN.md (control row, status chip, feed, focus view).
- The helper script is `backend/tools/list_cameras.py`. It lists each camera in OpenCV's index order with its full device name, the size and frame rate it really delivers after requesting 1920 x 1080, and which one `CAMERA_MATCH` picks. It releases every camera it opens. `--snap` saves one frame per camera in `.debug/`.
- One background thread captures. It starts with the app and stops cleanly on shutdown, releasing the camera. Each new frame is JPEG-encoded once and shared by all stream clients. A client is never sent the same frame twice.
- `cam.fps` is the number of frames captured in the last second. The CAM chip rounds it to a whole number. Focus view keeps one decimal.
- The cam link is OK while frames arrive and LOST after 2 s without one, including at startup with no camera. It is OFF only during LINK LOST.
- The backend sends CAM events: "Camera connected" when frames start and on each recovery, "Camera lost" when it goes LOST. Once per transition, never per retry.
- The `<img>` is mounted only while the link and cam are both OK. Otherwise NO SIGNAL. Each time cam becomes OK it remounts with a fresh query param. `object-fit: contain`, never stretched or cropped.
- Focus view follows the same rule. Only one view is mounted at a time, so a console only ever has one stream open.
- The reticle (DESIGN.md section 4) shows only while the video is showing.

DONE WHEN: 25+ FPS in the browser, unplug and replug recovers without restarting anything.

## Step 4: Feed HUD
Everything under "Feed" in DESIGN.md section 4, drawn as an HTML/SVG overlay on the video from state: camera label, DAY badge, heading tape, reticle, tilt ladder, PAN/TILT/SLEW/ZOOM readouts. H toggles the HUD.

DONE WHEN: HUD matches the design and moves with state, with no drop in feed FPS.

R1 (built after Step 4): the camera reticle replaces the old crosshair in the console feed and focus view.
- `CAMERA_HFOV_DEG` in `config.py`, sent as `cam.hfov`. The reticle places its marks from it, the drawn feed width and the zoom level, on the pinhole model (Step 6b replaced R1's linear degrees per pixel).
- The iPhone value is 108 deg, an ESTIMATE, measure after Jan 11. It is for the 0.5x ultra-wide lens, set in the macOS Video menu: about 13 mm full-frame equivalent, 2 x atan(36 / 26) = 108.3 deg. The main 1x lens would be about 69 deg. `backend/tools/measure_hfov.md` and `backend/tools/hfov.py` measure it.
- The thermal view gets the reticle when the thermal tab is built (Step 10).

## Step 5: Turret interface + movement (backend, stretch tonight)
- `turret/base.py`: `set_rate(pan, tilt)`, `set_target(pan, tilt)`, `update(dt) -> (pan, tilt)`, `limits`, `link_status`. Nothing outside `turret/` knows which turret is plugged in.
- Safety watchdog: if no command arrives for 250 ms, rates go to zero. The turret never keeps moving because a browser tab froze.
- The watchdog runs inside the backend, so it can't help if the backend itself freezes. Any real turret (the Arduino later) also needs a stop that works without the backend, in its firmware or a separate process. SimTurret doesn't need one.
- 5A (dropped): driving the Pocket 3 gimbal through the Pocket3-Controller Mac app. The Pocket 3 stays home and no extra Mac software is used, so only 5B is built.
- 5B: SimTurret. A 960 x 540 window cut from the 1080p frame before it is encoded, moved by pan and tilt. Limits pan ±20, tilt ±11. Max slew 90 deg/s.
- TURRET chip shows SIM. Event log records it.
- OPEN: the full list of TURRET chip states (SIM, the Arduino's state, FOLLOW from Step 12, OFF) and their chip colours.

DONE WHEN: a goto command moves the view smoothly, it stops at the limits, the watchdog stops it when commands stop, and the HUD shows the real angles.

## Step 6: Keyboard + control row (stretch tonight)
- WASD and arrows: hold to send rate commands at 30 deg/s, Shift for 90 deg/s, sent at 20 Hz while held. Release sends zero.
- C or the Recentre button sends `recenter`.
- Click on the feed: `goto` that point (pixel offset to angle using the HFOV in config).
- Keys are ignored while focus is in a text input.
- Step 12 adds Tab + T to select a track to follow.
- OPEN: where Tab + T sits in this key list. Tab also moves keyboard focus between buttons, which the console relies on for focus-visible states.

DONE WHEN: smooth driving, no jitter on release, Recentre works from both the key and the button.

## Step 6b: Zoom (sniper-style, stretch tonight)
Magnification on the live feed, controlled like a scope in a shooter game.

**How zoom is made (backend, one zoom provider interface like the turret):**
- `DigitalZoom` (always available): crops the centre of the frame and scales it back up before encoding. It costs resolution: the Pocket 3 sends 1080p, so 4x shows about 480 x 270 real pixels. Max level comes from the camera's presets in config. The HUD labels it DIGITAL so nobody mistakes it for optical zoom.
- `CameraZoom` (not built while 5A is dropped): would drive the Pocket 3's own zoom through the Pocket3-Controller app (`camera_set_zoom`). Sharper than DigitalZoom because the camera zooms before it scales down to 1080p. Labelled CAMERA.
- The turret's real camera (Arducam IMX462 day/night, from Phase 3) has a fixed wide lens and no zoom control, so on the turret zoom is always `DigitalZoom`, with presets 1x and 2x only (2x still shows 960 x 540 real pixels and looks clean). Zoom presets are set per camera in config. `CameraZoom` stays as the slot for a future optical-zoom camera that exposes zoom over UVC. Swapping cameras then changes only the provider, not the controls or the HUD.
- On SimTurret, zoom applies inside the sim's crop window. Zoom happens in the backend, so the stream, the recording and the detector's box mapping all see the same picture.

**Levels and feel:**
- Preset levels are set per camera in config: Pocket 3 (testing) 1x, 2x, 4x. iPhone 1x, 2x. Arducam (turret) 1x, 2x. Changes animate over 150 ms with ease-out, like a scope coming up. Never an instant jump.
- **ADS (aim down sights):** hold to go to the ADS level (default 2x, or the next preset above the current base). Release returns to the base level. Like holding left trigger in Call of Duty.
- **Sensitivity scales with zoom:** turn rates are divided by the current level (config multiplier, default 1.0), so the picture moves at the same speed on screen at every zoom level. This is what makes zoomed aiming controllable.
- **Field of view follows zoom, on the pinhole model** (this overrides the earlier HFOV / level). Angles aren't linear across a wide lens, so:
  - f_px = (width / 2) / tan(HFOV / 2)
  - effective HFOV at digital level L = 2 x atan(tan(HFOV / 2) / L). 108° at 4x is 38.0°, where HFOV / L gave 27°.
  - a point at angle a sits f_px x tan(a) from the centre, with the effective HFOV and the drawn width. 30° on the 108° lens at 970 px is 203.4 px out, where a x width / HFOV gave 270 px.
  - The reticle stadia use it (fixing R1). Click-to-centre (Step 6) and Step 12's bearings will use it too. The maths is one pure module on each side: `frontend/src/components/lens.ts` and `effective_hfov` in `backend/app/video/zoom.py`.
  - The heading tape and tilt ladder stay fixed-spacing scales for now. Turning them into true angle scales is a separate ticket after Step 5.

**Keyboard and mouse:**
- Hold right mouse button over the feed, or hold Z: ADS. Losing the window releases it.
- Mouse wheel over the feed, or + and -: step the base level up and down. One step per wheel notch (Chrome's delta of 100). A trackpad adds up to a notch.
- 0: back to the base level (digital 1).
- Keys are ignored while typing in an input, and with Cmd, Ctrl or Alt (Cmd + and - zoom the browser page).
- The browser's right-click menu is suppressed over the feed only.

**S6b decisions (built):**
- The iPhone lens is set in the macOS Video menu: the 0.5x ultra-wide. `CAMERA_LENS_BASE = 0.5`, and `CAMERA_HFOV_DEG = 108` belongs to that lens. Digital presets `CAMERA_ZOOM_PRESETS = (1, 2, 4)`, shown lens-equivalent as 0.5x, 1x, 2x (base x digital). The HUD keeps the DIGITAL / D-ZOOM wording so nobody mistakes it for optical.
- 4x digital shows about 480 x 270 real pixels of the 1080p frame and looks soft.
- `DigitalZoom` (`backend/app/video/zoom.py`) crops the centre and scales back to 1920 x 1080 before encoding, so every level streams 1080p. Changes animate over 150 ms (`ZOOM_TRANSITION_S`) with a cubic ease-out, 1 - (1 - t)^3. The console draws its stadia, bar and inset with the same curve, from the moment it sees the new target in state.
- `/overview.mjpg`: the whole frame, 320 px wide (`OVERVIEW_WIDTH`), about 10 FPS (`OVERVIEW_FPS`), same origin check as `/video.mjpg`. It is only encoded while the digital level is above 1. The console opens it only while the zoom extras show.
- Turn-rate sensitivity (rates divided by the level) and click-to-centre wait for Steps 5 and 6.
- DESIGN.md section 4 has the zoom bar, inset, HUD row and hint placement.

**Events:** zoom level changes are not logged (too noisy). ADS is not logged.

Zoom never stops Step 12's follow.

DONE WHEN: hold Z or right-click zooms in smoothly and releasing zooms back out; the wheel steps through the camera's presets; aiming at the highest preset feels as controllable as at 1x; click-to-centre lands on the clicked point at every zoom level; the feed stays at 25+ FPS.

## Step 7: Controller (back Jan 11)
- Browser Gamepad API, polled every animation frame. Xbox or PlayStation over USB or Bluetooth in Chrome.
- Left stick sets pan and tilt rate. Deadzone 0.12, cubic curve, max 90 deg/s at 1x (divided by zoom level, Step 6b). A or Cross recentres.
- Zoom, mapped like Call of Duty:
  - Left trigger (LT / L2): hold for ADS. Treated as a button past 30% pull, so a light squeeze is enough.
  - D-pad up / down: step the base zoom level through the presets.
  - Right stick click (R3): back to 1x.
- Follow (Step 12): D-pad left / right picks a track, X or Square starts following it.
- Triggers and the D-pad are read with their own small deadzones so a resting finger doesn't zoom.
- INPUT chip switches to CONTROLLER. Connect and disconnect are logged.

DONE WHEN: fine aim on small pushes, fast slews at full push, holds still when released; LT zooms in and out smoothly; D-pad steps zoom; aiming at the highest preset is as controllable as at 1x.

## Step 8: Record, replay, deploy (back Jan 11)
- R or a button starts and stops a recording: `sessions/<id>/video.mp4` plus `state.jsonl` and `events.jsonl` with timestamps.
- `ReplaySource` plays a session in sync: video plus state, so every panel and alert replays as it happened. Play, pause and scrub.
- Build a replay-only deployment of the frontend (no backend, no controls) with one curated session, and deploy it to Vercel. Controls are hidden and a "Replay of a recorded session" banner is shown.
- README links the hosted replay and shows a GIF.

DONE WHEN: the public link plays a real session with no backend running anywhere.

## Out of scope for Phase 1
Sweep, thermal, RF and airspace data, tracks data, Arduino, remote live control with login. Their panels stay in the empty state.

---

# Phase 2: software only, during the India trip (Dec 22 to Jan 11)

Hardware available: the laptop and an iPhone, handheld. No Pocket 3, no extra Mac software. The controller, Arduino, servos and RTL-SDR stay home. Nothing moves by motor. Most work runs on clips recorded on the iPhone and played through the video-file source (Step 3, V1). The live iPhone through Continuity Camera stays an option. The phone can't be used for anything else while it's the live camera. Everything must run offline once the downloads below are done.

No RF or jamming work in India, and no RF datasets. RF and airspace stay for later.

iPhone in India: run it wired to the Mac, with cellular data off on the iPhone. Apple notes that during wireless Continuity Camera the iPhone may drop Wi-Fi and use cellular data instead, which would mean roaming charges. Zoom presets for the iPhone camera: 1x and 2x.

**Order:** K1 on the plane, then 9 Detection and tracks, K2 (Step 12 perception half), 10 Thermal tab, 11h handheld panorama. If time runs short, 11h slips to Phase 3.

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
- `follow` (Step 12): `{"status":"TRACKING","track_id":"TRK-0007","err_deg":0.4,"pred":...,"coast_s":0.0}`. `status` is `OFF`, `TRACKING`, `COAST` or `LOST`.
- OPEN: the shape of `follow.pred` and whether `err_deg` is one number or pan and tilt separately.

New commands:
```json
{"type":"ack","id":"TRK-0007"}
{"type":"sweep","on":true}
{"type":"follow","id":"TRK-0007"}
```
- OPEN: how the console ends a follow by command (for example `id` null), as opposed to manual override.

New events: `TRACK` (new, lost), `ACK`, `SWEEP` (started, complete, aborted), `CHANGE` (new object at a stop, or in a handheld pass), `DET` (detector loaded, failed), `FOLLOW`.

## Step 9: Detection and tracks
- **Model:** Ultralytics YOLO, latest release, version pinned. Start with nano. S9.1 picks the size by measured FPS. Runs on Apple Silicon through PyTorch MPS, with CPU fallback. Classes kept from COCO: person, bicycle, car, motorcycle, bus, truck. Confidence threshold in config (start at 0.5).
- **Tracking:** Ultralytics' built-in ByteTrack (`model.track(..., persist=True)`). Our layer on top maps its IDs to console IDs (TRK-0001, TRK-0002, counting up per session), only creates a track after 3 consecutive hits (no one-frame flicker tracks), and marks it LOST after 2 s unseen. NEW and ACK states live in our layer.
- **Own thread.** Detection takes the newest frame, runs at a target rate from config (start 10 Hz) and never blocks capture or streaming. If it can't keep up, it skips frames, it never queues them.
- **UI:** boxes and labels on the feed (and focus view) per DESIGN.md. Tracks panel lists active tracks, NEW first, with Ack. Ack sends `ack`, the row and box switch to ACK style. DET chip in the top bar. Tracks panel meta shows `<n> ACTIVE`.
- **Events:** new track, lost track, ack, detector loaded.
- Add the AGPL-3.0 `LICENSE` file in this step.
- In India it runs on recorded iPhone clips through the video-file source.

Sub-steps, one ticket each:
- S9.1: YOLO on single frames. Choose the model size by measured FPS.
- S9.2: detection worker on the newest frame.
- S9.3: ByteTrack IDs.
- S9.4: tracks in the contract, Tracks panel with NEW/ACK and Ack, events.
- S9.5: boxes and TRK labels on the feed and focus view.
- S9.6: `docs/results/detection.md`.

DONE WHEN: walking into frame creates one NEW track that keeps its ID while you move; Ack works from the panel; leaving frame logs LOST after about 2 s; detection holds 8 Hz or more and the feed stays at 25+ FPS; it all works with Wi-Fi off.

## Step 10: Thermal tab (dataset playback with fusion)
The turret camera can't see heat, so this tab is clearly labelled dataset playback, never presented as live.
- **Data:** KAIST preview set for fusion (its RGB and thermal frames are pixel-aligned, so one box fits both). FLIR ADAS v2 for thermal-only person and vehicle detection (its two cameras have different fields of view, so its RGB and thermal frames are not aligned).
- **Fusion (late fusion, no training):** run the Step 9 detector on the RGB frame and on the thermal frame separately, then merge the two box sets (match by IoU, keep the higher confidence, mark which modality saw it: RGB, THERMAL or BOTH).
- **Evaluation:** a script computes recall and false positives per mode (RGB only, thermal only, fused) on KAIST day and night subsets, against the dataset labels. The numbers go in the tab and in `docs/results/thermal.md`. This is the interview story: what RGB misses at night that thermal catches.
- **UI:** THERMAL rail tab opens the Thermal view (DESIGN.md section 4). Mode toggle RGB / THERMAL / FUSED, sequence picker, day/night filter, play, pause, scrub.
- Stretch only: fine-tune the detector on FLIR thermal frames. Skip it if training is too slow on the laptop.

Sub-steps, one ticket each:
- S10.1: load aligned RGB and thermal pairs.
- S10.2: playback and the iron palette.
- S10.3: RGB picture-in-picture.
- S10.4: detection on each, then late fusion.
- S10.5: evaluation script and `docs/results/thermal.md`.

DONE WHEN: a KAIST night sequence plays with fused boxes, the mode toggle visibly changes what's found, and the evaluation numbers are generated by the script, not typed in.

## Step 11h: Handheld panorama and change detection (India)
The India version, with no turret. It makes the panorama from images, since there are no known angles.

- S11.1: record two passes over the same scene with the iPhone, by hand.
- S11.2: stitch each pass into a panorama with OpenCV's feature-based stitcher.
- S11.3: align pass 2 to pass 1.
- S11.4: change detection: difference, threshold, clean-up, minimum area.
- S11.5: Panorama panel with change boxes, and CHANGE events.
- OPEN: what the Panorama panel meta, the stop angles line and the Start sweep button show in the handheld version, and whether changes go into Tracks.

DONE WHEN: OPEN: no DONE WHEN given for 11h.

## Step 11: Panorama sweep and change detection (turret, back Jan 11)
Angle-based placement waits for the turret. The handheld version above uses feature matching instead.
- **Sweep:** Start sweep (button or command) runs a preset across the pan limits at the current tilt: a fixed number of stops from config (start 8), settle 0.5 s at each, capture one frame. Runs through the turret interface only, so it works on SimTurret and the Arduino later.
- **Operator override:** any manual input (keyboard, click, controller, Recentre) aborts the sweep immediately and logs it. The operator is always in control.
- **Panorama:** frames are placed by their known pan angle (angle to pixels using the HFOV in config), not by feature matching. That's deterministic, works on SimTurret, and is how a turret with known angles should do it.
- **Change detection:** run the detector on each stop's frame and compare with the same stop in the previous sweep. An object with no IoU match at that stop is a change: boxed on the panorama, logged as CHANGE, and added to Tracks with source SWEEP.
- **UI:** Panorama panel shows the latest panorama with changes boxed and stop angles underneath; meta `<n> STOPS / LAST hh:mm:ss`. SWEEP rail tab opens the Sweep view (DESIGN.md section 4). Control row status line shows `SWEEP RUNNING 3/8` while it runs. The latest panorama is served at `/api/panorama/latest.jpg` behind the same origin check.

DONE WHEN: two sweeps in a row with a person added between them produces exactly one CHANGE at the right stop; a key press mid-sweep aborts it; the feed stays at 25+ FPS during a sweep.

## Step 12: Track and Follow (visual servoing)
The operator picks a track and the turret keeps it centred by itself. It is visual servoing, not gimbal stabilisation. No IMU.

- **Select:** Follow button on a Tracks row, click its box on the feed, Tab + T on the keyboard, D-pad left / right and X or Square on the controller.
- **Filter:** constant-velocity Kalman filter in angle space, `[az, el, v_az, v_el]`. Bearing comes from the turret's pan and tilt plus the pixel offset at the effective HFOV (Step 6b).
- **Control:** feed-forward of the target's angular velocity plus PID on the predicted bearing error, clamped to max slew. An error deadband (start 0.3 deg, in config) covers servo deadband and stepping.
- **Latency:** predict ahead by `latency_ms` plus the detection frame's age.
- **Coasting:** on missed detections, follow the prediction (status COAST) and re-acquire the same track. After 1.0 s, LOST: the turret holds and follow ends.
- **Manual override:** any manual input stops follow on the same frame. Zoom does not.
- **Contract:** `state.follow`, the `follow` command and FOLLOW events (see "Contract additions").
- **Measurement:** a script writes `docs/results/follow.md`: RMS error, % of time within 1 deg, coasts, re-acquisitions.
- OPEN: a track is LOST after 2 s unseen (Step 9) but follow is LOST after 1.0 s. Confirm both, and what follow shows between 1 s and 2 s.
- OPEN: VFOV for the vertical bearing (K1.1) isn't in config yet. Give it, or derive it from HFOV and the frame's aspect.

**Rollout:**
- K1, on the plane: the filter as a standalone module on synthetic tracks, no camera.
  - K1.1: pixels to angles (bearing from pixel offset and HFOV/VFOV, including zoom).
  - K1.2: 1D constant-velocity Kalman, written by hand (predict, update, the effect of P, Q and R).
  - K1.3: 2D angle space `[az, el, v_az, v_el]` on synthetic paths, RMS error raw vs filtered.
  - K1.4: coasting (predict only, 1.0 s to LOST, gated re-acquisition).
  - K1.5: latency look-ahead (latency plus frame age).
  - K1.6: `docs/results/kalman_synthetic.md` with plots and the tuned Q and R.
- K2, in India: the perception half on real tracks from recorded clips, no turret control. With no turret, pan and tilt are 0 and `latency_ms` is null, so bearing is the pixel offset only and the look-ahead is frame age only.
  - K2.1: one K1 filter per track.
  - K2.2: coast through occlusion and re-acquire the same ID.
  - K2.3: select a track (Follow button, click its box, Tab + T) and `state.follow`.
  - K2.4: lock-on overlay (DESIGN.md section 4, "Follow").
  - K2.5: `docs/results/follow.md` perception metrics.
- Control half on the real servos from Jan 11.
- A sub-250 g drone test last.

DONE WHEN: OPEN: no DONE WHEN given for Step 12.

## Stays for home (Phase 3)
From Jan 11: Step 7 controller, Arduino and servos, Step 12 control half, Step 11 sweep on turret angles, Step 8 record, replay and deploy (including the demo sessions for the hosted replay), and the sub-250 g drone test last. Later: RF spectrum and airspace panels (need the RTL-SDR), the Arducam swap, and Step 11h if it slipped.
