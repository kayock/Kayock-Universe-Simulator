'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { evaluate, KM_PER_SOLAR_MASS } = require('./stellar-horizon');

test('Schwarzschild radius is approximately 2.95325 km per solar mass', () => {
    assert.ok(Math.abs(KM_PER_SOLAR_MASS - 2.95325) < 0.00001);
    const result = evaluate({ mass: 10, radius: 10 });
    assert.ok(Math.abs(result.horizonRadiusKm - 29.5325) < 0.0001);
    assert.equal(result.outcome, 'horizon');
});

test('exact threshold and tiny differences use unrounded radii', () => {
    const boundary = 10 * KM_PER_SOLAR_MASS;
    assert.equal(evaluate({ mass: 10, radius: boundary }).outcome, 'horizon');
    assert.match(evaluate({ mass: 10, radius: boundary }).detail, /exactly/);
    assert.equal(evaluate({ mass: 10, radius: boundary * (1 - 1e-12) }).outcome, 'horizon');
    assert.equal(evaluate({ mass: 10, radius: boundary * (1 + 1e-12) }).outcome, 'outside');
});

test('a red dwarf at stellar radius is far outside its horizon threshold', () => {
    const result = evaluate({ mass: 0.2, radius: 150000 });
    assert.equal(result.outcome, 'outside');
    assert.ok(result.compactness < 0.00001);
    assert.match(result.detail, /not a simulation/);
});

test('at fixed size an increased mass moves the horizon radius outward', () => {
    assert.equal(evaluate({ mass: 1, radius: 20 }).outcome, 'outside');
    assert.equal(evaluate({ mass: 10, radius: 20 }).outcome, 'horizon');
});

test('numeric form values work, invalid and unrepresentable values fail cleanly', () => {
    assert.equal(evaluate({ mass: '10', radius: ' 10 ' }).outcome, 'horizon');
    for (const value of [undefined, null, '', '   ', NaN, Infinity, -1, 0, 'bogus', true, []]) {
        assert.throws(() => evaluate({ mass: value, radius: 10 }), RangeError);
        assert.throws(() => evaluate({ mass: 10, radius: value }), RangeError);
    }
    assert.throws(() => evaluate({ mass: 1e308, radius: 1 }), RangeError);
    assert.throws(() => evaluate({ mass: 1, radius: 1e-320 }), RangeError);
});

test('classic browser script exposes StellarHorizon without a module loader', () => {
    const browser = {};
    vm.runInNewContext(fs.readFileSync(require.resolve('./stellar-horizon'), 'utf8'), browser);
    const result = browser.StellarHorizon.evaluate({ mass: 4e6, radius: 1e7 });
    assert.equal(result.outcome, 'horizon');
    assert.ok(result.horizonRadiusKm > 1e7);
    assert.equal(result.metrics.length, 4);
});
