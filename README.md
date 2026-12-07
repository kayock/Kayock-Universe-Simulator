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
