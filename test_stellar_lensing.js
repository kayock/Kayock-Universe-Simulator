'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { mapToSource, galaxyAt, estimateAlignment } = require('./stellar-lensing');

test('when lensing is off, the ray samples the identical unlensed coordinates', () => {
    assert.deepEqual(mapToSource(0.4, 1.5, 8, -5, 0), [0.4, 1.5]);
    assert.deepEqual(mapToSource(8, -5, 8, -5, 0), [8, -5]);
});

test('the aligned source is imaged at every angle on the Einstein ring', () => {
    for (const mass of [0.25, 1, 3]) for (let i = 0; i < 16; i++) {
        const r = Math.sqrt(mass), a = Math.PI * i / 8;
        const [x, y] = mapToSource(r * Math.cos(a), r * Math.sin(a), 0, 0, mass);
        assert.ok(Math.hypot(x, y) < 1e-10);
        assert.ok(galaxyAt(x, y)[0] > 200);
    }
    const [x, y] = mapToSource(0.5, 0, 0, 0, 1);
    assert.ok(galaxyAt(x, y)[0] < 1, 'far from the ring, ray misses the galaxy');
});

test('off-center point source has two real images on opposite sides of lens', () => {
    const beta = 0.7, targetY = -0.6, lensX = 1.4, mass = 0.8;
    const discriminant = Math.sqrt(beta * beta + 4 * mass);
    for (const sign of [-1, 1]) {
        const theta = (beta + sign * discriminant) / 2;
        const [x, y] = mapToSource(theta + lensX, targetY, lensX, targetY, mass);
        assert.ok(Math.abs(x - (beta + lensX)) < 1e-10);
        assert.ok(Math.abs(y - targetY) < 1e-10);
        assert.equal(Math.sign(theta), sign);
    }
});

test('light bending falls with angular distance and grows linearly with mass', () => {
    const bend = (x, mass) => x - mapToSource(x, 0, 0, 0, mass)[0];
    assert.equal(bend(2, 1), 0.5);
    assert.equal(bend(4, 1), 0.25);
    assert.equal(bend(2, 2), 1);
    assert.equal(mapToSource(0, 0, 0, 0, 2)[0], Infinity);
});

test('alignment readout distinguishes ring, arcs and off-axis images', () => {
    assert.match(estimateAlignment(0, 0, 1), /Einstein ring/);
    assert.match(estimateAlignment(0.2, 0, 1), /curved arcs/);
    assert.match(estimateAlignment(1.2, 0, 1), /primary image/);
});

test('classic browser loading defines a mountable module without dependencies', () => {
    const browser = vm.createContext({});
    vm.runInContext(fs.readFileSync(require.resolve('./stellar-lensing'), 'utf8'), browser);
    assert.equal(typeof browser.StellarLensing.mount, 'function');
});
