'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { evaluate } = require('./stellar-encounter');

const solarPass = { mass: 1e6, bodyMass: 1, bodyRadius: 695700 };

test('the tidal radius scales with body size and cube root of the mass ratio', () => {
    const result = evaluate({ ...solarPass, distance: 3e7 });
    assert.ok(Math.abs(result.tidalRadiusKm - 69_570_000) < 1e-6);
    assert.ok(Math.abs(result.horizonRadiusKm - 2_953_250) < 10);
    const next = evaluate({ ...solarPass, mass: solarPass.mass * 8, distance: 3e7 });
    assert.equal(next.tidalRadiusKm, 2 * result.tidalRadiusKm);
});

test('same star and hole contrast weak flyby and strong outside-horizon tides', () => {
    const flyby = evaluate({ ...solarPass, distance: 2e8 });
    assert.equal(flyby.outcome, 'flyby');
    assert.match(flyby.detail, /does not decide whether the body escapes/);
    const strong = evaluate({ ...solarPass, distance: 3e7 });
    assert.equal(strong.outcome, 'tidal');
    assert.ok(strong.closestApproachKm > strong.horizonRadiusKm);
    assert.match(strong.detail, /total breakup or bright flare is not guaranteed/);
});

test('a compact object can reach the horizon without outside tidal disruption being resolved', () => {
    const condition = { mass: 1e5, bodyMass: 1.4, bodyRadius: 12, distance: 290_000 };
    const result = evaluate(condition);
    assert.equal(result.outcome, 'plunge');
    assert.ok(result.horizonRadiusKm > result.tidalRadiusKm);
    assert.equal(evaluate({ ...condition, distance: result.horizonRadiusKm }).outcome, 'plunge');
});

test('near-horizon, near-tidal and comparable-mass regimes are flagged uncertain', () => {
    const close = evaluate({ ...solarPass, distance: 6e6 });
    assert.equal(close.outcome, 'uncertain');
    assert.match(close.detail, /direct capture can occur even outside/i);
    const tidal = evaluate({ ...solarPass, distance: 69_570_000 });
    assert.equal(tidal.outcome, 'uncertain');
    assert.match(tidal.detail, /not an exact disruption threshold/);
    const comparable = evaluate({ mass: 10, bodyMass: 3, bodyRadius: 50, distance: 20 });
    assert.equal(comparable.outcome, 'uncertain');
    assert.match(comparable.detail, /not small compared/);
});

test('invalid form values and overflow fail with a validation message', () => {
    const valid = { ...solarPass, distance: 3e7 };
    for (const key of Object.keys(valid)) {
        for (const value of [undefined, '', ' ', NaN, Infinity, 0, -1, true]) {
            assert.throws(() => evaluate({ ...valid, [key]: value }), RangeError);
        }
    }
    assert.equal(evaluate({ ...valid, mass: '1000000' }).outcome, 'tidal');
    assert.throws(() => evaluate({ ...valid, bodyRadius: 1e308 }), RangeError);
});

test('classic scripts make the encounter model available in a browser', () => {
    const browser = vm.createContext({});
    for (const path of ['./stellar-horizon', './stellar-encounter']) {
        vm.runInContext(fs.readFileSync(require.resolve(path), 'utf8'), browser);
    }
    assert.equal(browser.StellarEncounter.evaluate({ ...solarPass, distance: 3e7 }).outcome, 'tidal');
});
