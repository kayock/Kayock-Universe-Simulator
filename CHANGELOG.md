# Changelog

## v1.0.0

First published laboratory release.

- Browser page for playing, pausing, resetting, and fitting a two-dimensional N-body scene.
- Newtonian gravity with Plummer softening, a leapfrog step, mechanical energy, momentum, and optional inelastic mergers.
- Presets for a simplified solar system (Sun through Neptune), an equal-mass binary, and the Earth-Moon pair.
- Add, edit, save, and load bodies as JSON.
- Regression tests in `test_physics.js`.

Local re-run of `node --test test_physics.js` on this tree: 31 passed, 0 failed. The Station qualification record from 2026-12-06T19:37:22Z reported the same counts and an exit code of 0.

The screenshots were captured from this release in a browser, using the binary-star preset. They were not part of the Station file set.
