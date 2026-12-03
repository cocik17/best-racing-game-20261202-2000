# ARUNIKA GP

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/cocik17/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/cocik17/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Referral: [ydyxtegc](https://make.fun/r/ydyxtegc)

A top-down circuit racer for the [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000) bounty on make.fun. Race three laps of the sunset coastal circuit "Sirkuit Arunika" against five AI rivals — brake early for the "Tikungan Senja" hairpin, drift the S-curves, and beat the field to the checkered line.

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

| Control | Action |
| --- | --- |
| Arrows / WASD | Steer, throttle, brake |
| Space | Handbrake drift |
| Mouse | Pick a car on the menu |
| R | Restart the race |
| P | Pause |
| M | Mute |

## The cars

- **Kancil** — quick off the line, lower top speed.
- **Garuda** — balanced all-rounder.
- **Komodo** — highest top speed, loosest grip.

Rivals race the same track with light rubber-banding, so the pack stays close for the whole race. Going off the asphalt onto gravel or grass slows you down; contact with a rival sparks and shakes the camera.

## Sound

All sound is synthesised live with WebAudio — engine hum, tyre skid, countdown beeps, checkpoint chime and a finish fanfare. No audio files.

## Structure

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning constants and the seeded RNG
- `game/src/track.js` — the circuit definition, lap and position checks
- `game/src/physics.js` — the player car, drift and off-track behaviour
- `game/src/rivals.js` — AI rivals and rubber-banding
- `game/src/audio.js` — procedural WebAudio sound
- `game/src/input.js` — keyboard and mouse input
- `game/src/render.js` — drawing the track, cars, HUD and minimap
- `game/src/shots.js` — deterministic screenshot scenes and the autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — a small static server for local play
- `shots.json` — the four screenshot scenes

## License

MIT — see [LICENSE](LICENSE).
