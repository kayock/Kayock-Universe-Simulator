# Physics model

Kayock Universe Simulator v1.0.0 is a two-dimensional Newtonian N-body laboratory. Positions are meters, masses are kilograms, time is seconds, and velocities are meters per second. The engine is `physics.js`. The page in `app.js` chooses the timestep and draws the result. It does not integrate the equations itself.

This is an educational model. Orbits are constructed as circles in a plane. It does not include relativity, tides, atmospheres, radiation, or the real three-dimensional ephemeris of the solar system.

## Gravity

The gravitational constant is the CODATA 2018 value stored in the engine:

```text
G = 6.67430e-11  m^3 kg^-1 s^-2
```

Acceleration of body `i` from every other body `j` uses Plummer softening so a close approach stays finite:

```text
softened distance  ε_ij = sqrt(r_ij^2 + ε^2)
acceleration       a_i  = Σ_j  G m_j (r_j - r_i) / ε_ij^3
```

`ε` defaults to `1e6` meters (1,000 km). The page passes that same value on every step. The potential uses the same softened distance, so the energy reported on the page is the energy of this softened model:

```text
kinetic    K = Σ_i  (1/2) m_i v_i^2
potential  U = - Σ_{i<j}  G m_i m_j / ε_ij
total      E = K + U
```

Momentum is the ordinary sum `Σ m v`, reported as separate x and y components. With softening and no collisions, the pairwise forces are symmetric, so a step does not create linear momentum.

## Time integration

Each call to `UniversePhysics.step` is one velocity-Verlet (leapfrog) step:

1. Half-kick the velocity with the acceleration at the current position: `v ← v + a dt/2`.
2. Drift the position with that half-step velocity: `r ← r + v dt`.
3. Recompute the acceleration.
4. Half-kick again: `v ← v + a_new dt/2`.

The input array is not modified. The step returns new body objects. `dt` must be a positive finite number.

The page does not advance by one animation frame of wall-clock time. Before the time-scale control is applied, the base step is 1,000 seconds for the solar and binary presets and 10 seconds for Earth-Moon (`BASE_DT / 100`). The **Time** control multiplies that interval by a number from 0.01 to 100. The interval is then split into at most 20 equal substeps, and each substep is one leapfrog step. Simulated time on the status line increases by the full interval, not by wall-clock time.

## Collisions

Collision handling is optional. In the engine it defaults to on when the caller omits the option. The page always passes the checkbox, and that checkbox starts unchecked, so a new visit does not merge bodies until **Collisions** is turned on.

Two bodies collide when the distance between their centers is less than the sum of their radii. The later body is merged into the earlier one:

- Mass is added.
- Position and velocity are the mass-weighted averages, which keeps the momentum of the pair.
- Radius follows volume conservation for spheres, `r_new^3 = r_1^3 + r_2^3`, even though the motion itself is two-dimensional.
- The surviving body keeps the earlier body's name, id, and color.

A merger removes kinetic energy. That loss appears as energy drift. Overlapping pairs that share a body already merged in the same step are left for a later step.

## Limits

`validateBodies` rejects a scene that is not a non-empty array of at most 64 bodies. Each body needs a unique id, a name, a color, a positive finite mass and radius, and finite position and velocity. The stored bounds are:

| Quantity | Bound |
| --- | --- |
| Bodies | 1 to 64 |
| Mass | greater than 0 and at most `1e35` kg |
| Radius | greater than 0 and at most `1e12` m |
| Position | absolute value at most `1e18` m |
| Velocity | absolute value at most `1e6` m/s |
| Softening | finite and at least 0 |

## Presets

`UniversePhysics.preset` returns validated bodies.

**Solar System.** The Sun and Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, and Neptune. Each planet starts on the positive x-axis at its semi-major axis, expressed with `1 AU = 1.495978707e11` m, and receives the circular speed `sqrt(G M_sun / r)` in the positive y direction. Planet positions and velocities are then shifted by the center-of-mass offset of that planet system. The Sun is placed at the origin and given the opposite center-of-mass velocity. Masses and radii are the values written in `physics.js`. The planets do not interact with one another in the construction of the initial circular speeds; they do interact once the simulation runs.

**Binary star.** Two stars of `1e30` kg, each with radius `5e8` m, separated by `1e11` m. They sit on opposite sides of the origin. The orbital speed of each star is `sqrt(G m / (2 d))`, which is the equal-mass circular-orbit speed for separation `d`. The total momentum is zero.

**Earth-Moon.** Earth mass `5.972e24` kg, Moon mass `7.342e22` kg, separation `3.844e8` m. The relative circular speed is `sqrt(G (M+m) / d)`. Positions and velocities are split about the barycenter in proportion to the other body's mass, so the total momentum starts at zero.

## What the tests check

`test_physics.js` checks force symmetry, momentum, bounded circular motion, energy drift, collision mass and momentum, input rejection, finite preset values, the shared softening used by `energy` and `step`, and the binary and Earth-Moon speed formulas. A passing run supports this model. It does not certify the picture against an astronomical almanac.


## Browser time and diagnostics

The interface requests up to 60 nominal steps per active playback second at 1×.
A step is limited to 1,000 simulated seconds for Solar System and Binary Star,
or 120 seconds for Earth-Moon. The controller clamps the physics frame interval
to 0.1 seconds and allows at most 20 substeps per frame. The simulated-time
display sums the steps actually committed, so the effective rate can fall at
higher settings or lower frame rates. Active playback time uses elapsed frame
time in seconds and stops on pause. Hidden-tab gaps are excluded.

Energy uses the same softening as the integrator. Drift is measured relative to
the latest preset, import, or body edit. An inelastic collision can change
mechanical energy. JSON export stores body state; importing starts fresh clocks.
