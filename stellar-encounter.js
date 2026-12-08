(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./stellar-horizon'));
    else root.StellarEncounter = factory(root.StellarHorizon);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (horizonModel) {
    'use strict';

    // The Newtonian proxy balances the external tidal acceleration across the
    // body against its surface gravity (ignoring factors of order unity).
    // MacLeod et al. (2012), https://doi.org/10.1088/0004-637x/757/2/134
    // For relativistic direct capture see Kesden (2012), https://arxiv.org/abs/1109.6329 .
    // Borderline zones below are teaching margins, NOT orbital/capture limits.
    const MASS_RATIO_MARGIN = 10;
    const STRONG_FIELD_MARGIN = 5;
    const TIDAL_LOWER_MARGIN = 0.8;
    const TIDAL_UPPER_MARGIN = 1.25;

    function readPositive(value, label) {
        const number = typeof value === 'string' && value.trim() ? Number(value) : value;
        if (!Number.isFinite(number) || number <= 0) {
            throw new RangeError(label + ' must be a finite number greater than zero.');
        }
        return number;
    }

    function format(number) {
        return number >= 1e6 || number < 0.001
            ? number.toExponential(4)
            : number.toLocaleString('en-US', { maximumSignificantDigits: 6 });
    }

    function evaluate({ mass, bodyMass, bodyRadius, distance } = {}) {
        const massSolar = readPositive(mass, 'Black hole mass');
        const bodyMassSolar = readPositive(bodyMass, 'Encountering body mass');
        const bodyRadiusKm = readPositive(bodyRadius, 'Encountering body radius');
        const closestApproachKm = readPositive(distance, 'Closest approach');
        const horizonRadiusKm = horizonModel.KM_PER_SOLAR_MASS * massSolar;
        const massRatio = massSolar / bodyMassSolar;
        const tidalRadiusKm = bodyRadiusKm * Math.cbrt(massRatio);
        const horizonMultiple = closestApproachKm / horizonRadiusKm;
        const tidalMultiple = closestApproachKm / tidalRadiusKm;
        if (![horizonRadiusKm, massRatio, tidalRadiusKm, horizonMultiple, tidalMultiple]
            .every(number => Number.isFinite(number) && number > 0)) {
            throw new RangeError('These values are too far apart to compare reliably.');
        }

        let outcome, headline, detail, color;
        if (massRatio < MASS_RATIO_MARGIN) {
            outcome = 'uncertain';
            headline = 'Masses too similar for this model';
            detail = 'The body is not small compared with the black hole, so the single-hole comparison cannot predict the outcome.';
            color = '#ffd685';
        } else if (closestApproachKm <= horizonRadiusKm) {
            outcome = 'plunge';
            headline = 'Center reaches the event horizon';
            detail = 'At the requested separation, the center of the body reaches or lies inside the event horizon. This does not determine whether the body breaks up before crossing.';
            color = '#b58cff';
        } else if (horizonMultiple <= STRONG_FIELD_MARGIN
            || closestApproachKm - bodyRadiusKm <= horizonRadiusKm) {
            outcome = 'uncertain';
            headline = 'Too close for a Newtonian verdict';
            detail = 'Relativity and the path toward the black hole matter here. Direct capture can occur even outside the horizon.';
            color = '#ffd685';
        } else if (tidalMultiple < TIDAL_LOWER_MARGIN) {
            outcome = 'tidal';
            headline = 'Strong tides outside the horizon';
            detail = 'This pass is well inside the estimated tidal radius, where the black hole can stretch or strip the body. A total breakup or bright flare is not guaranteed.';
            color = '#ff9a78';
        } else if (tidalMultiple > TIDAL_UPPER_MARGIN) {
            outcome = 'flyby';
            headline = 'Beyond the estimated tidal radius';
            detail = 'Tides look weaker at this distance. A flyby is plausible if the trajectory allows it, but this model does not decide whether the body escapes.';
            color = '#70caff';
        } else {
            outcome = 'uncertain';
            headline = 'Near the estimated tidal radius';
            detail = 'The body is near a rough tidal scale, not an exact disruption threshold. Its structure and path can change the outcome.';
            color = '#ffd685';
        }
        detail += ' This compares a hypothetical center-to-center distance to two scales for a nonspinning hole; it does not compute an orbit.';

        return {
            outcome, headline, detail, color,
            metrics: [
                ['Closest approach', format(closestApproachKm) + ' km'],
                ['Event horizon', format(horizonRadiusKm) + ' km'],
                ['Estimated tidal radius', format(tidalRadiusKm) + ' km'],
                ['Approach / tidal radius', format(tidalMultiple) + '×']
            ],
            horizonRadiusKm, tidalRadiusKm, closestApproachKm,
            bodyRadiusKm, massSolar, bodyMassSolar, horizonMultiple, tidalMultiple
        };
    }

    return { evaluate };
});
