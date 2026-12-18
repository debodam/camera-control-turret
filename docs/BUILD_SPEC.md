# Turret Build Spec: Phase 1 (interface first)

Decided in the master planning chat. Build in order, one ticket per step. Don't start the next step until Debo confirms the current one works.
Visual rules live in `docs/design/DESIGN.md`. If a step shows this spec is wrong, flag it as TAKE TO MASTER CHAT instead of working around it.

## Stack
Python 3.11+, pygame (window, drawing, input), opencv-python (capture only). One window, one main loop.

## Folder layout
```
camera-control-turret/
  main.py
  assets/fonts/            Inter + JetBrains Mono TTFs (OFL)
  console/
    config.py              tunable numbers (speeds, limits, camera index)
    theme.py               every colour and font, from DESIGN.md section 2
    layout.py              every region rect, from DESIGN.md section 3
    state.py               ConsoleState: the one object panels read from
    widgets.py             chip, button, panel frame, scrim text
    panels/                topbar.py, rail.py, feed.py, controls_row.py,
                           panorama.py, tracks.py, rf.py, airspace.py, eventlog.py
    video/capture.py
    turret/base.py, sim.py
    controls/keyboard.py, gamepad.py
  docs/design/
```

## Step 1: Console shell
- 1440 x 820 window that matches the layout of `console-full.png`, with no camera yet.
- Top bar: icon, name, site line, all five chips, live UTC and local clocks.
- Chips: CAM OFF, TURRET OFF, SDR OFF, ADS-B OFF, INPUT KEYBOARD.
- Rail: six tabs. Clicking one makes it the active tab (highlight only, LIVE content stays).
- Every panel drawn with its header and its empty state (DESIGN.md: "Empty panel state").
- Feed region shows NO SIGNAL. Control row buttons drawn, with a hover state, doing nothing yet.
- Fonts bundled and loaded from `assets/fonts/`, no system fonts.

DONE WHEN: a side-by-side screenshot next to `console-full.png` has the same regions, colours and type. Idle at 60 FPS. Q or Esc quits.

## Step 2: Live feed + event log
- Pocket 3 in USB webcam mode. A helper script lists camera indexes and resolutions.
- Capture 1920 x 1080 on a background thread that keeps only the newest frame. Scaled into the feed region.
- CAM chip from ConsoleState: `CAM  OK  <fps> FPS`, or `CAM  LOST` in ERR.
- Camera unplugged: NO SIGNAL, retry every 2 s, recover on replug without restarting.
- Event log panel goes live: SESSION start, CAM connected, CAM lost, timestamps in local time, newest on top.
- Check the Pocket 3 feed is clean (no on-screen overlays). If not, turn them off on the camera, not in code.

DONE WHEN: live feed at 25+ FPS inside the shell, unplug and replug recovers, the log shows each event.

## Step 3: Feed HUD
Everything listed under "Feed" in DESIGN.md section 4, read from ConsoleState: camera label, DAY badge, heading tape, crosshair, tilt ladder, PAN/TILT/SLEW/ZOOM readouts. Pan and tilt read 0.0 until Step 4. H toggles the HUD.

DONE WHEN: HUD matches the design and the feed stays at 25+ FPS.

## Step 4: Turret interface + movement
- `turret/base.py`: `set_target(pan, tilt)`, `update(dt) -> (pan, tilt)`, `limits`, `link_status`. Nothing outside `turret/` knows which turret is plugged in.
- 4A (max 2 hours): drive the Pocket 3 gimbal through the unofficial Pocket3-Controller Mac app (YuhuanStudio, MCP tools `move_gimbal` / `stop_gimbal`). Requires macOS 27 on Apple Silicon, and our app must still receive video. Any failure: stop, go to 4B.
- 4B (fallback): SimTurret. A 960 x 540 window cut from the 1080p frame, moved by pan and tilt. Limits pan ±20, tilt ±11. Max slew 90 deg/s.
- TURRET chip shows SIM or POCKET3. Event log records the turret connecting.

DONE WHEN: a target moves the view smoothly, it stops at the limits, and the HUD shows the real angles.

## Step 5: Keyboard + control row
- WASD and arrows: hold to move at 30 deg/s, Shift for 90 deg/s. C or the Recentre button returns to 0,0.
- Click on the feed: centre on that point (pixel offset to angle using the HFOV in config).

DONE WHEN: smooth driving, no jitter on key release, Recentre works from the keyboard and the button.

## Step 6: Controller
- pygame joystick, Xbox or PlayStation over USB or Bluetooth. Left stick sets pan and tilt speed.
- Deadzone 0.12, cubic speed curve, max 90 deg/s. A or Cross recentres.
- INPUT chip switches to CONTROLLER. Plugging or unplugging is handled and logged.

DONE WHEN: fine aim on small pushes, fast slews at full push, holds still when released.

## Out of scope for Phase 1
Recording, sweep, thermal, RF, airspace, tracks data, Arduino. Their panels stay in the empty state.
