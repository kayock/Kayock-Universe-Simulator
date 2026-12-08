(function (root, factory) {
    'use strict';
    const horizon = factory();
    if (typeof module === 'object' && module.exports) module.exports = horizon;
    else root.StellarHorizon = horizon;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    // IAU 2015 Resolution B3, nominal solar mass parameter (GM, m³/s²).
    // c in m/s is exact by definition. Divide by 1000 to display in km.
    const SOLAR_GM = 1.3271244e20;
    const C = 299792458;
    const KM_PER_SOLAR_MASS = 2 * SOLAR_GM / (C * C) / 1000;

    function positive(value, label) {
        const numeric = typeof value === 'string' && value.trim() ? Number(value) : value;
        if (!Number.isFinite(numeric) || numeric <= 0) {
            throw new RangeError(label + ' must be a finite number greater than zero.');
        }
        return numeric;
    }

    function display(value) {
        if (value === 0) return '0';
        return value >= 1e6 || value < 0.001
            ? value.toExponential(4)
            : value.toLocaleString('en-US', { maximumSignificantDigits: 6 });
    }

    function evaluate({ mass, radius } = {}) {
        const massSolar = positive(mass, 'Mass');
        const radiusKm = positive(radius, 'Radius');
        const horizonRadiusKm = massSolar * KM_PER_SOLAR_MASS;
        const compactness = horizonRadiusKm / radiusKm;
        if (!Number.isFinite(horizonRadiusKm) || !Number.isFinite(compactness) || compactness <= 0) {
            throw new RangeError('Mass and radius are too far apart to display reliably.');
        }

        // Compare unrounded radii; rounding is for display only.
        const horizon = radiusKm <= horizonRadiusKm;
        const atBoundary = radiusKm === horizonRadiusKm;
        const relation = atBoundary
            ? 'The surface is exactly at the Schwarzschild radius.'
            : horizon
                ? 'The surface is inside the Schwarzschild radius.'
                : 'The surface is outside the Schwarzschild radius; adding mass alone is not enough if the object stays too large.';
        return {
            headline: horizon ? 'Horizon threshold reached' : 'No horizon in this model',
            detail: relation + ' This is an idealized, spherical, nonrotating compression check, not a simulation of how a real star collapses.',
            metrics: [
                ['Mass', display(massSolar) + ' M☉'],
                ['Object radius', display(radiusKm) + ' km'],
                ['Schwarzschild radius', display(horizonRadiusKm) + ' km'],
                ['Compactness (Rs / R)', display(compactness)]
            ],
            color: horizon ? '#b58cff' : '#70caff',
            outcome: horizon ? 'horizon' : 'outside',
            horizonRadiusKm,
            radiusKm,
            massSolar,
            compactness
        };
    }

    return { evaluate, KM_PER_SOLAR_MASS };
});
