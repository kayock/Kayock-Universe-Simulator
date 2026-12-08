'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { describe, frequencyAt, render, mount } = require('./stellar-chirp.js');
const pair = { massA: 36, massB: 29 };

test('orbital cutoff scales inversely with total mass, and chirp mass is symmetric', () => {
    const a = describe(pair);
    const b = describe({ massA: 72, massB: 58 });
    assert.ok(a.physicalEnd > 60 && a.physicalEnd < 75);
    assert.ok(a.chirpMass > 27 && a.chirpMass < 29);
    assert.equal(a.physicalEnd, b.physicalEnd * 2);
    assert.ok(Math.abs(a.physicalSeconds * 2 - b.physicalSeconds) < 1e-10);
    assert.deepEqual(a, describe({ massA: 29, massB: 36 }));
});

test('the pitch trend accelerates and the scaling is traceable at either endpoint', () => {
    const p = describe(pair);
    const f = progress => frequencyAt(p, progress);
    assert.ok(Math.abs(f(0) - p.audibleStart) < 1e-10);
    assert.equal(f(1), p.audibleEnd);
    assert.ok(f(1) - f(0.75) > f(0.25) - f(0));
    assert.ok(Math.abs(p.physicalEnd * p.pitchScale - f(1)) < 1e-10);
    assert.equal(p.physicalSeconds * p.timeScale, p.audioSeconds);
});

test('even the supermassive case is shifted into useful listening pitch', () => {
    const highMass = describe({ massA: 1e10, massB: 1e10 });
    const lowMass = describe({ massA: 1, massB: 1 });
    assert.ok(highMass.physicalEnd < 1);
    assert.ok(highMass.audibleStart > 20);
    assert.ok(lowMass.audibleEnd > highMass.audibleEnd);
    assert.ok(lowMass.audibleEnd < 1000);
    assert.equal(highMass.audioSeconds, 2.6);
    assert.notEqual(highMass.timeScale, lowMass.timeScale);
});

test('PCM is deterministic, finite, limited, and starts and ends at zero', () => {
    const p = describe(pair);
    const pcm = render(p, 8000);
    assert.equal(pcm.length, 20800);
    assert.ok(pcm.every(Number.isFinite));
    assert.ok(Math.max(...pcm) <= 0.66);
    assert.ok(Math.min(...pcm) >= -0.66);
    assert.equal(pcm[0], 0);
    assert.equal(Math.abs(pcm.at(-1)), 0);
    assert.deepEqual(render(p, 8000), pcm);
});

test('bad masses, progress, or sample rates fail without rendering', () => {
    assert.throws(() => describe({ massA: 0, massB: 1 }), RangeError);
    assert.throws(() => describe({ massA: '10', massB: 1 }), RangeError);
    assert.throws(() => frequencyAt(describe(pair), -0.1), RangeError);
    assert.throws(() => render(describe(pair), 1000), RangeError);
});

function setup({ delay } = {}) {
    const sources = [], stats = { opened: 0, closed: 0 };
    class Node {
        constructor() { this.children = []; this.listeners = {}; }
        append(...xs) { this.children.push(...xs); }
        remove() { this.removed = true; }
        focus() { this.focused = true; }
        setAttribute() {}
        addEventListener(k, f) { this.listeners[k] = f; }
        removeEventListener(k) { delete this.listeners[k]; }
        click() { return !this.disabled && this.listeners.click?.(); }
    }
    class FakeAudio {
        constructor() { stats.opened++; this.sampleRate = 8000; this.currentTime = 0; }
        resume() { return delay || Promise.resolve(); }
        close() { stats.closed++; return Promise.resolve(); }
        createBuffer() { return { copyToChannel() {} }; }
        createGain() { return { connect() {}, disconnect() {}, gain: {} }; }
        createBufferSource() {
            const source = { start() { this.started = true; }, stop() { this.stopped = true; },
                connect(gain) { this.connected = gain; }, disconnect() {} };
            sources.push(source);
            return source;
        }
    }
    const host = new Node();
    host.ownerDocument = { createElement: () => new Node(), defaultView: { AudioContext: FakeAudio } };
    const dispose = mount(host, () => pair);
    const panel = host.children[0];
    const [play, stop, volumeLabel] = panel.children[2].children;
    return { dispose, panel, play, stop, volume: volumeLabel.children[0], sources, stats };
}

test('mount never autoplays, starts at low volume, and Stop plus cleanup halt sources', async () => {
    const { dispose, panel, play, stop, sources, stats, volume } = setup();
    assert.equal(stats.opened, 0);
    assert.equal(stop.disabled, true);
    assert.equal(volume.value, '0.05');
    await play.click();
    assert.equal(sources.length, 1);
    assert.equal(sources[0].connected.gain.value, 0.05);
    assert.equal(sources[0].started, true);
    assert.equal(play.disabled, true);
    assert.match(panel.children[3].textContent, /Playing synthetic chirp/);
    stop.click();
    assert.equal(sources[0].stopped, true);
    assert.equal(play.disabled, false);
    await play.click();
    assert.equal(sources.length, 2);
    dispose();
    assert.equal(sources[1].stopped, true);
    assert.equal(stats.closed, 1);
    assert.equal(panel.removed, true);
});

test('cleanup during an in-flight context resume prevents delayed autoplay', async () => {
    let unblock;
    const { play, dispose, sources } = setup({ delay: new Promise(resolve => { unblock = resolve; }) });
    const pending = play.click();
    dispose();
    unblock();
    await pending;
    assert.equal(sources.length, 0);
});

test('classic script loads offline without Node or browser audio on initialization', () => {
    const sandbox = {};
    vm.runInNewContext(fs.readFileSync(require.resolve('./stellar-chirp.js'), 'utf8'), sandbox);
    assert.equal(typeof sandbox.StellarChirp.mount, 'function');
});
