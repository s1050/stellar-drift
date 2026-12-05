# Stellar Drift — A Space Exploration Game

An original single-file HTML5 space exploration game. Open `index.html`
in a desktop browser and play — no build step, no server, no network
requests, no external assets. All art is drawn on canvas, all sound is
synthesized with WebAudio.

## The mission

You pilot the survey ship **SS Wayfarer** in the Kepler-442 system.
Six uncharted worlds orbit a dying star, and Kepler Station needs their
survey data — plus raw minerals to keep the lights on.

**Win:** survey all 6 planets **and** deliver 60 minerals to the
station, then dock at Kepler Station.

**Lose:** your hull reaches 0% (asteroid impacts, flying into the star),
or you run out of fuel and drift helplessly far from the station.

## Controls

| Key | Action |
| --- | ------ |
| W / ↑ | Thrust (burns fuel) |
| A / D / ← / → | Steer |
| S / ↓ | Brake |
| Hold E | Mine asteroids / survey planets (fly close first) |
| Mouse click | Plot a waypoint course line |
| P | Pause / resume |
| M | Mute / unmute |
| R | Restart |

## Playing tips

- **Mine the gold ◆ asteroids**: fly within range, hold **E**. Each rock
  holds 4–12 minerals. Sell them at the station (5 credits each).
- **Survey planets**: fly close to a planet and hold **E** until the scan
  bar fills. Each survey pays +25 credits and +50 score.
- **Dock at Kepler Station** (green marker): fly slowly into the dock
  ring to sell minerals, refuel (20 cr) and repair (15 cr).
- **Fuel is life**: thrusting burns fuel. If you run dry far from the
  station, you drift — and the void keeps you.
- **Mind the star**: flying too close burns your hull. Planets pull
  gently with gravity; use it, don't fight it.
- The star map (bottom right) shows planets (green = surveyed),
  mineable asteroids (red dots), the station and your ship.

## Scoring

Credits + 2 per mineral delivered + 50 per planet surveyed + a time
bonus for finishing fast.

## Tech notes

- One self-contained `index.html` (~26 KB of JavaScript): canvas 2D
  rendering, parallax starfield, Newtonian-ish flight with drag and
  gravity, particles, minimap, synthesized sound effects.
- No dependencies, no network calls, no tracking.
- Automated headless smoke test (`/tmp/harness.js` — not part of the
  game) drives the full loop: launch, thrust, steer, mine, survey,
  dock, sell, refuel, repair, win and lose paths — all 15 checks pass.

## License

MIT — see `LICENSE`.
