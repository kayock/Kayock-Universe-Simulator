# Changelog

## Stellar Lab: Light & Sound (offline preview)

- Added a side-by-side point-mass lensing flyby with draggable lens, keyboard controls, and an alignment preset.
- Added optional merger chirp playback from the binary experiment. The sound is generated, not detector audio.
- Preserved the five existing experiments and the original N-body sandbox.


## v1.1.0

- Added distinct active playback and simulated-time readouts. Simulated time advances only after a successful batch of physics steps.
- Preserved bounded stepping and enabled independent orbital trails, readable body markers, body tracking and editing, and touch panning.
- Preserved cursor-centered zoom, validated JSON import, and transactional edits.
- Added six UI regression tests alongside the existing 31 physics checks.
- Added the MIT License.

## v1.0.0

First published laboratory release.

- Browser page for playing, pausing, resetting, and fitting a two-dimensional N-body scene.
- Newtonian gravity with Plummer softening, a leapfrog step, mechanical energy, momentum, and optional inelastic mergers.
- Presets for a simplified solar system (Sun through Neptune), an equal-mass binary, and the Earth-Moon pair.
- Add, edit, save, and load bodies as JSON.
- Regression tests in `test_physics.js`.

Local re-run of `node --test test_physics.js` on this tree: 31 passed, 0 failed. The Station qualification record from 2026-12-06T19:37:22Z reported the same counts and an exit code of 0.

The screenshots were captured from this release in a browser, using the binary-star preset. They were not part of the Station file set.
