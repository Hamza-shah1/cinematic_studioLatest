# skills.md: 2D cartoon production guide

Characters and backgrounds in this pack are original. Shot data (timing, framing, camera) was measured from the two reference videos.

## Video 1 numbers (soft-shaded drama style)
### fps
23.976
### shots
260
### median_shot_sec
1.71
### framing_pct
- medium: 39
- wide: 23
- insert: 18
- close_up: 8
- extreme_wide: 7
- graphic: 3
- extreme_close_up: 2
### angle_pct
- eye_level: 71
- high_angle: 15
- low_angle: 9
- over_shoulder_or_back: 3
- pov: 3
### camera_pct
- static: 71
- tilt_down: 10
- zoom_in: 9
- tilt_up: 9
- pan_left: 7
- zoom_out: 7
- pan_right: 7
### action_pct
- body_action: 28
- react: 25
- idle_or_establish: 21
- talk: 17
- gesture: 7
- effect: 3
### frames_between_drawing_changes_pct
- 1: 70
- 2: 25
- 3: 3
- 4: 1
- 5: 0
- 6: 0

## Video 2 numbers (bold-outline comedy style)
### fps
25.0
### shots
114
### median_shot_sec
1.94
### framing_pct
- medium: 45
- wide: 36
- close_up: 11
- insert: 4
- extreme_wide: 3
- graphic: 3
### angle_pct
- eye_level: 83
- high_angle: 6
- low_angle: 6
- over_shoulder_or_back: 4
- pov: 1
### camera_pct
- static: 68
- tilt_up: 11
- pan_right: 11
- zoom_out: 9
- zoom_in: 8
- tilt_down: 7
- pan_left: 4
### action_pct
- body_action: 31
- talk: 30
- effect: 17
- idle_or_establish: 11
- react: 10
- gesture: 3
### frames_between_drawing_changes_pct
- 1: 73
- 2: 25
- 3: 1
- 4: 1
- 5: 0
- 6: 0

## Art style
- soft: thin outline (2.5 px at 400 px width), cel shading with one shadow tone (skin x0.8), painted backgrounds, warm indoor and blue night palettes.
- bold: thick dark outline (6 px), flat fills, angular head and jaw shapes, pastel teal sky, saturated costumes.

## Camera rules for the editor
- Default is a locked camera. Use cuts, not moves, to change framing.
- Conversation: medium shot of A, then matching medium of B; keep each on its own side of the frame.
- zoom_in: scale 1.00 to the shot's scale_end with ease in-out. pan/tilt: move the frame by shift_x_pct / shift_y_pct over the shot.
- Parallax: move background 0.4x, characters 1x, foreground 1.4x.

## Movement and behaviour (recommended defaults)
- Layers per character: legs, torso, arm_l, arm_r, head, mouth. Pivot arms at the shoulder, head at the neck.
- Blink every 2 to 5 s for 3 frames. Idle breathing: torso scale Y 1.00 to 1.015 over 3 s.
- Gesture: small counter-move (4 frames), main move (8), overshoot and settle (6).
- Walk cycle: 4 key poses (contact, down, pass, up), 24 frames for two steps.
- React: hold 6 frames, widen eyes, move head back 10 px.

## Lip sync (recommended method, not measured from the videos)
- Mouth shapes: rest, A, E, O, MBP, FV. Change at most 12 times per second.
- Run lipsync.py on a clean voice track; swap the #mouth group at each timestamp.

## Data accuracy
- Cuts and camera moves are automatic estimates; fades, flashes and fast action can cause errors.
- Framing, angle and action were judged from one middle frame of each shot.
- Audio and dialogue were not analysed.