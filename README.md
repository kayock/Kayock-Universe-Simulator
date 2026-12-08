# Kayock Universe Simulator

Interactive browser-based Newtonian gravity and N-body simulation laboratory.

**Current release: v1.1.0**

Project owner: Eric Z Fox (Kayock).

The simulation runs entirely in the browser. It is a two-dimensional teaching model in SI units, not a planetarium and not an ephemeris. The physical model is described in [PHYSICS.md](PHYSICS.md).

## Installation

Clone or download this repository and open `index.html` in a current browser. Nothing is installed and nothing is loaded from the network.

```bash
git clone https://github.com/kayock/Kayock-Universe-Simulator.git
```

These files stay in the same folder:

- `index.html` — page
- `styles.css` — layout
- `app.js` — view, controls, and animation loop
- `physics.js` — gravity, energy, momentum, collisions, and presets
- `test_physics.js` and `test-fixes.js` — physics and interface regression tests

## Usage

1. Open `index.html`. The Solar System preset is loaded and fitted to the canvas.
2. Press **Play** to advance time, **Reset** to restore the current preset, and **Fit** to frame the bodies.
3. Change **Time** to scale the timestep. The allowed range is 0.01 to 100.
4. Turn **Collisions** on to merge bodies whose surfaces overlap. It starts off.
5. Choose **Solar System**, **Binary Star**, or **Earth-Moon**.
6. Drag to pan, scroll to zoom around the cursor, or use the zoom buttons on a touch screen. Select a body to track, edit, or remove it. Use **Trails** to toggle orbit paths.
7. **Add** creates a body at the origin with zero velocity. **Save JSON** downloads the current bodies. **Load JSON** reads a file of the same shape.

The status line shows committed simulation seconds, active playback seconds, energy, energy drift, and momentum. A frame budget can reduce effective acceleration at high settings.

## Stellar Lab: Light & Sound preview

Open **Stellar Lab** in the simulator header. It runs offline and does not alter the N-body system or its saved JSON.

- **Planet and star collisions:** pair Saturn, Jupiter, a brown dwarf, red dwarf, Sun-like star, red giant, or red supergiant. Pick real or representative sizes, or enter custom masses and radii. Vary contact speed and offset. Results are illustrative; they do not solve the fluid dynamics.
- **Feed a red dwarf:** set hydrogen supplied and how much is retained. Results approximate the settled star, not the rate or timeline of accretion.
- **Black hole creator:** compare the compressed size of a spherical, nonrotating mass with its Schwarzschild radius. The Jupiter pair compares actual size against an idealized compression experiment, not a natural formation process.
- **Black hole flyby & tides:** compare closest approach with a tidal-radius estimate and the horizon. The model flags ambiguous regimes; it does not integrate a trajectory or predict the debris or flare.
- **Black hole binary:** compare initial masses and the chirp mass. Hear a synthetic, mass-dependent chirp. The sound and rings are teaching illustrations, not detector recordings.
- **Gravitational lensing flyby:** move a point-mass lens across the same background in a side-by-side view. Try aligning it with the extended background source to form an Einstein ring. Positions use normalized screen coordinates, not a rendered image of the horizon.

Run the additional model tests with `node --test test_stellar_*.js`.

## Cinematic View preview

Open **Cinematic View** from the simulator or Stellar Lab to use the GPU renderer.
It works from the extracted folder without an internet connection and requires WebGL2.
The menu offers all eight upstream scenes. More controls, including camera flights, render quality, and sound, are in the renderer’s original settings panel. Use **Stellar Lab** to return to the independent teaching models.

This view integrates the MIT-licensed [algometrix/blackhole-sim](https://github.com/algometrix/blackhole-sim) renderer. See `CINEMATIC-NOTICES.txt` for attribution and `cinematic-source/` for the pinned source and integration patch. The cinematic renderer and the simulator use separate models and state.

## Testing

```bash
node --test test_physics.js test-fixes.js
```

Node.js is enough. No packages are installed.

The suites cover 31 physics checks and six interface behaviors. See [CHANGELOG.md](CHANGELOG.md) for release history.

## Credits

Eric Z Fox (Kayock) is the project owner.

Development was collaborative. Contributions came from Samwise, Autonomous Loop Studio, the participating AI agents, Codex, and Cursor. Autonomous Loop Studio is Bryce's project.

## License

Distributed under the [MIT License](LICENSE).

## Screenshots

Desktop:

![Kayock Universe Simulator on a desktop browser](screenshots/desktop.png)

A narrow mobile layout:

![Kayock Universe Simulator on a narrow screen](screenshots/mobile.png)
