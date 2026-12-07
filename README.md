# Monsoon Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kiroroai/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kiroroai/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

5-a-side street football in a Jakarta kampung at dusk, in the monsoon rain.
Kampung United (red) vs Gang Melati FC (teal). Two 90-second halves under
floodlights and warung neon. Pass. Shoot. Don't let the rain stop you.

## Play

Open `game/index.html` from any static server (for example
`python3 -m http.server` from this folder) and play in desktop Chrome.
No network request, no build step.

- WASD or arrows: move
- Space: pass to a teammate (or click a teammate to pass to them)
- Hold X, release: charged lofted shot
- Shift: sprint (drains stamina, tired players slow down)
- Z: tackle
- P or Esc: pause
- Space or click: kick off, play again after full time

## The match

Two halves of 90 seconds with a half-time side swap, a live scoreboard
(score, clock, half), goalkeeper dives, post deflections, puddles that slow
the ball, pressing teammates, and a crowd of neighbours behind the fence
who jump and cheer when a goal lands. Full time shows the final score and
the winner, with instant restart.

## Sound

All sound is synthesised in the browser with WebAudio: kick thumps, the
referee whistle, crowd cheers and rain ambience. No audio files.

## Structure

- `game/index.html`: the page, one canvas
- `game/src/config.js`: tuning, palette, teams
- `game/src/random.js`: seeded RNG
- `game/src/input.js`: keyboard and mouse
- `game/src/audio.js`: synthesised WebAudio sounds
- `game/src/world.js`: match state, stepping, AI, halves, scoring, stamina
- `game/src/render.js`: canvas world, pitch, rain, crowd
- `game/src/screens.js`: HUD, banners, title, half-time, full-time, pause
- `game/src/shots.js`: staged screenshot scenes and the autopilot driver
- `game/src/main.js`: boot and fixed-step loop
- `main.ts`: hand-in program, copies `game/` and `screenshots/` and writes
  `dossier.json` with `buildDossier`

Made for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
Original game, art, sounds and names. Licensed MIT.
