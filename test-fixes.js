const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');

function harness() {
    const elements = new Map();
    const arcs = [];
    const lines = [];
    let previousPoint;
    let frame;
    let steppedSeconds = 0;
    const context = {
        fillRect() { arcs.length = lines.length = 0; },
        beginPath() {},
        arc(x, y, radius) { arcs.push([x, y, radius]); },
        fill() {},
        stroke() {},
        fillText() {},
        moveTo(x, y) { previousPoint = [x, y]; },
        lineTo(x, y) { lines.push([previousPoint, [x, y]]); }
    };
    function element() {
        return {
            children: [],
            listeners: {},
            classList: { add() {}, remove() {}, toggle() {} },
            value: 'solar',
            valueAsNumber: 1,
            checked: true,
            clientWidth: 800,
            clientHeight: 600,
            width: 800,
            height: 600,
            getContext() { return context; },
            setPointerCapture() {},
            setAttribute() {},
            append(...children) { this.children.push(...children); },
            appendChild(child) { this.append(child); },
            replaceChildren() { this.children.length = 0; },
            addEventListener(name, listener) { this.listeners[name] = listener; }
        };
    }
    function get(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
    }
    const startingBodies = [
        { id: 'sun', name: 'Sun', mass: 1e30, radius: 7e8, x: 0, y: 0, vx: 0, vy: 0 },
        { id: 'earth', name: '<b>Earth</b>', mass: 6e24, radius: 6e6, x: 1.5e11, y: 0, vx: 0, vy: 30000 }
    ];
    const physics = {
        preset: () => startingBodies,
        validateBodies: bodies => bodies.map(body => ({ ...body })),
        energy: () => ({ total: 1 }),
        momentum: () => ({ x: 0, y: 0 }),
        step(bodies, dt) {
            steppedSeconds += dt;
            return bodies.map(body => ({ ...body, y: body.y + body.vy * dt }));
        }
    };
    vm.runInNewContext(app, {
        document: { getElementById: get, createElement: element, addEventListener() {} },
        UniversePhysics: physics,
        CSS: { supports: () => false },
        ResizeObserver: class { observe() {} },
        requestAnimationFrame(callback) { frame = callback; return 1; },
        cancelAnimationFrame() { frame = null; },
        setTimeout() {},
        clearTimeout() {}
    });
    return {
        get, arcs, lines, physics,
        tick(timestamp) { const callback = frame; frame = null; callback(timestamp); },
        pending: () => Boolean(frame),
        fire: (id, event, detail = {}) => get(id).listeners[event](detail),
        elapsed: () => steppedSeconds,
        clock: () => get('time-display').textContent
    };
}

test('paused clock, active seconds and committed simulated seconds', () => {
    const ui = harness();
    assert.equal(ui.pending(), false);
    assert.match(ui.clock(), /Active wall time: 0.00 s/);
    ui.fire('btn-play', 'click');
    ui.tick(100);
    ui.tick(1100);
    ui.fire('btn-play', 'click');
    assert.match(ui.clock(), /Active wall time: 1.00 s/);
    assert.equal(Number(ui.clock().split(' ')[1]), ui.elapsed());
    assert.equal(ui.pending(), false);
    ui.fire('btn-play', 'click');
    ui.tick(7100);
    ui.fire('btn-play', 'click');
    assert.match(ui.clock(), /Active wall time: 1.00 s/);
});

test('body sizes are visible and names remain literal text', () => {
    const ui = harness();
    assert.equal(ui.arcs.length, 2);
    assert.ok(ui.arcs.every(([, , radius]) => radius >= 5 && radius <= 24));
    assert.equal(ui.get('body-items').children[1].children[0].children[0].textContent, '<b>Earth</b>');
});

test('pan moves in the same direction and distance as the pointer', () => {
    const ui = harness();
    const [x, y] = ui.arcs[0];
    ui.fire('universe-canvas', 'pointerdown', { button: 0, pointerId: 1, offsetX: 100, offsetY: 100 });
    ui.fire('universe-canvas', 'pointermove', { pointerId: 1, offsetX: 130, offsetY: 120 });
    assert.ok(Math.abs(ui.arcs[0][0] - x - 30) < 1e-6);
    assert.ok(Math.abs(ui.arcs[0][1] - y - 20) < 1e-6);
});

test('wheel zoom retains the cursor anchor and scales distances', () => {
    const ui = harness();
    const [[x, y], [otherX]] = ui.arcs;
    ui.fire('universe-canvas', 'wheel', { preventDefault() {}, deltaY: -1, offsetX: x, offsetY: y });
    assert.ok(Math.abs(ui.arcs[0][0] - x) < 1e-6);
    assert.ok(Math.abs((ui.arcs[1][0] - ui.arcs[0][0]) / (otherX - x) - 1.1) < 1e-6);
});

test('per-body trails include vertical motion, stay on pause, and clear on reset', () => {
    const ui = harness();
    ui.fire('btn-play', 'click');
    ui.tick(100);
    ui.tick(200);
    ui.tick(300);
    assert.equal(ui.lines.length, 2);
    assert.ok(ui.lines.some(([from, to]) => from[1] !== to[1]));
    ui.fire('btn-play', 'click');
    assert.equal(ui.lines.length, 2);
    ui.fire('btn-reset', 'click');
    assert.equal(ui.lines.length, 0);
});

test('failed physics step stops playback without advancing simulated time', () => {
    const ui = harness();
    ui.physics.step = () => { throw Error('failure'); };
    ui.fire('btn-play', 'click');
    ui.tick(100);
    ui.tick(200);
    assert.match(ui.clock(), /Simulated: 0.000e\+0 s/);
    assert.equal(ui.pending(), false);
});
