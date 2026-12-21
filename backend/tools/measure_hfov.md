# Measuring a camera's HFOV

`CAMERA_HFOV_DEG` in `app/config.py` sets the reticle's degree marks, and later click-to-centre and Step 12's bearings. Measure it once per camera.

1. Put the camera level, pointing straight at a flat wall, at zoom 1x. Turn off Center Stage and any other video effect.
2. Measure the distance D from the camera's lens to the wall.
3. Open the console and look at the live picture. Have someone mark the wall where the left edge and the right edge of the picture fall.
4. Measure the width W between the two marks, in the same unit as D.
5. From `backend/`, run `.venv/bin/python tools/hfov.py W D`. It prints HFOV = 2 x atan(W / 2D) in degrees.
6. Put the result in `CAMERA_HFOV_DEG` and remove the ESTIMATE note.

A larger D gives a more accurate result. 2 m or more is good.
