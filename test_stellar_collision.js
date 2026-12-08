'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { evaluate } = require('./stellar-collision.js');

const baseline = { massA: 0.1, massB: 0.1, speed: 400, offset: 0.15 };
const run = overrides => evaluate({ ...baseline, ...overrides });
const value = (result, key) => result.metrics.find(([label]) => label === key)[1];

test('two slowly colliding red dwarfs can merge without becoming a black hole', () => {
    const result = run();
    assert.equal(result.outcome, 'merge');
    assert.equal(value(result, 'Combined mass'), '0.200 M☉');
    assert.match(result.detail, /do not make a black hole just by colliding/);
    assert.match(result.detail, /illustrative/);
});

test('the contact escape speed and kinetic-to-gravity ratio use relative speed', () => {
    const result = run({ speed: 618 });
    assert.equal(value(result, 'Contact escape speed (estimate)'), '618 km/s');
    assert.equal(value(result, 'Kinetic / contact gravity energy'), '1.00×');
    assert.match(value(result, 'Relative kinetic energy at contact'), /^1\.90e\+40 J$/);
});

test('fast direct hits disrupt but tangent encounters graze at the same speed', () => {
    assert.equal(run({ speed: 1500, offset: 0 }).outcome, 'disrupt');
    assert.equal(run({ speed: 1500, offset: 1 }).outcome, 'graze');
    assert.equal(run({ speed: 800, offset: 0.6 }).outcome, 'graze');
});

test('swapping the two stars leaves mass and collision estimates unchanged', () => {
    assert.deepEqual(run({ massA: 0.08, massB: 0.60 }), run({ massA: 0.60, massB: 0.08 }));
});

test('educational preset extremes are accepted; missing or invalid inputs are not', () => {
    assert.doesNotThrow(() => run({ massA: 0.075, massB: 0.60, speed: 0, offset: 1 }));
    for (const bad of [
        { massA: NaN }, { massA: 0.074 }, { massB: 0.601 }, { massA: '0.1' },
        { speed: Infinity }, { speed: -1 }, { speed: 10001 }, { offset: -0.01 },
        { offset: 1.01 }, { offset: undefined }
    ]) assert.throws(() => run(bad), RangeError);
});

test('the dependency-free classic script exposes the browser API', () => {
    const sandbox = {};
    vm.runInNewContext(fs.readFileSync(require.resolve('./stellar-collision.js'), 'utf8'), sandbox);
    assert.equal(sandbox.StellarCollision.evaluate(baseline).outcome, 'merge');
});

const { bodies } = require('./stellar-collision.js');
const collide = (a, b, speed, offset) => evaluate({
    massA: a.mass, radiusA: a.radius, massB: b.mass, radiusB: b.radius, speed, offset
});

test('the roster exposes seven representative bodies with frozen mass, radius and color', () => {
    assert.deepEqual(Object.keys(bodies), ['saturn', 'jupiter', 'brown', 'red', 'sun', 'giant', 'supergiant']);
    for (const b of Object.values(bodies)) {
        assert.ok(Object.isFrozen(b));
        assert.ok(b.mass > 0 && b.radius > 0);
        assert.match(b.color, /^#[a-f0-9]{6}$/);
    }
});

test('Saturn and Jupiter keep subsolar mass precision and use their mean radii', () => {
    const result = collide(bodies.saturn, bodies.jupiter, 120, 0);
    assert.equal(value(result, 'Combined mass'), '0.001240 M☉');
    assert.equal(value(result, 'Center distance at contact'), '128,143 km');
    assert.equal(value(result, 'Contact escape speed (estimate)'), '51 km/s');
    assert.equal(result.outcome, 'disrupt');
    assert.deepEqual(result, collide(bodies.jupiter, bodies.saturn, 120, 0));
});

test('explicit radii change escape speed, not incoming energy at fixed speed and mass', () => {
    const compact = run({ radiusA: 120000, radiusB: 120000 });
    const inflated = run({ radiusA: 12000000, radiusB: 12000000 });
    assert.ok(parseFloat(value(compact, 'Contact escape speed (estimate)')) >
        parseFloat(value(inflated, 'Contact escape speed (estimate)')));
    assert.equal(value(compact, 'Relative kinetic energy at contact'),
        value(inflated, 'Relative kinetic energy at contact'));
});

test('a deep giant encounter describes engulfment as possible, not automatic collapse', () => {
    const result = collide(bodies.red, bodies.supergiant, 60, 0.15);
    assert.match(result.headline, /Engulfment is possible/);
    assert.match(result.detail, /outer layers/);
    assert.match(result.detail, /does not predict the formation of a black hole/);
    assert.match(collide(bodies.red, bodies.supergiant, 60, 0.9).headline, /Grazing/);
});

test('radius must be explicit outside the red-dwarf range, finite and in range', () => {
    assert.throws(() => run({ massA: 1 }), /Enter a radius/);
    assert.throws(() => run({ radiusA: NaN }), /Radius/);
    assert.throws(() => run({ radiusA: null }), /Radius/);
    assert.throws(() => run({ radiusA: 9999 }), /Radius/);
    assert.throws(() => run({ radiusA: 1e10 + 1 }), /Radius/);
    assert.throws(() => run({ massA: 150.01, radiusA: 100000 }), /Mass/);
});
