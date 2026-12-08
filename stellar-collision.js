/* Stellar Lab — simplified collision scenarios, not hydrodynamics. */
(function (root, factory) {
    'use strict';
    const model = factory();
    if (typeof module === 'object' && module.exports) module.exports = model;
    else root.StellarCollision = model;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const G = 6.67430e-11;
    const SOLAR_MASS = 1.98847e30;
    const SOLAR_RADIUS_KM = 695700;

    const body = (name, mass, radius, color) => Object.freeze({ name, mass, radius, color });
    // Rounded representative masses and mean/photospheric radii, not class limits.
    const bodies = Object.freeze({
        saturn: body('Saturn', 0.0002858, 58232, '#eacd92'),
        jupiter: body('Jupiter', 0.0009546, 69911, '#dc9e7f'),
        brown: body('Brown dwarf', 0.05, 69570, '#a983b4'),
        red: body('Red dwarf', 0.15, 120000, '#f07664'),
        sun: body('Sun-like star', 1, SOLAR_RADIUS_KM, '#ffe193'),
        giant: body('Red giant', 1.5, 12 * SOLAR_RADIUS_KM, '#fbab63'),
        supergiant: body('Red supergiant', 15, 750 * SOLAR_RADIUS_KM, '#ef7b5e')
    });

    function bounded(value, min, max, name) {
        if (!Number.isFinite(value) || value < min || value > max) {
            throw new RangeError(name + ' must be between ' + min + ' and ' + max + '.');
        }
        return value;
    }

    function radiusFor(mass, radius, id) {
        bounded(mass, 0.0001, 150, 'Mass of body ' + id + ' (solar masses)');
        if (radius !== undefined) {
            return bounded(radius, 10000, 1e10, 'Radius of body ' + id + ' (km)');
        }
        if (mass < 0.075 || mass > 0.6) {
            throw new RangeError('Enter a radius for body ' + id + ' outside the red-dwarf range.');
        }
        // Backward-compatible rough low-mass main-sequence proxy: R/R☉ ≈ M/M☉.
        return mass * SOLAR_RADIUS_KM;
    }

    function evaluate({ massA, massB, radiusA, radiusB, speed, offset }) {
        const rA = radiusFor(massA, radiusA, 'A');
        const rB = radiusFor(massB, radiusB, 'B');
        bounded(speed, 0, 10000, 'Relative speed at contact (km/s)');
        bounded(offset, 0, 1, 'Offset');

        const massSum = massA + massB;
        const separation = (rA + rB) * 1000;
        const totalMass = massSum * SOLAR_MASS;
        const reducedMass = (massA * massB / massSum) * SOLAR_MASS;
        const massRatio = Math.max(massA, massB) / Math.min(massA, massB);
        const radiusRatio = Math.max(rA, rB) / Math.min(rA, rB);
        const escapeSpeed = Math.sqrt(2 * G * totalMass / separation) / 1000;
        const impactEnergy = 0.5 * reducedMass * (1000 * speed) ** 2;
        const energyRatio = (speed / escapeSpeed) ** 2;

        // Offset is a geometric contact parameter, not the impact parameter at infinity.
        // For undeflected straight-line geometry, 1 − offset² is the fraction of
        // relative kinetic energy in the normal component at contact.
        const normalEnergyRatio = energyRatio * (1 - offset ** 2);
        let headline, detail, color, outcome;

        if (offset >= 0.88) {
            outcome = 'graze';
            headline = 'Grazing contact';
            detail = 'Only the outer layers meet in this sketch. They can exchange or lose gas. Bound stars may come around for another encounter, so this is not a prediction that they escape.';
            color = '#f8bd68';
        } else if (radiusRatio >= 12 && offset < 0.72 && energyRatio <= 1.25) {
            outcome = 'merge';
            headline = 'Engulfment is possible';
            detail = 'The smaller body could plunge into the larger body’s outer layers and deposit energy as it slows. This is an envelope encounter, not a clean merger of two intact spheres. The sketch cannot follow the fate of either core.';
            color = '#ffc676';
        } else if (normalEnergyRatio >= 3) {
            outcome = 'disrupt';
            headline = 'Strong stripping or disruption';
            detail = 'A fast, deep impact can shock and scatter gas rather than leave a single quiet star. The model does not predict how much material survives.';
            color = '#ff786a';
        } else if (energyRatio <= 1.25 && offset < 0.72) {
            outcome = 'merge';
            headline = 'Merger is plausible';
            detail = 'If the stars lose enough orbital energy to shocks and ejected gas, they can settle into one star. An off-center merger can spin quickly. The total mass shown is an upper bound for the remnant.';
            color = '#ffc676';
        } else {
            outcome = 'graze';
            headline = 'Glancing pass or partial stripping';
            detail = 'A shallow or fast encounter can strip gas without making a prompt merger. The pair could still return if enough energy was lost. This sketch does not track repeat passages.';
            color = '#f8bd68';
        }

        if (massRatio >= 20) {
            detail += ' The larger mass dominates the motion, but the structure of both bodies matters for damage.';
        }
        if (radiusRatio >= 12 && headline !== 'Engulfment is possible') {
            detail += ' Contact is with the larger body’s outer layers; this does not model how far the smaller body penetrates.';
        }
        const compactCaveat = radiusA === undefined && radiusB === undefined
            ? ' Two ordinary red dwarfs do not make a black hole just by colliding.'
            : ' This model does not predict the formation of a black hole or other compact remnant.';

        return {
            headline,
            detail: detail + compactCaveat + ' Outcomes here are illustrative, not calibrated boundaries.',
            metrics: [
                ['Combined mass', (massSum < 0.01 ? massSum.toPrecision(4) : massSum.toFixed(3)) + ' M☉'],
                ['Contact escape speed (estimate)', Math.round(escapeSpeed) + ' km/s'],
                ['Relative kinetic energy at contact', impactEnergy.toExponential(2) + ' J'],
                ['Kinetic / contact gravity energy', energyRatio.toFixed(2) + '×'],
                ['Center distance at contact', Math.round(separation / 1000).toLocaleString('en-US') + ' km'],
                ['Heavy-to-light mass ratio', massRatio.toLocaleString('en-US', { maximumSignificantDigits: 3 }) + ' : 1'],
                ['Large-to-small radius ratio', radiusRatio.toLocaleString('en-US', { maximumSignificantDigits: 3 }) + ' : 1']
            ],
            color,
            outcome
        };
    }

    return Object.freeze({ evaluate, bodies });
});
