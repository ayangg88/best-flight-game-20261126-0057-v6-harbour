# Harbour Seaplane Rescue

![make.fun badge](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![reward badge](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v6-harbour/reward.svg)

A seaplane over a working harbour at blue-hour dusk — container cranes, cargo ships,
a lighthouse sweeping its beam, bobbing buoys, city lights across the water.
Fly three visibly different missions from one airframe:

1. **Rescue Pickup** — land on the water beside 3 life-rafts and slow-taxi to each.
   Gentle touchdown only: a hard splash wrecks the floats.
2. **Lighthouse Run** — fly 8 glowing rings around the lighthouse and harbour mouth,
   staying under 150 m.
3. **Cargo Hop** — land at 2 floating docks before the fuel runs out, in a crosswind
   over the water. Docking refuels the plane.

Fuel burn and refuelling, wind gusts, stall sink, water-landing and crash detection,
a pause menu, best-time saving, procedural WebAudio engine and wave sounds, a glass
HUD (ALT / SPD / HDG, fuel, throttle, timer, score) and lit cockpit dials. Chase and
cockpit cameras (C).

## Controls

| Key | Action |
| --- | --- |
| W / S | throttle up / down |
| A / D or ← / → | bank & turn (mouse steers too) |
| ↑ / ↓ | pitch |
| Space | brake / flare |
| 1 / 2 / 3 | choose mission |
| C | chase / cockpit camera |
| P / Esc | pause · R restart · M sound |

## Play

Open `game/index.html` from any static server (e.g. `node serve.ts`, then
http://localhost:8080). No build step, no network requests, works offline in
desktop Chrome. All art and sound are generated in code.

## Structure

- `game/src/config.js` — constants, mission definitions, seeded RNG
- `game/src/world.js` — the harbour: city, cranes, ships, piers, buoys, rafts, docks, rings
- `game/src/physics.js` — flight model: throttle, lift, stall, wind, water landings
- `game/src/missions.js` — mission rules, scoring, best times
- `game/src/render.js` — pseudo-3D harbour renderer and the seaplane
- `game/src/hud.js` — glass HUD, lit dials, compass, menus
- `game/src/audio.js` — procedural WebAudio engine, waves, wind, chimes
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — screenshot staging (`?shot=cover|dials|cargo|rescue`)
- `game/src/main.js` — game loop and state machine

Referral code: `ye9vf8mj`

## License

MIT — see [LICENSE](LICENSE).
